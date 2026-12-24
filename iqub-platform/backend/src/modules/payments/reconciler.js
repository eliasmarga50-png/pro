const { Contribution: ContributionModel } = require('./contribution.model');

const GATEWAY_METHODS = ['CHAPA', 'TELEBIRR'];

/**
 * Every few minutes, re-checks gateway payments that are still PENDING.
 * Covers slow gateways and webhooks that never arrived.
 */
class Reconciler {
  constructor({
    Contribution = ContributionModel,
    resolver,
    minAgeMs = 2 * 60 * 1000,
    batchSize = 100,
    now = () => new Date(),
    logger = console,
  }) {
    this.Contribution = Contribution;
    this.resolver = resolver;
    this.minAgeMs = minAgeMs;
    this.batchSize = batchSize;
    this.now = now;
    this.logger = logger;
    this.running = false;
  }

  async reconcileOnce() {
    if (this.running) {
      return { skipped: true };
    }

    this.running = true;
    const summary = { checked: 0, outcomes: {}, errors: 0 };

    try {
      const cutoff = new Date(this.now().getTime() - this.minAgeMs);
      const pending = await this.Contribution.find({
        status: 'PENDING',
        method: { $in: GATEWAY_METHODS },
        createdAt: { $lte: cutoff },
      })
        .sort({ createdAt: 1 })
        .limit(this.batchSize)
        .lean();

      for (const contribution of pending) {
        summary.checked += 1;
        try {
          const { outcome } = await this.resolver.resolve(contribution);
          summary.outcomes[outcome] = (summary.outcomes[outcome] || 0) + 1;
        } catch (err) {
          summary.errors += 1;
          this.logger.error(
            `Reconcile failed for contribution ${contribution._id}: ${err.code || err.message}`,
          );
        }
      }

      return summary;
    } finally {
      this.running = false;
    }
  }
}

function startReconcileJob({ reconciler, intervalMs, logger = console }) {
  const timer = setInterval(() => {
    reconciler.reconcileOnce().catch((err) => {
      logger.error(`Reconcile run failed: ${err.message}`);
    });
  }, intervalMs);

  // Never keep the process alive just for the job.
  timer.unref();

  return {
    stop() {
      clearInterval(timer);
    },
  };
}

module.exports = {
  Reconciler,
  startReconcileJob,
  GATEWAY_METHODS,
};
