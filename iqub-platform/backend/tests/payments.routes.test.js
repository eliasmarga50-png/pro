const request = require('supertest');
const { createApp } = require('../src/app');
const { createLedgerRouter } = require('../src/modules/ledger/ledger.router');
const {
  createContributionRouter,
} = require('../src/modules/payments/contribution.router');
const { buildFixture } = require('./helpers/payments-fixture');
const { oid } = require('./helpers/fakes');

// Stand-in for the auth module's middleware.
function requireAuth(req, res, next) {
  const id = req.headers['x-test-user'];
  if (!id) {
    return res
      .status(401)
      .json({
        code: 'UNAUTHENTICATED',
        message: 'Login required',
        details: [],
      });
  }
  req.user = { id, platformRole: 'USER' };
  return next();
}

function setup() {
  const fx = buildFixture();
  const cycle = fx.seedCycle();
  const memberId = String(oid());
  const leaderId = String(oid());
  fx.addMember({ userId: memberId, groupId: cycle.groupId });
  fx.addMember({
    userId: leaderId,
    groupId: cycle.groupId,
    groupRole: 'GROUP_LEADER',
  });

  const app = createApp({
    routers: [
      createContributionRouter({
        contributionService: fx.contributionService,
        requireAuth,
      }),
      createLedgerRouter({ ledgerService: fx.ledgerService, requireAuth }),
    ],
  });

  return { fx, app, cycle, memberId, leaderId };
}

describe('Payments and ledger routes', () => {
  test('all routes require authentication', async () => {
    const { app, cycle } = setup();

    const responses = await Promise.all([
      request(app).post(`/api/v1/cycles/${cycle._id}/contributions`).send({}),
      request(app).patch(`/api/v1/contributions/${oid()}/verify`).send({}),
      request(app).get(`/api/v1/iqubs/${cycle.groupId}/ledger`),
    ]);

    responses.forEach((res) => expect(res.status).toBe(401));
  });

  test('full flow: member uploads a receipt, leader approves, ledger shows it', async () => {
    const { app, cycle, memberId, leaderId } = setup();

    const created = await request(app)
      .post(`/api/v1/cycles/${cycle._id}/contributions`)
      .set('x-test-user', memberId)
      .send({
        method: 'BANK_TRANSFER',
        receiptUrl: 'https://files.example/receipt.png',
      });
    expect(created.status).toBe(201);
    expect(created.body.contribution.status).toBe('PENDING');

    const reviewed = await request(app)
      .patch(`/api/v1/contributions/${created.body.contribution.id}/verify`)
      .set('x-test-user', leaderId)
      .send({ decision: 'APPROVE' });
    expect(reviewed.status).toBe(200);
    expect(reviewed.body.contribution.status).toBe('VERIFIED');

    const ledger = await request(app)
      .get(`/api/v1/iqubs/${cycle.groupId}/ledger`)
      .set('x-test-user', memberId);
    expect(ledger.status).toBe(200);
    expect(ledger.body.data).toHaveLength(1);
    expect(ledger.body.data[0]).toMatchObject({
      entryType: 'CONTRIBUTION',
      amountETB: 1000,
    });
    expect(ledger.body.pagination.total).toBe(1);
    expect(ledger.body.summary).toBeDefined();
  });

  test('starting a Chapa payment returns 201 with the checkout url', async () => {
    const { app, cycle, memberId } = setup();

    const res = await request(app)
      .post(`/api/v1/cycles/${cycle._id}/contributions`)
      .set('x-test-user', memberId)
      .send({ method: 'CHAPA' });

    expect(res.status).toBe(201);
    expect(res.body.checkoutUrl).toBe('https://pay.example/checkout');
  });

  test('validation problems use the standard error envelope', async () => {
    const { app, cycle, memberId } = setup();

    const badBody = await request(app)
      .post(`/api/v1/cycles/${cycle._id}/contributions`)
      .set('x-test-user', memberId)
      .send({ method: 'BANK_TRANSFER' });
    expect(badBody.status).toBe(400);
    expect(badBody.body.code).toBe('VALIDATION_ERROR');
    expect(badBody.body.details[0].field).toBe('receiptUrl');

    const badId = await request(app)
      .get('/api/v1/iqubs/not-an-id/ledger')
      .set('x-test-user', memberId);
    expect(badId.status).toBe(400);
    expect(badId.body.code).toBe('VALIDATION_ERROR');
  });

  test('a non-member cannot read the ledger and a member cannot review receipts', async () => {
    const { app, cycle, memberId } = setup();

    const outsider = await request(app)
      .get(`/api/v1/iqubs/${cycle.groupId}/ledger`)
      .set('x-test-user', String(oid()));
    expect(outsider.status).toBe(403);
    expect(outsider.body.code).toBe('NOT_A_GROUP_MEMBER');

    const created = await request(app)
      .post(`/api/v1/cycles/${cycle._id}/contributions`)
      .set('x-test-user', memberId)
      .send({
        method: 'BANK_TRANSFER',
        receiptUrl: 'https://files.example/r.png',
      });
    const review = await request(app)
      .patch(`/api/v1/contributions/${created.body.contribution.id}/verify`)
      .set('x-test-user', memberId)
      .send({ decision: 'APPROVE' });
    expect(review.status).toBe(403);
  });
});
