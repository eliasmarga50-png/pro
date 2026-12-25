const { oid, createFakeModel, createFakeTransaction } = require('./fakes');
const { createAuditRecorder } = require('../../src/shared/audit');
const { LedgerService } = require('../../src/modules/ledger/ledger.service');
const {
  SettlementService,
} = require('../../src/modules/payments/settlement.service');
const {
  PaymentResolver,
} = require('../../src/modules/payments/payment-resolver');
const {
  ContributionService,
} = require('../../src/modules/payments/contribution.service');

function makeGateway(overrides = {}) {
  return {
    initializeTransaction: jest
      .fn()
      .mockResolvedValue({ checkoutUrl: 'https://pay.example/checkout' }),
    verifyTransaction: jest.fn().mockResolvedValue({
      status: 'SUCCESS',
      amountETB: 1000,
      currency: 'ETB',
    }),
    ...overrides,
  };
}

/** Builds the whole payments + ledger stack on in-memory fake models. */
function buildFixture(options = {}) {
  const Contribution = createFakeModel({
    unique: [['cycleId', 'membershipId'], ['providerRef']],
  });
  const Cycle = createFakeModel();
  const LedgerEntry = createFakeModel({
    failCreateWhen: options.failLedgerWhen,
  });
  const AuditLog = createFakeModel();
  const runInTransaction = createFakeTransaction([
    Contribution,
    LedgerEntry,
    AuditLog,
  ]);
  const audit = createAuditRecorder(AuditLog);

  let currentTime = options.now || new Date('2027-01-05T10:00:00Z');
  const clock = {
    now: () => currentTime,
    set(time) {
      currentTime = time;
    },
  };

  const memberships = new Map();
  const groupsPort = {
    findMembership: jest.fn(
      async ({ userId, groupId }) =>
        memberships.get(`${userId}:${groupId}`) || null,
    ),
    getContributionAmountETB: jest.fn(async () => 1000),
    calculatePenaltyETB: jest.fn(async () => 0),
    getCustomer: jest.fn(async () => ({ phoneNumber: '0911000000' })),
  };

  const gateway = options.gateway || makeGateway();
  const gateways = { CHAPA: gateway };

  const ledgerService = new LedgerService({ LedgerEntry, groupsPort });
  const settlement = new SettlementService({
    Contribution,
    Cycle,
    ledgerService,
    audit,
    runInTransaction,
  });
  const resolver = new PaymentResolver({
    gateways,
    settlement,
    audit,
    now: clock.now,
    abandonAfterMs: 60 * 60 * 1000,
  });
  const contributionService = new ContributionService({
    Contribution,
    Cycle,
    groupsPort,
    gateways,
    settlement,
    audit,
    runInTransaction,
    returnUrlBase: 'https://app.example',
    now: clock.now,
    txRefFactory: () => `IQ-fixed-${Contribution.store.length + 1}`,
  });

  let refCounter = 0;

  return {
    Contribution,
    Cycle,
    LedgerEntry,
    AuditLog,
    groupsPort,
    gateway,
    gateways,
    clock,
    ledgerService,
    settlement,
    resolver,
    contributionService,
    runInTransaction,
    audit,
    seedCycle(overrides = {}) {
      return Cycle.seed({
        groupId: oid(),
        cycleNumber: 1,
        status: 'OPEN',
        dueDate: new Date('2027-01-10'),
        drawDate: new Date('2027-01-12'),
        ...overrides,
      });
    },
    addMember({ userId, groupId, groupRole = 'MEMBER', status = 'ACTIVE' }) {
      const membership = { _id: oid(), status, groupRole };
      memberships.set(`${userId}:${groupId}`, membership);
      return membership;
    },
    seedContribution(overrides = {}) {
      refCounter += 1;
      return Contribution.seed({
        cycleId: oid(),
        membershipId: oid(),
        amountETB: 1000,
        penaltyETB: 0,
        method: 'CHAPA',
        providerRef: `IQ-seed-${refCounter}`,
        status: 'PENDING',
        createdAt: new Date(currentTime.getTime() - 10 * 60 * 1000),
        ...overrides,
      });
    },
  };
}

module.exports = {
  buildFixture,
  makeGateway,
};
