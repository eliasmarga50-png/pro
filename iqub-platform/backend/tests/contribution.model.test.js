const mongoose = require('mongoose');
const {
  Contribution,
  contributionSchema,
} = require('../src/modules/payments/contribution.model');

function objectId() {
  return new mongoose.Types.ObjectId();
}

describe('Contribution model', () => {
  const chapaContribution = () => ({
    cycleId: objectId(),
    membershipId: objectId(),
    amountETB: 1000,
    method: 'CHAPA',
    providerRef: 'tx_ref_123',
  });

  test('accepts a valid gateway contribution with defaults', async () => {
    const contribution = new Contribution(chapaContribution());

    await expect(contribution.validate()).resolves.toBeUndefined();
    expect(contribution.status).toBe('PENDING');
    expect(contribution.penaltyETB).toBe(0);
  });

  test('requires cycleId, membershipId, amountETB and method', async () => {
    const error = await new Contribution({}).validate().catch((err) => err);

    expect(error.errors.cycleId).toBeDefined();
    expect(error.errors.membershipId).toBeDefined();
    expect(error.errors.amountETB).toBeDefined();
    expect(error.errors.method).toBeDefined();
  });

  test('rejects negative amounts, unknown methods and unknown statuses', async () => {
    const error = await new Contribution({
      ...chapaContribution(),
      amountETB: -5,
      penaltyETB: -1,
      method: 'CASH',
      status: 'DONE',
    })
      .validate()
      .catch((err) => err);

    expect(error.errors.amountETB).toBeDefined();
    expect(error.errors.penaltyETB).toBeDefined();
    expect(error.errors.method).toBeDefined();
    expect(error.errors.status).toBeDefined();
  });

  test('requires providerRef for Chapa and Telebirr payments', async () => {
    for (const method of ['CHAPA', 'TELEBIRR']) {
      const error = await new Contribution({
        ...chapaContribution(),
        method,
        providerRef: undefined,
      })
        .validate()
        .catch((err) => err);

      expect(error.errors.providerRef).toBeDefined();
    }
  });

  test('requires receiptUrl for bank transfers but not providerRef', async () => {
    const base = {
      cycleId: objectId(),
      membershipId: objectId(),
      amountETB: 1000,
      method: 'BANK_TRANSFER',
    };

    const missing = await new Contribution(base).validate().catch((err) => err);
    expect(missing.errors.receiptUrl).toBeDefined();
    expect(missing.errors.providerRef).toBeUndefined();

    await expect(
      new Contribution({
        ...base,
        receiptUrl: 'https://example.com/receipt.png',
      }).validate(),
    ).resolves.toBeUndefined();
  });

  test('declares the unique {cycleId, membershipId} and sparse unique providerRef indexes', () => {
    const indexes = contributionSchema.indexes();

    const pair = indexes.find(
      ([fields]) => fields.cycleId === 1 && fields.membershipId === 1,
    );
    const providerRef = indexes.find(([fields]) => fields.providerRef === 1);

    expect(pair[1].unique).toBe(true);
    expect(providerRef[1].unique).toBe(true);
    expect(providerRef[1].sparse).toBe(true);
  });
});
