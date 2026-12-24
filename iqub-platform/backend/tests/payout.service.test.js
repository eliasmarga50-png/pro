const {
  createPayoutService,
} = require('../src/modules/payouts/payout.service');

function setup(status) {
  const payout = {
    _id: 'payout',
    cycleId: 'cycle',
    winnerMembershipId: 'winner',
    status,
  };
  const Payout = {
    findById: async () => payout,
    findOneAndUpdate: jest.fn(async (_filter, update) => {
      Object.assign(payout, update.$set);
      return payout;
    }),
  };
  return { payout, Payout, service: createPayoutService({ Payout }) };
}

test('records a failure once and preserves the winner', async () => {
  const { service, payout, Payout } = setup('PENDING');
  await service.recordFailure('payout');
  await service.recordFailure('payout');
  expect(payout).toMatchObject({
    status: 'RETRY_PENDING',
    winnerMembershipId: 'winner',
  });
  expect(Payout.findOneAndUpdate).toHaveBeenCalledTimes(1);
});

test('retry waits for approval without changing the draw or payout', async () => {
  const { service, payout, Payout } = setup('RETRY_PENDING');
  await expect(service.requestRetry('payout')).resolves.toEqual({
    payout,
    disposition: 'AWAITING_APPROVAL',
  });
  expect(payout.winnerMembershipId).toBe('winner');
  expect(Payout.findOneAndUpdate).not.toHaveBeenCalled();
});

test('completed payouts cannot fail or retry', async () => {
  const { service } = setup('COMPLETED');
  await expect(service.recordFailure('payout')).rejects.toMatchObject({
    code: 'INVALID_PAYOUT_TRANSITION',
  });
  await expect(service.requestRetry('payout')).rejects.toMatchObject({
    code: 'PAYOUT_NOT_RETRYABLE',
  });
});
