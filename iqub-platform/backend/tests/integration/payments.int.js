/**
 * Integration tests against a REAL MongoDB. ACID transactions need a replica
 * set (MongoDB Atlas, or a local single-node replica set).
 *
 *   MONGODB_URI_TEST="mongodb://127.0.0.1:27017/?replicaSet=rs0" npm run test:integration
 *
 * They run with Node's built-in test runner (not Jest) and are skipped when
 * MONGODB_URI_TEST is not set. Each run uses a throwaway database.
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const request = require('supertest');

const {
  uri,
  oid,
  randomRef,
  rejectsWith,
  createStubGateway,
  connectFreshDatabase,
  prepareModels,
  dropAndDisconnect,
} = require('./support');

describe('Payments and ledger on a real MongoDB', { skip: !uri }, () => {
  let models;
  let stack;

  before(async () => {
    await connectFreshDatabase();

    models = {
      Cycle: require('../../src/modules/groups/cycle.model').Cycle,
      Contribution: require('../../src/modules/payments/contribution.model')
        .Contribution,
      LedgerEntry: require('../../src/modules/ledger/ledger-entry.model')
        .LedgerEntry,
      AuditLog: require('../../src/modules/admin/audit-log.model').AuditLog,
    };
    await prepareModels(models);

    const { createAuditRecorder } = require('../../src/shared/audit');
    const { runInTransaction } = require('../../src/shared/transaction');
    const {
      LedgerService,
    } = require('../../src/modules/ledger/ledger.service');
    const {
      SettlementService,
    } = require('../../src/modules/payments/settlement.service');
    const {
      PaymentResolver,
    } = require('../../src/modules/payments/payment-resolver');

    const memberships = new Map();
    const groupsPort = {
      findMembership: async ({ userId, groupId }) =>
        memberships.get(`${userId}:${groupId}`) || null,
    };
    const gateway = createStubGateway({ status: 'SUCCESS' });
    const audit = createAuditRecorder();
    const ledgerService = new LedgerService({ groupsPort });
    const settlement = new SettlementService({
      ledgerService,
      audit,
      runInTransaction,
    });
    const resolver = new PaymentResolver({
      gateways: { CHAPA: gateway },
      settlement,
      audit,
    });

    stack = {
      memberships,
      gateway,
      audit,
      ledgerService,
      settlement,
      resolver,
    };
  });

  after(dropAndDisconnect);

  async function seedPendingPayment(overrides = {}) {
    const cycle = await models.Cycle.create({
      groupId: oid(),
      cycleNumber: 1,
      dueDate: new Date('2027-02-01'),
      drawDate: new Date('2027-02-03'),
    });
    const created = await models.Contribution.create({
      cycleId: cycle._id,
      membershipId: oid(),
      amountETB: 1000,
      method: 'CHAPA',
      providerRef: randomRef(),
      ...overrides,
    });
    const contribution = created.toObject();
    stack.gateway.result = {
      status: 'SUCCESS',
      amountETB: contribution.amountETB + contribution.penaltyETB,
      currency: 'ETB',
    };
    return { cycle: cycle.toObject(), contribution };
  }

  describe('indexes', () => {
    it('allows one contribution per member per cycle', async () => {
      const { cycle, contribution } = await seedPendingPayment();

      await rejectsWith(
        models.Contribution.create({
          cycleId: cycle._id,
          membershipId: contribution.membershipId,
          amountETB: 1000,
          method: 'CHAPA',
          providerRef: randomRef(),
        }),
        { code: 11000 },
      );
    });

    it('keeps providerRef unique but lets bank transfers without one coexist', async () => {
      const { contribution } = await seedPendingPayment();

      await rejectsWith(
        models.Contribution.create({
          cycleId: oid(),
          membershipId: oid(),
          amountETB: 500,
          method: 'CHAPA',
          providerRef: contribution.providerRef,
        }),
        { code: 11000 },
      );

      const bank = () =>
        models.Contribution.create({
          cycleId: oid(),
          membershipId: oid(),
          amountETB: 500,
          method: 'BANK_TRANSFER',
          receiptUrl: 'https://files.example/r.png',
        });
      await bank();
      await bank();
    });

    it('records a contribution once in the ledger but allows repeated corrections', async () => {
      const entry = {
        groupId: oid(),
        cycleId: oid(),
        referenceId: oid(),
        amountETB: 100,
      };

      await models.LedgerEntry.create({ ...entry, entryType: 'CONTRIBUTION' });
      await rejectsWith(
        models.LedgerEntry.create({ ...entry, entryType: 'CONTRIBUTION' }),
        { code: 11000 },
      );

      await models.LedgerEntry.create({ ...entry, entryType: 'CORRECTION' });
      await models.LedgerEntry.create({ ...entry, entryType: 'CORRECTION' });
    });

    it('refuses to update or delete ledger records', async () => {
      const created = await models.LedgerEntry.create({
        groupId: oid(),
        cycleId: oid(),
        referenceId: oid(),
        entryType: 'CONTRIBUTION',
        amountETB: 100,
      });

      await assert.rejects(
        models.LedgerEntry.updateOne({ _id: created._id }, { amountETB: 1 }),
      );
      await assert.rejects(models.LedgerEntry.deleteOne({ _id: created._id }));

      const stored = await models.LedgerEntry.findById(created._id).lean();
      assert.equal(stored.amountETB, 100);
    });
  });

  describe('settlement', () => {
    it('verifies, writes the ledger and audits in one transaction', async () => {
      const { cycle, contribution } = await seedPendingPayment({
        penaltyETB: 50,
      });

      const result = await stack.resolver.resolve(contribution);
      assert.deepEqual(result, { outcome: 'VERIFIED' });

      const stored = await models.Contribution.findById(
        contribution._id,
      ).lean();
      assert.equal(stored.status, 'VERIFIED');

      const entries = await models.LedgerEntry.find({
        referenceId: contribution._id,
      })
        .sort({ entryType: 1 })
        .lean();
      assert.deepEqual(
        entries.map((e) => [e.entryType, e.amountETB]),
        [
          ['CONTRIBUTION', 1000],
          ['PENALTY', 50],
        ],
      );
      assert.equal(String(entries[0].groupId), String(cycle.groupId));

      const audit = await models.AuditLog.findOne({
        targetId: contribution._id,
      }).lean();
      assert.equal(audit.action, 'PAYMENT_VERIFIED');
    });

    it('rolls the status change back when the ledger write fails', async () => {
      const { cycle, contribution } = await seedPendingPayment();

      // An existing entry makes the unique index reject the settlement insert.
      await models.LedgerEntry.create({
        groupId: cycle.groupId,
        cycleId: cycle._id,
        referenceId: contribution._id,
        entryType: 'CONTRIBUTION',
        amountETB: 1000,
      });

      await rejectsWith(stack.resolver.resolve(contribution), { code: 11000 });

      const stored = await models.Contribution.findById(
        contribution._id,
      ).lean();
      assert.equal(stored.status, 'PENDING');
      assert.equal(
        await models.AuditLog.countDocuments({ targetId: contribution._id }),
        0,
      );
    });

    it('credits the ledger exactly once under simultaneous confirmations', async () => {
      const { contribution } = await seedPendingPayment();

      const results = await Promise.all(
        Array.from({ length: 8 }, () => stack.resolver.resolve(contribution)),
      );

      assert.equal(results.filter((r) => r.outcome === 'VERIFIED').length, 1);
      assert.equal(
        await models.LedgerEntry.countDocuments({
          referenceId: contribution._id,
        }),
        1,
      );
    });
  });

  describe('Chapa webhook over HTTP', () => {
    it('credits once for duplicate and concurrent deliveries', async () => {
      const { createApp } = require('../../src/app');
      const {
        ChapaAdapter,
      } = require('../../src/modules/payments/chapa.adapter');
      const {
        ChapaWebhookService,
      } = require('../../src/modules/payments/chapa-webhook.service');
      const {
        createWebhookRouter,
      } = require('../../src/modules/payments/webhook.router');
      const {
        PaymentResolver,
      } = require('../../src/modules/payments/payment-resolver');

      const { contribution } = await seedPendingPayment();
      const chapa = new ChapaAdapter({
        secretKey: 'CHASECK_TEST',
        webhookSecret: 'hook',
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          json: async () => ({
            status: 'success',
            data: {
              status: 'success',
              amount: '1000.00',
              currency: 'ETB',
              tx_ref: contribution.providerRef,
            },
          }),
        }),
      });
      const resolver = new PaymentResolver({
        gateways: { CHAPA: chapa },
        settlement: stack.settlement,
        audit: stack.audit,
      });
      const app = createApp({
        webhookRouter: createWebhookRouter({
          chapaWebhookService: new ChapaWebhookService({ chapa, resolver }),
        }),
      });

      const body = JSON.stringify({
        event: 'charge.success',
        tx_ref: contribution.providerRef,
      });
      const signature = crypto
        .createHmac('sha256', 'hook')
        .update(body)
        .digest('hex');
      const send = () =>
        request(app)
          .post('/api/v1/webhooks/chapa')
          .set('Content-Type', 'application/json')
          .set('x-chapa-signature', signature)
          .send(body);

      const responses = await Promise.all([send(), send(), send(), send()]);

      responses.forEach((res) => assert.equal(res.status, 200));
      assert.equal(
        responses.filter((res) => res.body.outcome === 'VERIFIED').length,
        1,
      );
      assert.equal(
        await models.LedgerEntry.countDocuments({
          referenceId: contribution._id,
        }),
        1,
      );
    });
  });

  describe('ledger API', () => {
    it('lists entries with correct totals using real aggregation', async () => {
      const groupId = oid();
      const cycleId = oid();
      const userId = String(oid());
      stack.memberships.set(`${userId}:${groupId}`, {
        _id: oid(),
        status: 'ACTIVE',
        groupRole: 'MEMBER',
      });

      for (const [entryType, amountETB] of [
        ['CONTRIBUTION', 1000],
        ['CONTRIBUTION', 1000],
        ['PENALTY', 25.5],
        ['PAYOUT', 1500],
      ]) {
        await models.LedgerEntry.create({
          groupId,
          cycleId,
          referenceId: oid(),
          entryType,
          amountETB,
        });
      }
      // Another group's money must never leak into this ledger.
      await models.LedgerEntry.create({
        groupId: oid(),
        cycleId: oid(),
        referenceId: oid(),
        entryType: 'CONTRIBUTION',
        amountETB: 99999,
      });

      const result = await stack.ledgerService.listLedger({
        groupId: String(groupId),
        userId,
        query: { limit: '3' },
      });

      assert.equal(result.pagination.total, 4);
      assert.equal(result.pagination.totalPages, 2);
      assert.equal(result.data.length, 3);
      assert.deepEqual(result.summary, {
        totalsByType: {
          CONTRIBUTION: 2000,
          PENALTY: 25.5,
          PAYOUT: 1500,
          CORRECTION: 0,
        },
        netBalanceETB: 525.5,
      });

      const filtered = await stack.ledgerService.listLedger({
        groupId: String(groupId),
        userId,
        query: { cycleId: String(cycleId), entryType: 'PAYOUT' },
      });
      assert.equal(filtered.data.length, 1);
      assert.equal(filtered.summary.totalsByType.PAYOUT, 1500);
    });
  });
});
