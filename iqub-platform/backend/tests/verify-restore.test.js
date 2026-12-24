const { collectSummary, verifyRestore } = require('../scripts/verify-restore');

test('summarizes counts and exact ledger totals from a restored database', async () => {
  const db = {
    collection: () => ({
      countDocuments: async () => 2,
      aggregate: () => ({
        toArray: async () => [
          { _id: 'CONTRIBUTION', total: { toString: () => '200.50' } },
        ],
      }),
    }),
  };
  await expect(collectSummary(db)).resolves.toEqual({
    counts: {
      cycles: 2,
      contributions: 2,
      ledgerEntries: 2,
      payouts: 2,
      drawResults: 2,
    },
    ledgerTotals: { CONTRIBUTION: '200.50' },
  });
});

test('requires an explicit restore target and manifest', async () => {
  await expect(verifyRestore()).rejects.toThrow('restore-test URI');
});
