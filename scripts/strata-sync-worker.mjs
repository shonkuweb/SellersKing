import { prisma } from '../lib/prisma.js';
import {
  flushStrataOutbox,
  getStrataConfig,
  pollStrataOrderChanges,
  resumePausedStrataOutbox,
} from '../lib/strata-sync.mjs';

const args = process.argv.slice(2);
const once = args.includes('--once');
const retryAuth = args.includes('--retry-auth');
const intervalMs = Math.max(1000, Number(args.find((a) => a.startsWith('--interval-ms='))?.split('=')[1] || 5000));

const cfg = getStrataConfig();
if (!cfg.enabled) {
  console.error(`[strata-worker] Not started: ${cfg.reason}`);
  process.exit(1);
}

if (retryAuth) {
  const resumed = await resumePausedStrataOutbox(prisma);
  console.log(`[strata-worker] Resumed ${resumed} auth-paused outbox record(s).`);
}

let running = true;
process.on('SIGINT', () => { running = false; });
process.on('SIGTERM', () => { running = false; });

async function runPass() {
  const pollRes = await pollStrataOrderChanges({ prisma, config: cfg });
  if (pollRes.applied > 0 || pollRes.rejected > 0 || pollRes.conflicts > 0 || pollRes.pausedAuth) {
    console.log('[strata-worker] Order changes poll:', JSON.stringify(pollRes));
  }
  const flushRes = await flushStrataOutbox({ prisma, config: cfg });
  if (flushRes.sent > 0 || flushRes.retried > 0 || flushRes.quarantined > 0 || flushRes.pausedAuth) {
    console.log('[strata-worker] Outbox flush:', JSON.stringify(flushRes));
  }
}

try {
  await runPass();
  if (!once) {
    console.log(`[strata-worker] Polling outbox & order-changes every ${intervalMs}ms...`);
    while (running) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      if (!running) break;
      await runPass();
    }
  }
} finally {
  await prisma.$disconnect();
}
