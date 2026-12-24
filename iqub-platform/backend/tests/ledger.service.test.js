const { buildFixture } = require('./helpers/payments-fixture');
const { oid } = require('./helpers/fakes');
const { ZodError } = require('zod');

function setup() {
  const fx = buildFixture();
  const groupId = oid();
  const userId = String(oid());
  fx.addMember({ userId, groupId });
  return { fx, groupId, userId };
}

function seedEntries(fx, groupId, cycleId, count) {
  for (let i = 0; i < count; i += 1) {
    fx.LedgerEntry.seed({
      groupId,
      cycleId,
      entryType: i % 2 === 0 ? 'CONTRIBUTION' : 'PENALTY',
      amountETB: 100 + i,
      referenceId: oid(),
      recordedAt: new Date(Date.UTC(2027, 0, 1 + i)),
    });
  }
}

describe('LedgerService.listLedger', () => {
  test('only active group members can read the ledger', async () => {
    const { fx, groupId } = setup();
    const pending = String(oid());
    fx.addMember({ userId: pending, groupId, status: 'PENDING' });

    for (const userId of [String(oid()), pending]) {
      await expect(
        fx.ledgerService.listLedger({ groupId: String(groupId), userId }),
      ).rejects.toMatchObject({ statusCode: 403, code: 'NOT_A_GROUP_MEMBER' });
    }
  });

  test('returns newest entries first with pagination details', async () => {
    const { fx, groupId, userId } = setup();
    seedEntries(fx, groupId, oid(), 5);
    seedEntries(fx, oid(), oid(), 3); // another group's entries stay hidden

    const result = await fx.ledgerService.listLedger({
      groupId: String(groupId),
      userId,
      query: { limit: '2', page: '2' },
    });

    expect(result.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 5,
      totalPages: 3,
    });
    expect(result.data.map((e) => e.amountETB)).toEqual([102, 101]);
    expect(result.data[0]).toEqual({
      id: expect.any(String),
      groupId: String(groupId),
      cycleId: expect.any(String),
      entryType: 'CONTRIBUTION',
      amountETB: 102,
      referenceId: expect.any(String),
      correctionOf: null,
      recordedAt: expect.any(Date),
    });
  });

  test('filters by cycle and entry type', async () => {
    const { fx, groupId, userId } = setup();
    const cycleA = oid();
    const cycleB = oid();
    seedEntries(fx, groupId, cycleA, 4);
    seedEntries(fx, groupId, cycleB, 2);

    const byCycle = await fx.ledgerService.listLedger({
      groupId: String(groupId),
      userId,
      query: { cycleId: String(cycleB) },
    });
    expect(byCycle.pagination.total).toBe(2);

    const byType = await fx.ledgerService.listLedger({
      groupId: String(groupId),
      userId,
      query: { entryType: 'PENALTY' },
    });
    expect(byType.data.every((e) => e.entryType === 'PENALTY')).toBe(true);
  });

  test('summary adds up totals and the net balance', async () => {
    const { fx, groupId, userId } = setup();
    fx.LedgerEntry.aggregate = async () => [
      { _id: 'CONTRIBUTION', totalETB: 3000 },
      { _id: 'PENALTY', totalETB: 100.456 },
      { _id: 'PAYOUT', totalETB: 2000 },
    ];

    const { summary } = await fx.ledgerService.listLedger({
      groupId: String(groupId),
      userId,
    });

    expect(summary.totalsByType).toEqual({
      CONTRIBUTION: 3000,
      PENALTY: 100.46,
      PAYOUT: 2000,
      CORRECTION: 0,
    });
    expect(summary.netBalanceETB).toBe(1100.46);
  });

  test('rejects invalid query values', async () => {
    const { fx, groupId, userId } = setup();

    for (const query of [
      { limit: '1000' },
      { page: '0' },
      { entryType: 'LOAN' },
      { cycleId: 'abc' },
      { from: '2027-02-01', to: '2027-01-01' },
    ]) {
      await expect(
        fx.ledgerService.listLedger({
          groupId: String(groupId),
          userId,
          query,
        }),
      ).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe('LedgerService.appendCorrection', () => {
  test('appends a CORRECTION that points at the original entry', async () => {
    const { fx, groupId } = setup();
    const original = fx.LedgerEntry.seed({
      groupId,
      cycleId: oid(),
      entryType: 'CONTRIBUTION',
      amountETB: 1000,
      referenceId: oid(),
    });

    const correction = await fx.ledgerService.appendCorrection({
      originalEntryId: String(original._id),
      amountETB: -200,
    });

    expect(correction).toMatchObject({
      entryType: 'CORRECTION',
      amountETB: -200,
      correctionOf: original._id,
      referenceId: original.referenceId,
      groupId,
    });
    expect(fx.LedgerEntry.store).toHaveLength(2);
    expect(fx.LedgerEntry.store[0].amountETB).toBe(1000);
  });

  test('refuses unknown entries and corrections of corrections', async () => {
    const { fx, groupId } = setup();
    const correction = fx.LedgerEntry.seed({
      groupId,
      cycleId: oid(),
      entryType: 'CORRECTION',
      amountETB: -5,
      referenceId: oid(),
    });

    await expect(
      fx.ledgerService.appendCorrection({
        originalEntryId: String(oid()),
        amountETB: 1,
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    await expect(
      fx.ledgerService.appendCorrection({
        originalEntryId: String(correction._id),
        amountETB: 1,
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'CANNOT_CORRECT_A_CORRECTION',
    });
  });
});
