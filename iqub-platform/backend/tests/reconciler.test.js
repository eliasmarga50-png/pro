const {
  Reconciler,
  startReconcileJob,
} = require('../src/modules/payments/reconciler');
const { buildFixture } = require('./helpers/payments-fixture');

function setup() {
  const fx = buildFixture();
  const cycle = fx.seedCycle();
  const logger = { error: jest.fn() };
  const reconciler = new Reconciler({
    Contribution: fx.Contribution,
    resolver: fx.resolver,
    minAgeMs: 2 * 60 * 1000,
    now: fx.clock.now,
    logger,
  });
  return { fx, cycle, reconciler, logger };
}

const minutesAgo = (fx, minutes) =>
  new Date(fx.clock.now().getTime() - minutes * 60 * 1000);

describe('Reconciler', () => {
  test('only re-checks old, pending gateway payments', async () => {
    const { fx, cycle, reconciler } = setup();
    fx.seedContribution({ cycleId: cycle._id, createdAt: minutesAgo(fx, 10) });
    const recent = fx.seedContribution({
      cycleId: cycle._id,
      createdAt: minutesAgo(fx, 1),
    });
    fx.seedContribution({
      cycleId: cycle._id,
      method: 'BANK_TRANSFER',
      providerRef: undefined,
      createdAt: minutesAgo(fx, 10),
    });
    fx.seedContribution({
      cycleId: cycle._id,
      status: 'VERIFIED',
      createdAt: minutesAgo(fx, 10),
    });

    const summary = await reconciler.reconcileOnce();

    expect(summary).toEqual({
      checked: 1,
      outcomes: { VERIFIED: 1 },
      errors: 0,
    });
    expect(fx.gateway.verifyTransaction).toHaveBeenCalledTimes(1);
    expect(recent.status).toBe('PENDING');
    expect(fx.LedgerEntry.store).toHaveLength(1);
  });

  test('keeps going when one payment cannot be checked', async () => {
    const { fx, cycle, reconciler, logger } = setup();
    fx.seedContribution({ cycleId: cycle._id, createdAt: minutesAgo(fx, 30) });
    fx.seedContribution({ cycleId: cycle._id, createdAt: minutesAgo(fx, 20) });
    fx.gateway.verifyTransaction
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValueOnce({
        status: 'SUCCESS',
        amountETB: 1000,
        currency: 'ETB',
      });

    const summary = await reconciler.reconcileOnce();

    expect(summary).toEqual({
      checked: 2,
      outcomes: { VERIFIED: 1 },
      errors: 1,
    });
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(fx.LedgerEntry.store).toHaveLength(1);
  });

  test('a second run that overlaps the first is skipped', async () => {
    const { fx, cycle, reconciler } = setup();
    fx.seedContribution({ cycleId: cycle._id, createdAt: minutesAgo(fx, 10) });

    const [first, second] = await Promise.all([
      reconciler.reconcileOnce(),
      reconciler.reconcileOnce(),
    ]);

    expect(second).toEqual({ skipped: true });
    expect(first.checked).toBe(1);
  });
});

describe('startReconcileJob', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('runs on the interval and stops when asked', async () => {
    const reconciler = { reconcileOnce: jest.fn().mockResolvedValue({}) };
    const job = startReconcileJob({ reconciler, intervalMs: 300000 });

    jest.advanceTimersByTime(300000 * 2);
    expect(reconciler.reconcileOnce).toHaveBeenCalledTimes(2);

    job.stop();
    jest.advanceTimersByTime(300000 * 2);
    expect(reconciler.reconcileOnce).toHaveBeenCalledTimes(2);
  });

  test('a failing run is logged and does not crash the job', async () => {
    const logger = { error: jest.fn() };
    const reconciler = {
      reconcileOnce: jest.fn().mockRejectedValue(new Error('db down')),
    };
    const job = startReconcileJob({ reconciler, intervalMs: 1000, logger });

    await jest.advanceTimersByTimeAsync(1000);

    expect(logger.error).toHaveBeenCalledWith('Reconcile run failed: db down');
    job.stop();
  });
});
