import { runStrataBackfill } from '../lib/strata-backfill.mjs';
import { prisma } from '../lib/prisma.js';

const args = process.argv.slice(2);
const typeArg = args.find((a) => a.startsWith('--type='))?.split('=')[1] || 'all';
const batchSizeArg = Number(args.find((a) => a.startsWith('--batch-size='))?.split('=')[1] || 50);
const deliver = args.includes('--deliver');

const types = typeArg === 'all'
  ? ['stock', 'order', 'customer']
  : typeArg.split(',').map((t) => t.trim()).filter((t) => ['stock', 'order', 'customer'].includes(t));

if (types.length === 0) {
  console.error('Usage: node scripts/strata-backfill.mjs [--type=all|stock|order|customer] [--batch-size=50] [--deliver]');
  process.exit(1);
}

try {
  const result = await runStrataBackfill({
    prisma,
    types,
    batchSize: Number.isFinite(batchSizeArg) && batchSizeArg > 0 ? Math.trunc(batchSizeArg) : 50,
    deliver,
  });
  console.log('Strata backfill complete:', JSON.stringify(result, null, 2));
} finally {
  await prisma.$disconnect();
}
