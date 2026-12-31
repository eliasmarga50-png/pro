const {
  createConfirmationService,
} = require('../src/modules/payments/confirmation.service');

function setup(result) {
  const record = {
    _id: 'contribution',
    cycleId: 'cycle',
    method: 'TELEBIRR',
    providerRef: 'reference',
    amountETB: '100.25',
    penaltyETB: '2.50',
    status: 'PENDING',
  };
  const entries = [];
  const session = {
    withTransaction: async (operation) => {
      const status = record.status;
      const length = entries.length;
      try {
        return await operation();
      } catch (error) {
        record.status = status;
        entries.length = length;
        throw error;
      }
    },
    endSession: jest.fn(),
  };
  const Contribution = {
    findById: jest.fn(() => {
      const query = Promise.resolve(record);
      query.session = () => Promise.resolve(record);
      return query;
    }),
    updateOne: jest.fn(async (_filter, update) => {
      record.status = update.$set.status;
      return { modifiedCount: 1 };
    }),
  };
  const Cycle = {
    findById: () => ({ session: async () => ({ groupId: 'group' }) }),
  };
  const LedgerEntry = {
    create: jest.fn(async (items) => entries.push(...items)),
  };
  const queryStatus = jest.fn(async () => result);
  const service = createConfirmationService({
    connection: { startSession: async () => session },
    Contribution,
    Cycle,
    LedgerEntry,
    providers: { TELEBIRR: { queryStatus } },
  });
  return {
    service,
    record,
    entries,
    session,
    Contribution,
    LedgerEntry,
    queryStatus,
  };
}

const paid = {
  status: 'PAID',
  reference: 'reference',
  currency: 'ETB',
  amountETB: '102.75',
};

describe('Contribution confirmation', () => {
  test('records verified contribution and penalty once', async () => {
    const { service, entries, queryStatus, session } = setup(paid);
    await expect(service.reconcile('contribution')).resolves.toBe('VERIFIED');
    await expect(service.reconcile('contribution')).resolves.toBe('VERIFIED');
    expect(queryStatus).toHaveBeenCalledTimes(1);
    expect(entries).toEqual([
      expect.objectContaining({
        groupId: 'group',
        entryType: 'CONTRIBUTION',
        amountETB: '100.25',
      }),
      expect.objectContaining({
        groupId: 'group',
        entryType: 'PENALTY',
        amountETB: '2.50',
      }),
    ]);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  test('leaves pending payments unchanged', async () => {
    const { service, record, entries } = setup({ status: 'PENDING' });
    await expect(service.reconcile('contribution')).resolves.toBe('PENDING');
    expect(record.status).toBe('PENDING');
    expect(entries).toHaveLength(0);
  });

  test('records a definitive failure without ledger entries', async () => {
    const { service, record, entries } = setup({
      status: 'FAILED',
      reference: 'reference',
    });
    await expect(service.reconcile('contribution')).resolves.toBe('FAILED');
    expect(record.status).toBe('FAILED');
    expect(entries).toHaveLength(0);
  });

  test.each([
    { ...paid, amountETB: '102.74' },
    { ...paid, currency: 'USD' },
    { ...paid, reference: 'other' },
  ])('rejects mismatched payment details', async (result) => {
    const { service, record, entries } = setup(result);
    await expect(service.reconcile('contribution')).rejects.toThrow();
    expect(record.status).toBe('PENDING');
    expect(entries).toHaveLength(0);
  });

  test('keeps the contribution pending when ledger writing fails', async () => {
    const { service, record, entries, LedgerEntry, session } = setup(paid);
    LedgerEntry.create.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(service.reconcile('contribution')).rejects.toThrow(
      'database unavailable',
    );
    expect(record.status).toBe('PENDING');
    expect(entries).toHaveLength(0);
    expect(session.endSession).toHaveBeenCalled();
  });

  test('leaves payment pending when provider times out', async () => {
    const { service, record, queryStatus } = setup(paid);
    queryStatus.mockRejectedValueOnce(new Error('timeout'));
    await expect(service.reconcile('contribution')).rejects.toThrow('timeout');
    expect(record.status).toBe('PENDING');
  });
});
