const mongoose = require('mongoose');
const { Payout, payoutSchema } = require('../src/models/payout.model');

function payout(overrides = {}) {
  return new Payout({
    cycleId: new mongoose.Types.ObjectId(),
    winnerMembershipId: new mongoose.Types.ObjectId(),
    amountETB: '1200.50',
    ...overrides,
  });
}

describe('Payout model', () => {
  test('starts pending with an exact amount', async () => {
    const record = payout();
    await expect(record.validate()).resolves.toBeUndefined();
    expect(record.status).toBe('PENDING');
    expect(record.amountETB.toString()).toBe('1200.50');
  });

  test.each(['0', '-1', '1.001'])(
    'rejects invalid amounts %s',
    async (amountETB) => {
      await expect(payout({ amountETB }).validate()).rejects.toMatchObject({
        errors: { amountETB: expect.any(Error) },
      });
    },
  );

  test('declares one payout per cycle', () => {
    expect(payoutSchema.indexes()).toEqual(
      expect.arrayContaining([
        [{ cycleId: 1 }, expect.objectContaining({ unique: true })],
      ]),
    );
  });
});
