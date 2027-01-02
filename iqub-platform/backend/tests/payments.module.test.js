const { loadPaymentsConfig } = require('../src/config/payments');
const {
  createPaymentsModule,
} = require('../src/modules/payments/payments.module');
const {
  ledgerEntrySchema,
} = require('../src/modules/ledger/ledger-entry.model');

describe('loadPaymentsConfig', () => {
  test('applies safe defaults', () => {
    expect(loadPaymentsConfig({})).toEqual({
      chapaSecretKey: '',
      chapaWebhookSecret: '',
      chapaBaseUrl: 'https://api.chapa.co/v1',
      frontendOrigin: 'http://localhost:5173',
      reconcileIntervalMs: 300000,
      reconcileMinAgeMs: 120000,
      abandonAfterMs: 3600000,
    });
  });

  test('the webhook secret falls back to the Chapa secret key', () => {
    const config = loadPaymentsConfig({ CHAPA_SECRET_KEY: 'sk_test' });
    expect(config.chapaWebhookSecret).toBe('sk_test');

    const explicit = loadPaymentsConfig({
      CHAPA_SECRET_KEY: 'sk_test',
      CHAPA_WEBHOOK_SECRET: 'hook',
    });
    expect(explicit.chapaWebhookSecret).toBe('hook');
  });

  test('rejects invalid values', () => {
    expect(() => loadPaymentsConfig({ CHAPA_BASE_URL: 'nope' })).toThrow(
      /Invalid payments configuration/,
    );
    expect(() => loadPaymentsConfig({ RECONCILE_INTERVAL_MS: '0' })).toThrow(
      /Invalid payments configuration/,
    );
  });
});

describe('createPaymentsModule', () => {
  const quiet = { error: jest.fn() };

  test('without Chapa keys there is no webhook and no reconciler gateway', () => {
    const payments = createPaymentsModule({
      config: loadPaymentsConfig({}),
      logger: quiet,
    });

    expect(payments.chapa).toBeNull();
    expect(payments.webhookRouter).toBeNull();
    expect(payments.apiRouters).toEqual([]);
  });

  test('with Chapa keys the webhook router is built', () => {
    const payments = createPaymentsModule({
      config: loadPaymentsConfig({ CHAPA_SECRET_KEY: 'sk_test' }),
      logger: quiet,
    });

    expect(payments.chapa).not.toBeNull();
    expect(payments.webhookRouter).toBeDefined();
    expect(payments.apiRouters).toEqual([]);
  });

  test('REST routes appear only when auth and the groups port are provided', () => {
    const payments = createPaymentsModule({
      config: loadPaymentsConfig({ CHAPA_SECRET_KEY: 'sk_test' }),
      requireAuth: (_req, _res, next) => next(),
      groupsPort: { findMembership: async () => null },
      logger: quiet,
    });

    expect(payments.apiRouters).toHaveLength(2);
  });

  test('the admin reconciliation route needs only requireSuperAdmin', () => {
    const payments = createPaymentsModule({
      config: loadPaymentsConfig({ CHAPA_SECRET_KEY: 'sk_test' }),
      requireSuperAdmin: (_req, _res, next) => next(),
      logger: quiet,
    });

    expect(payments.apiRouters).toHaveLength(1);
    expect(payments.reconciliationService).toBeDefined();
    expect(payments.progressService).toBeDefined();
  });

  test('all REST routes appear when auth, groups and super-admin are provided', () => {
    const payments = createPaymentsModule({
      config: loadPaymentsConfig({ CHAPA_SECRET_KEY: 'sk_test' }),
      requireAuth: (_req, _res, next) => next(),
      requireSuperAdmin: (_req, _res, next) => next(),
      groupsPort: { findMembership: async () => null },
      logger: quiet,
    });

    expect(payments.apiRouters).toHaveLength(3);
  });

  test('startReconciler returns a stoppable job', () => {
    jest.useFakeTimers();
    const payments = createPaymentsModule({
      config: loadPaymentsConfig({ CHAPA_SECRET_KEY: 'sk_test' }),
      logger: quiet,
    });

    const job = payments.startReconciler();
    expect(typeof job.stop).toBe('function');
    job.stop();
    jest.useRealTimers();
  });
});

describe('ledger entry safety index', () => {
  test('a contribution, penalty or payout can only be recorded once per reference', () => {
    const index = ledgerEntrySchema
      .indexes()
      .find(([fields]) => fields.referenceId === 1 && fields.entryType === 1);

    expect(index).toBeDefined();
    expect(index[1].unique).toBe(true);
    expect(index[1].partialFilterExpression.entryType.$in).toEqual([
      'CONTRIBUTION',
      'PENALTY',
      'PAYOUT',
    ]);
  });
});
