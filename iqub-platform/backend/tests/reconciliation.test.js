const request = require('supertest');
const { createApp } = require('../src/app');
const {
  ReconciliationService,
} = require('../src/modules/payments/reconciliation.service');
const {
  createReconciliationRouter,
} = require('../src/modules/payments/reconciliation.router');
const { buildFixture } = require('./helpers/payments-fixture');
const { createFakeModel } = require('./helpers/fakes');

function setup() {
  const fx = buildFixture();
  const cycle = fx.seedCycle();
  const t = (minutes) => new Date(Date.UTC(2027, 0, 5, 10, minutes));

  fx.seedContribution({
    cycleId: cycle._id,
    method: 'CHAPA',
    status: 'VERIFIED',
    amountETB: 1000,
    penaltyETB: 50,
    providerRef: 'CHAPA-1',
    createdAt: t(1),
  });
  fx.seedContribution({
    cycleId: cycle._id,
    method: 'TELEBIRR',
    status: 'PENDING',
    providerRef: 'TB-1',
    createdAt: t(2),
  });
  fx.seedContribution({
    cycleId: cycle._id,
    method: 'CHAPA',
    status: 'REJECTED',
    providerRef: 'CHAPA-2',
    createdAt: t(3),
  });
  fx.seedContribution({
    cycleId: cycle._id,
    method: 'BANK_TRANSFER',
    providerRef: undefined,
    createdAt: t(4),
  });

  fx.WebhookEvent.seed({
    provider: 'CHAPA',
    eventType: 'charge.success',
    reference: 'CHAPA-1',
    httpStatus: 200,
    status: 'DELIVERED',
    attempts: 1,
    receivedAt: t(5),
  });
  fx.WebhookEvent.seed({
    provider: 'CHAPA',
    eventType: 'charge.success',
    reference: 'CHAPA-2',
    httpStatus: 503,
    status: 'FAILED',
    attempts: 3,
    receivedAt: t(6),
  });
  fx.WebhookEvent.seed({
    provider: 'TELEBIRR',
    eventType: 'payment.completed',
    reference: 'TB-1',
    httpStatus: 200,
    status: 'DELIVERED',
    attempts: 1,
    receivedAt: t(7),
  });

  return { fx, cycle };
}

