/**
 * Real-MongoDB tests for cycle readiness, the webhook delivery log, the
 * admin reconciliation read model and the 5-minute reconciler.
 * See payments.int.js for how to run them.
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');

const {
  uri,
  oid,
  randomRef,
  createStubGateway,
  connectFreshDatabase,
  prepareModels,
  dropAndDisconnect,
} = require('./support');

describe(
  'Progress, webhook log and reconciliation on a real MongoDB',
  { skip: !uri },
  () => {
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
        WebhookEvent: require('../../src/modules/payments/webhook-event.model')
          .WebhookEvent,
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
      const {
        ContributionProgressService,
      } = require('../../src/modules/payments/contribution-progress.service');
      const {
        WebhookEventLog,
      } = require('../../src/modules/payments/webhook-event.service');
      const {
        ReconciliationService,
      } = require('../../src/modules/payments/reconciliation.service');
      const { Reconciler } = require('../../src/modules/payments/reconciler');

      const groupNames = new Map();
      const groupsPort = {
        findMembership: async () => null,
        countActiveMembers: async () => 3,
        getGroupNames: async (ids) =>
          Object.fromEntries(ids.map((id) => [id, groupNames.get(id) || null])),
      };
      const gateway = createStubGateway({
        status: 'SUCCESS',
        amountETB: 1000,
        currency: 'ETB',
      });
      const audit = createAuditRecorder();
      const progress = new ContributionProgressService({ groupsPort, audit });
      const settlement = new SettlementService({
        ledgerService: new LedgerService({ groupsPort }),
        audit,
        runInTransaction,
        progress,
      });
      const resolver = new PaymentResolver({
        gateways: { CHAPA: gateway, TELEBIRR: gateway },
        settlement,
        audit,
      });

      stack = {
        groupNames,
        groupsPort,
        gateway,
        progress,
        resolver,
        webhookLog: new WebhookEventLog(),
        reconciliation: new ReconciliationService({ groupsPort }),
        reconciler: new Reconciler({ resolver, minAgeMs: 2 * 60 * 1000 }),
      };
    });

    after(dropAndDisconnect);

    async function seedCycle() {
      const cycle = await models.Cycle.create({
        groupId: oid(),
        cycleNumber: 1,
        dueDate: new Date('2027-02-01'),
        drawDate: new Date('2027-02-03'),
      });
      return cycle.toObject();
    }

    async function seedPayment(cycle, overrides = {}) {
      const created = await models.Contribution.create({
        cycleId: cycle._id,
        membershipId: oid(),
        amountETB: 1000,
        method: 'CHAPA',
        providerRef: randomRef(),
        ...overrides,
      });
      return created.toObject();
    }

    describe('cycle readiness', () => {
      it('moves the cycle to READY_FOR_DRAW once, even when the last payments land together', async () => {
        const cycle = await seedCycle();
        const payments = await Promise.all([
          seedPayment(cycle),
          seedPayment(cycle),
          seedPayment(cycle),
        ]);

        await Promise.all(payments.map((p) => stack.resolver.resolve(p)));

        const stored = await models.Cycle.findById(cycle._id).lean();
        assert.equal(stored.status, 'READY_FOR_DRAW');
        assert.equal(
          await models.AuditLog.countDocuments({
            targetId: cycle._id,
            action: 'CYCLE_READY_FOR_DRAW',
          }),
          1,
        );
        assert.equal(
          await models.LedgerEntry.countDocuments({ cycleId: cycle._id }),
          3,
        );
      });

      it('stays OPEN while someone has not paid, and the draw gate says 409', async () => {
        const cycle = await seedCycle();
        const [a, b] = await Promise.all([
          seedPayment(cycle),
          seedPayment(cycle),
        ]);

        await stack.resolver.resolve(a);
        await stack.resolver.resolve(b);

        const stored = await models.Cycle.findById(cycle._id).lean();
        assert.equal(stored.status, 'OPEN');

        await assert.rejects(
          stack.progress.assertAllContributionsVerified({ cycleId: cycle._id }),
          (err) => {
            assert.equal(err.statusCode, 409);
            assert.equal(err.code, 'INCOMPLETE_CONTRIBUTIONS');
            assert.equal(err.details[0].missing, 1);
            return true;
          },
        );
      });
    });

    describe('webhook delivery log', () => {
      it('keeps one row per event and counts every simultaneous delivery', async () => {
        const reference = randomRef();

        await Promise.all(
          Array.from({ length: 10 }, () =>
            stack.webhookLog.record({
              provider: 'CHAPA',
              eventType: 'charge.success',
              reference,
              httpStatus: 200,
              outcome: 'VERIFIED',
            }),
          ),
        );

        const rows = await models.WebhookEvent.find({ reference }).lean();
        assert.equal(rows.length, 1);
        assert.equal(rows[0].attempts, 10);
        assert.equal(rows[0].status, 'DELIVERED');
      });
    });

    describe('reconciliation read model', () => {
      it('returns dashboard-shaped data with group names, filters and counts', async () => {
        const cycle = await seedCycle();
        stack.groupNames.set(String(cycle.groupId), 'Bole Savers Circle');

        const chapaRef = randomRef();
        const telebirrRef = randomRef();
        await seedPayment(cycle, {
          providerRef: chapaRef,
          status: 'VERIFIED',
          penaltyETB: 50,
        });
        await seedPayment(cycle, {
          method: 'TELEBIRR',
          providerRef: telebirrRef,
          status: 'PENDING',
        });
        await models.WebhookEvent.create({
          provider: 'CHAPA',
          eventType: 'charge.success',
          reference: chapaRef,
          httpStatus: 502,
          status: 'FAILED',
          attempts: 3,
        });

        const result = await stack.reconciliation.getReconciliation({
          provider: 'chapa',
          limit: '200',
        });

        const mine = result.transactions.find((t) => t.reference === chapaRef);
        assert.equal(mine.provider, 'CHAPA');
        assert.equal(mine.amountEtb, 1050);
        assert.equal(mine.status, 'SUCCESS');
        assert.equal(mine.groupName, 'Bole Savers Circle');
        assert.equal(typeof mine.createdAt, 'string');

        assert.ok(
          result.transactions.every((t) => t.provider === 'CHAPA'),
          'provider filter applies',
        );
        assert.ok(
          !result.transactions.some((t) => t.reference === telebirrRef),
          'Telebirr payment is filtered out',
        );
        assert.ok(
          result.webhookLogs.some(
            (w) => w.reference === chapaRef && w.attempts === 3,
          ),
        );
        assert.ok(result.summary.failedWebhooks >= 1);
      });
    });

    describe('5-minute reconciler', () => {
      it('only re-checks old PENDING gateway payments and settles them', async () => {
        const cycle = await seedCycle();
        const old = await seedPayment(cycle, {
          createdAt: new Date(Date.now() - 10 * 60 * 1000),
        });
        const fresh = await seedPayment(cycle);
        const bank = await models.Contribution.create({
          cycleId: cycle._id,
          membershipId: oid(),
          amountETB: 1000,
          method: 'BANK_TRANSFER',
          receiptUrl: 'https://files.example/r.png',
          createdAt: new Date(Date.now() - 10 * 60 * 1000),
        });

        stack.gateway.calls.length = 0;
        const summary = await stack.reconciler.reconcileOnce();

        assert.ok(summary.checked >= 1);
        assert.ok(stack.gateway.calls.includes(old.providerRef));
        assert.ok(!stack.gateway.calls.includes(fresh.providerRef));

        const oldAfter = await models.Contribution.findById(old._id).lean();
        const freshAfter = await models.Contribution.findById(fresh._id).lean();
        const bankAfter = await models.Contribution.findById(bank._id).lean();
        assert.equal(oldAfter.status, 'VERIFIED');
        assert.equal(freshAfter.status, 'PENDING');
        assert.equal(bankAfter.status, 'PENDING');
      });
    });
  },
);
