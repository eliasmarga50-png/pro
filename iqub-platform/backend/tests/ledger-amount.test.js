const mongoose = require('mongoose');
const { LedgerEntry } = require('../src/modules/ledger/ledger-entry.model');

function entry(amountETB) {
  return new LedgerEntry({
    groupId: new mongoose.Types.ObjectId(),
    cycleId: new mongoose.Types.ObjectId(),
    referenceId: new mongoose.Types.ObjectId(),
    entryType: 'CORRECTION',
    amountETB,
  });
}

describe('Ledger decimal amounts', () => {
  test.each(['0.01', '-12.50', '1000', 1000])(
    'accepts exact amount %s',
    async (amount) => {
      const record = entry(amount);
      await expect(record.validate()).resolves.toBeUndefined();
      expect(record.amountETB.toString()).toBe(String(amount));
    },
  );

  test.each([0.1, '1.001', 'NaN', 'Infinity'])(
    'rejects inexact amount %s',
    async (amount) => {
      await expect(entry(amount).validate()).rejects.toMatchObject({
        errors: { amountETB: expect.any(Error) },
      });
    },
  );
});
