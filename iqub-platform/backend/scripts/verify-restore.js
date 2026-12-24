const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const COLLECTIONS = [
  'cycles',
  'contributions',
  'ledgerEntries',
  'payouts',
  'drawResults',
];

async function collectSummary(db) {
  const counts = {};
  for (const name of COLLECTIONS) {
    counts[name] = await db.collection(name).countDocuments({});
  }
  const rows = await db
    .collection('ledgerEntries')
    .aggregate([
      {
        $group: {
          _id: '$entryType',
          total: { $sum: { $toDecimal: '$amountETB' } },
        },
      },
      { $sort: { _id: 1 } },
    ])
    .toArray();
  const ledgerTotals = Object.fromEntries(
    rows.map((row) => [row._id, row.total.toString()]),
  );
  return { counts, ledgerTotals };
}

async function verifyRestore(uri, manifestPath) {
  if (!uri || !manifestPath)
    throw new Error('A restore-test URI and manifest path are required');
  const expected = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const connection = await mongoose.createConnection(uri).asPromise();
  try {
    const actual = await collectSummary(connection.db);
    assert.deepStrictEqual(actual, expected);
  } finally {
    await connection.close();
  }
}

if (require.main === module) {
  verifyRestore(process.env.RESTORE_TEST_MONGODB_URI, process.argv[2]).then(
    () => process.stdout.write('Restore summary matches the manifest.\n'),
    () => {
      process.stderr.write(
        'Restore verification failed. Check the test target and manifest.\n',
      );
      process.exitCode = 1;
    },
  );
}

module.exports = { collectSummary, verifyRestore };
