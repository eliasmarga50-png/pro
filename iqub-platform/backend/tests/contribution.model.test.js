const mongoose = require('mongoose');
const {
  Contribution,
  contributionSchema,
} = require('../src/models/contribution.model');

function contribution(overrides = {}) {
  return new Contribution({
    cycleId: new mongoose.Types.ObjectId(),
    membershipId: new mongoose.Types.ObjectId(),
    amountETB: '125.50',
    method: 'TELEBIRR',
    ...overrides,
  });
}

describe('Contribution model', () => {
  test('defaults to pending and preserves decimal amounts', async () => {
    const record = contribution();
    await expect(record.validate()).resolves.toBeUndefined();
    expect(record.status).toBe('PENDING');
    expect(record.amountETB.toString()).toBe('125.50');
    expect(record.penaltyETB.toString()).toBe('0.00');
  });

  test.each(['0', '-1', '1.001', 'NaN', 0.1])(
    'rejects invalid amount %s',
    async (amountETB) => {
      await expect(
        contribution({ amountETB }).validate(),
      ).rejects.toMatchObject({
        errors: { amountETB: expect.any(Error) },
      });
    },
  );

  test('requires a valid method and identifiers', async () => {
    await expect(
      contribution({ cycleId: undefined, method: 'OTHER' }).validate(),
    ).rejects.toMatchObject({
      errors: { cycleId: expect.any(Error), method: expect.any(Error) },
    });
  });

  test('declares unique cycle membership and sparse provider reference indexes', () => {
    expect(contributionSchema.indexes()).toEqual(
      expect.arrayContaining([
        [
          { cycleId: 1, membershipId: 1 },
          expect.objectContaining({ unique: true }),
        ],
        [
          { providerRef: 1 },
          expect.objectContaining({ unique: true, sparse: true }),
        ],
      ]),
    );
  });

  test('omits a missing provider reference', () => {
    expect(contribution({ providerRef: null }).providerRef).toBeUndefined();
  });
});
