const { Contribution } = require('../src/models/contribution.model');
const { Cycle } = require('../src/models/cycle.model');
const { IqubGroup } = require('../src/models/iqub-group.model');
const { Membership } = require('../src/models/membership.model');
const { LedgerEntry } = require('../src/modules/ledger/ledger-entry.model');
const {
  createPaymentWorkflow,
} = require('../src/modules/payments/payment-workflow');
const {
  createOrderReference,
} = require('../src/providers/telebirr/order-reference');

afterEach(() => jest.restoreAllMocks());

test('composes initiation and reconciliation using stored financial terms', async () => {
  const cycle = { groupId: 'group', status: 'OPEN' };
  const membership = { groupId: 'group', status: 'ACTIVE' };
  const group = { status: 'ACTIVE', contributionAmountETB: '10.25' };
  const record = {};
  jest.spyOn(Cycle, 'findById').mockImplementation(() => {
    const query = Promise.resolve(cycle);
    query.session = async () => cycle;
    return query;
  });
  jest.spyOn(Membership, 'findById').mockResolvedValue(membership);
  jest.spyOn(IqubGroup, 'findById').mockResolvedValue(group);
  jest.spyOn(Contribution, 'create').mockImplementation(async (data) => {
    Object.assign(record, data, { _id: 'contribution' });
    return record;
  });
  jest.spyOn(Contribution, 'findById').mockImplementation(() => {
    const query = Promise.resolve(record);
    query.session = async () => record;
    return query;
  });
  jest
    .spyOn(Contribution, 'updateOne')
    .mockImplementation(async (_filter, update) => {
      record.status = update.$set.status;
      return { modifiedCount: 1 };
    });
  const writeLedger = jest.spyOn(LedgerEntry, 'create').mockResolvedValue([]);
  const provider = {
    createReference: createOrderReference,
    initiate: async () => ({ checkoutId: 'example' }),
    queryStatus: async (reference) => ({
      status: 'PAID',
      reference,
      currency: 'ETB',
      amountETB: '10.25',
    }),
  };
  const session = {
    withTransaction: async (operation) => operation(),
    endSession: async () => {},
  };
  const workflow = createPaymentWorkflow({
    providers: { TELEBIRR: provider },
    calculatePenalty: async () => '0.00',
    connection: { startSession: async () => session },
  });
  const result = await workflow.contributionPayments.initiate({
    cycleId: 'cycle',
    membershipId: 'member',
    method: 'TELEBIRR',
  });
  expect(result.checkout).toEqual({ checkoutId: 'example' });
  await expect(workflow.confirmation.reconcile('contribution')).resolves.toBe(
    'VERIFIED',
  );
  expect(writeLedger).toHaveBeenCalledWith(
    [expect.objectContaining({ groupId: 'group', amountETB: '10.25' })],
    { session },
  );
});

test('requires an explicit penalty policy', () => {
  expect(() => createPaymentWorkflow({ providers: {} })).toThrow('penalty');
});
