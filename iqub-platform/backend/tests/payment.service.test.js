const {
  createPaymentService,
} = require('../src/modules/payments/payment.service');
const {
  createOrderReference,
} = require('../src/providers/telebirr/order-reference');

const request = {
  cycleId: 'cycle',
  membershipId: 'member',
  amountETB: '100.25',
  penaltyETB: '2.50',
  method: 'TELEBIRR',
};
const attemptId = '550e8400-e29b-41d4-a716-446655440000';

function setup() {
  const Contribution = {
    create: jest.fn(async (record) => record),
    findOne: jest.fn(),
  };
  const provider = {
    createReference: createOrderReference,
    initiate: jest.fn(async () => ({ checkoutId: 'checkout' })),
    queryStatus: jest.fn(),
  };
  const service = createPaymentService({
    Contribution,
    providers: { TELEBIRR: provider },
    newAttemptId: () => attemptId,
  });
  return { service, Contribution, provider };
}

describe('Payment initiation', () => {
  test('persists pending before initiating the exact ETB total', async () => {
    const { service, Contribution, provider } = setup();
    const result = await service.initiate(request);
    expect(Contribution.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'PENDING',
        providerRef: createOrderReference(attemptId),
      }),
    );
    expect(provider.initiate).toHaveBeenCalledWith({
      reference: createOrderReference(attemptId),
      amountETB: '102.75',
      currency: 'ETB',
    });
    expect(result.checkout).toEqual({ checkoutId: 'checkout' });
  });

  test('returns the existing contribution without initiating a second charge', async () => {
    const { service, Contribution, provider } = setup();
    const existing = { ...request, status: 'PENDING', providerRef: 'existing' };
    Contribution.create.mockRejectedValueOnce({ code: 11000 });
    Contribution.findOne.mockResolvedValueOnce(existing);
    await expect(service.initiate(request)).resolves.toEqual({
      contribution: existing,
      checkout: null,
      existing: true,
    });
    expect(provider.initiate).not.toHaveBeenCalled();
  });

  test('rejects a conflicting duplicate request', async () => {
    const { service, Contribution, provider } = setup();
    Contribution.create.mockRejectedValueOnce({ code: 11000 });
    Contribution.findOne.mockResolvedValueOnce({
      ...request,
      amountETB: '99.00',
    });
    await expect(service.initiate(request)).rejects.toThrow(
      'different payment details',
    );
    expect(provider.initiate).not.toHaveBeenCalled();
  });

  test('keeps the pending record when initiation times out', async () => {
    const { service, Contribution, provider } = setup();
    provider.initiate.mockRejectedValueOnce(new Error('timeout'));
    await expect(service.initiate(request)).rejects.toThrow('timeout');
    expect(Contribution.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PENDING' }),
    );
  });

  test('rejects invalid amounts before creating a record', async () => {
    const { service, Contribution } = setup();
    await expect(
      service.initiate({ ...request, amountETB: '1.001' }),
    ).rejects.toThrow();
    expect(Contribution.create).not.toHaveBeenCalled();
  });
});