describe('ReconciliationService', () => {
  test('returns the shape the admin dashboard expects, newest first, gateways only', async () => {
    const { fx, cycle } = setup();

    const result = await fx.reconciliationService.getReconciliation({});

    expect(result.transactions.map((t) => t.reference)).toEqual([
      'CHAPA-2',
      'TB-1',
      'CHAPA-1',
    ]);
    expect(result.transactions[2]).toEqual({
      id: expect.any(String),
      reference: 'CHAPA-1',
      provider: 'CHAPA',
      type: 'CONTRIBUTION',
      amountEtb: 1050,
      status: 'SUCCESS',
      groupName: `Group ${String(cycle.groupId).slice(-4)}`,
      createdAt: '2027-01-05T10:01:00.000Z',
    });
    expect(result.transactions.map((t) => t.status)).toEqual([
      'FAILED',
      'PENDING',
      'SUCCESS',
    ]);

    expect(result.webhookLogs[0]).toEqual({
      id: expect.any(String),
      provider: 'TELEBIRR',
      eventType: 'payment.completed',
      reference: 'TB-1',
      httpStatus: 200,
      status: 'DELIVERED',
      attempts: 1,
      receivedAt: '2027-01-05T10:07:00.000Z',
    });
    expect(result.retryPendingPayouts).toEqual([]);
    expect(result.summary).toEqual({
      pendingGatewayPayments: 1,
      failedWebhooks: 1,
      retryPendingPayouts: 0,
    });
  });

  test('filters by provider, case-insensitively, and respects the limit', async () => {
    const { fx } = setup();

    const chapa = await fx.reconciliationService.getReconciliation({
      provider: 'chapa',
    });
    expect(chapa.transactions.every((t) => t.provider === 'CHAPA')).toBe(true);
    expect(chapa.webhookLogs).toHaveLength(2);
    expect(chapa.summary.pendingGatewayPayments).toBe(0);

    const limited = await fx.reconciliationService.getReconciliation({
      limit: '1',
    });
    expect(limited.transactions).toHaveLength(1);
    expect(limited.webhookLogs).toHaveLength(1);
  });

  test('rejects unknown providers and silly limits', async () => {
    const { fx } = setup();

    await expect(
      fx.reconciliationService.getReconciliation({ provider: 'STRIPE' }),
    ).rejects.toThrow();
    await expect(
      fx.reconciliationService.getReconciliation({ limit: '5000' }),
    ).rejects.toThrow();
  });

  test('includes RETRY_PENDING payouts from the payouts port and works without group names', async () => {
    const { fx } = setup();
    const payouts = [
      { id: 'payout_1', status: 'RETRY_PENDING', provider: 'CHAPA' },
    ];
    const payoutsPort = {
      listRetryPending: jest.fn().mockResolvedValue(payouts),
    };
    const service = new ReconciliationService({
      Contribution: fx.Contribution,
      Cycle: fx.Cycle,
      WebhookEvent: fx.WebhookEvent,
      payoutsPort,
    });

    const result = await service.getReconciliation({ provider: 'CHAPA' });

    expect(payoutsPort.listRetryPending).toHaveBeenCalledWith({
      provider: 'CHAPA',
    });
    expect(result.retryPendingPayouts).toEqual(payouts);
    expect(result.summary.retryPendingPayouts).toBe(1);
    expect(result.transactions.every((t) => t.groupName === null)).toBe(true);
  });

  test('an empty system returns empty lists', async () => {
    const service = new ReconciliationService({
      Contribution: createFakeModel(),
      Cycle: createFakeModel(),
      WebhookEvent: createFakeModel(),
    });

    await expect(service.getReconciliation({})).resolves.toEqual({
      transactions: [],
      webhookLogs: [],
      retryPendingPayouts: [],
      summary: {
        pendingGatewayPayments: 0,
        failedWebhooks: 0,
        retryPendingPayouts: 0,
      },
    });
  });
});

describe('GET /api/v1/admin/reconciliation', () => {
  function requireSuperAdmin(req, res, next) {
    if (req.headers['x-test-role'] !== 'SUPER_ADMIN') {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: 'Super-Admin only',
        details: [],
      });
    }
    return next();
  }

  function buildApp() {
    const { fx } = setup();
    return createApp({
      routers: [
        createReconciliationRouter({
          reconciliationService: fx.reconciliationService,
          requireSuperAdmin,
        }),
      ],
    });
  }

  test('is closed to anyone who is not a Super-Admin', async () => {
    const res = await request(buildApp()).get('/api/v1/admin/reconciliation');
    expect(res.status).toBe(403);
  });

  test('returns the dashboard payload and honours ?provider=', async () => {
    const app = buildApp();

    const all = await request(app)
      .get('/api/v1/admin/reconciliation')
      .set('x-test-role', 'SUPER_ADMIN');
    expect(all.status).toBe(200);
    expect(Object.keys(all.body).sort()).toEqual([
      'retryPendingPayouts',
      'summary',
      'transactions',
      'webhookLogs',
    ]);

    const telebirr = await request(app)
      .get('/api/v1/admin/reconciliation?provider=TELEBIRR')
      .set('x-test-role', 'SUPER_ADMIN');
    expect(telebirr.body.transactions).toHaveLength(1);
    expect(telebirr.body.transactions[0].provider).toBe('TELEBIRR');

    const bad = await request(app)
      .get('/api/v1/admin/reconciliation?provider=STRIPE')
      .set('x-test-role', 'SUPER_ADMIN');
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('VALIDATION_ERROR');
  });
});
