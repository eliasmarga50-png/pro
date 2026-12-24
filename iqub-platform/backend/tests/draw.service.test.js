const { createDrawService } = require('../src/modules/draws/draw.service');
const { createDrawLock } = require('../src/modules/draws/draw-lock');

function query(value) {
  return { session: async () => value };
}

function setup() {
  const cycle = { _id: 'cycle', groupId: 'group', status: 'OPEN' };
  const memberships = [
    { _id: 'a', status: 'ACTIVE' },
    { _id: 'b', status: 'ACTIVE' },
  ];
  const contributions = memberships.map((member) => ({
    membershipId: member._id,
    status: 'VERIFIED',
    amountETB: '100.00',
  }));
  const records = { draws: [], audits: [], payouts: [] };
  const keys = new Map();
  const redis = {
    set: async (key, token) => {
      if (keys.has(key)) return null;
      keys.set(key, token);
      return 'OK';
    },
    eval: async (_script, [key], [token]) => {
      if (keys.get(key) === token) keys.delete(key);
    },
  };
  const session = {
    withTransaction: async (operation) => {
      const before = { ...cycle };
      const lengths = Object.fromEntries(
        Object.entries(records).map(([key, value]) => [key, value.length]),
      );
      try {
        return await operation();
      } catch (error) {
        Object.keys(cycle).forEach((key) => delete cycle[key]);
        Object.assign(cycle, before);
        Object.entries(records).forEach(([key, value]) => {
          value.length = lengths[key];
        });
        throw error;
      }
    },
    endSession: async () => {},
  };
  const Cycle = {
    findById: () => query(cycle),
    find: () => query([]),
    updateOne: async (_filter, update) => {
      Object.assign(cycle, update.$set);
      return { modifiedCount: 1 };
    },
  };
  const Payout = {
    create: jest.fn(async (items) => records.payouts.push(...items)),
  };
  const IqubGroup = {
    findById: () => query({ contributionAmountETB: '100.00' }),
    updateOne: jest.fn(async () => ({ modifiedCount: 1 })),
  };
  const service = createDrawService({
    connection: { startSession: async () => session },
    lock: createDrawLock({ redis }),
    Cycle,
    IqubGroup,
    Membership: { find: () => query(memberships) },
    Contribution: { find: () => query(contributions) },
    DrawResult: {
      create: async (items) => {
        records.draws.push(...items);
        return items;
      },
    },
    AuditLog: { create: async (items) => records.audits.push(...items) },
    Payout,
    calculatePayoutMinor: async () => 20000,
    chooseWinner: (ids) => ids[0],
  });
  return { service, cycle, contributions, records, Payout, session, IqubGroup };
}

const request = { cycleId: 'cycle', actorId: 'actor' };

test('records the winner, audit and pending payout together', async () => {
  const { service, cycle, records } = setup();
  await expect(service.draw(request)).resolves.toMatchObject({
    winnerMembershipId: 'a',
  });
  expect(cycle).toMatchObject({ status: 'DRAWN', winnerMembershipId: 'a' });
  expect(records.draws).toHaveLength(1);
  expect(records.audits).toHaveLength(1);
  expect(records.payouts).toEqual([
    expect.objectContaining({ status: 'PENDING', amountETB: '200.00' }),
  ]);
  await expect(service.draw(request)).rejects.toMatchObject({
    code: 'DRAW_ALREADY_RECORDED',
  });
});

test('concurrent requests produce one recorded winner', async () => {
  const { service, records } = setup();
  const results = await Promise.allSettled([
    service.draw(request),
    service.draw(request),
  ]);
  expect(
    results.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1);
  expect(records.draws).toHaveLength(1);
  expect(records.payouts).toHaveLength(1);
});

test('serializes group draws inside the same transaction', async () => {
  const { service, session, IqubGroup } = setup();
  await service.draw(request);
  expect(IqubGroup.updateOne).toHaveBeenCalledWith(
    { _id: 'group' },
    { $inc: { drawRevision: 1 } },
    { session },
  );
});

test('incomplete contributions leave the cycle unchanged', async () => {
  const { service, cycle, contributions, records } = setup();
  contributions[0].status = 'PENDING';
  await expect(service.draw(request)).rejects.toMatchObject({
    code: 'INCOMPLETE_CONTRIBUTIONS',
    status: 409,
  });
  expect(cycle.status).toBe('OPEN');
  expect(records.draws).toHaveLength(0);
});

test('a payout persistence failure rolls back the draw transaction', async () => {
  const { service, cycle, records, Payout } = setup();
  Payout.create.mockRejectedValueOnce(new Error('database failure'));
  await expect(service.draw(request)).rejects.toThrow('database failure');
  expect(cycle.status).toBe('OPEN');
  expect(records).toEqual({ draws: [], audits: [], payouts: [] });
});
