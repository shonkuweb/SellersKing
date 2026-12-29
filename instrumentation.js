export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const {
      getStrataConfig,
      scheduleStrataOrderChangesPoll,
      scheduleStrataSyncFlush,
    } = await import('./lib/strata-sync.mjs');
    const cfg = getStrataConfig();
    if (!cfg.enabled) return;

    // Flush any pending outbox items and poll ERP order changes every 5s
    scheduleStrataSyncFlush();
    scheduleStrataOrderChangesPoll();
    const timer = setInterval(() => {
      scheduleStrataSyncFlush();
      scheduleStrataOrderChangesPoll();
    }, 5_000);
    if (typeof timer.unref === 'function') timer.unref();
  }
}
