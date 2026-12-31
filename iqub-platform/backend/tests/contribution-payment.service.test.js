const {
  createContributionPaymentService,
} = require('../src/modules/payments/contribution-payment.service');

function setup(overrides = {}) {
  const cycle = { groupId: 'group', status: 'OPEN', ...overrides.cycle };
  const membership = {
    groupId: 'group',
    status: 'ACTIVE',
    ...overrides.membership,
  };
  const group = {
    status: 'ACTIVE',
    contributionAmountETB: '125.50',
    ...overrides.group,
  };
  const paymentService = { initiate: jest.fn(async () => 'pending') };
  const service = createContributionPaymentService({
    Cycle: { findById: async () => cycle },
    Membership: { findById: async () => membership },
    IqubGroup: { findById: async () => group },
    calculatePenalty: async () => '2.50',
    paymentService,
  });
  return { service, paymentService };
}

const request = {
  cycleId: 'cycle',
  membershipId: 'member',
  method: 'TELEBIRR',
};

describe('Contribution payment preparation', () => {
  test('uses stored group terms and the penalty calculation', async () => {
    const { service, paymentService } = setup();
    await expect(
      service.initiate({ ...request, amountETB: '1.00' }),
    ).resolves.toBe('pending');
    expect(paymentService.initiate).toHaveBeenCalledWith({
      ...request,
      amountETB: '125.50',
      penaltyETB: '2.50',
    });
  });

  test.each([
    { cycle: { status: 'DRAWN' } },
    { membership: { status: 'PENDING' } },
    { membership: { groupId: 'another-group' } },
    { group: { status: 'CLOSED' } },
  ])('rejects ineligible financial records', async (overrides) => {
    const { service, paymentService } = setup(overrides);
    await expect(service.initiate(request)).rejects.toMatchObject({
      status: 409,
    });
    expect(paymentService.initiate).not.toHaveBeenCalled();
  });
});
