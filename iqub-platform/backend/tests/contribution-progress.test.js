const { buildFixture } = require('./helpers/payments-fixture');
const { oid } = require('./helpers/fakes');

function setup({ required = 2 } = {}) {
  const fx = buildFixture();
  fx.groupsPort.countActiveMembers.mockResolvedValue(required);
  const cycle = fx.seedCycle();
  return { fx, cycle };
}

function pay(fx, cycle, overrides = {}) {
  return fx.seedContribution({ cycleId: cycle._id, ...overrides });
}

describe('ContributionProgressService', () => {
  test('counts verified, pending and missing contributions', async () => {
    const { fx, cycle } = setup({ required: 4 });
    pay(fx, cycle, { status: 'VERIFIED' });
    pay(fx, cycle, { status: 'VERIFIED' });
    pay(fx, cycle, { status: 'PENDING' });
    pay(fx, cycle, { status: 'REJECTED' });

    const progress = await fx.progressService.getProgress({
      cycleId: cycle._id,
    });

    expect(progress).toEqual({
      cycleId: String(cycle._id),
      cycleStatus: 'OPEN',
      required: 4,
      verified: 2,
      pending: 1,
      missing: 2,
      complete: false,
    });
  });

  test('assertAllContributionsVerified blocks the draw with 409 until everyone paid', async () => {
    const { fx, cycle } = setup({ required: 2 });
    pay(fx, cycle, { status: 'VERIFIED' });

    await expect(
      fx.progressService.assertAllContributionsVerified({ cycleId: cycle._id }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'INCOMPLETE_CONTRIBUTIONS',
      details: [expect.objectContaining({ missing: 1, complete: false })],
    });

    pay(fx, cycle, { status: 'VERIFIED' });
    await expect(
      fx.progressService.assertAllContributionsVerified({ cycleId: cycle._id }),
    ).resolves.toMatchObject({ complete: true, missing: 0 });
  });

  test('an empty group is never complete, and unknown cycles return 404', async () => {
    const { fx, cycle } = setup({ required: 0 });

    const progress = await fx.progressService.getProgress({
      cycleId: cycle._id,
    });
    expect(progress.complete).toBe(false);

    await expect(
      fx.progressService.getProgress({ cycleId: oid() }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'CYCLE_NOT_FOUND' });
  });

  test('reports clearly when the groups module cannot count members yet', async () => {
    const { fx, cycle } = setup();
    delete fx.groupsPort.countActiveMembers;

    await expect(
      fx.progressService.getProgress({ cycleId: cycle._id }),
    ).rejects.toMatchObject({
      statusCode: 501,
      code: 'GROUPS_PORT_INCOMPLETE',
    });
    await expect(
      fx.progressService.markReadyIfComplete({ cycleId: cycle._id }),
    ).resolves.toEqual({ updated: false, reason: 'NO_MEMBER_COUNT' });
  });

  test('the payment that completes a cycle moves it to READY_FOR_DRAW exactly once', async () => {
    const { fx, cycle } = setup({ required: 2 });
    const first = pay(fx, cycle);
    const second = pay(fx, cycle);

    await fx.resolver.resolve(first);
    expect(fx.Cycle.store[0].status).toBe('OPEN');

    await fx.resolver.resolve(second);
    expect(fx.Cycle.store[0].status).toBe('READY_FOR_DRAW');

    const readyAudits = fx.AuditLog.store.filter(
      (a) => a.action === 'CYCLE_READY_FOR_DRAW',
    );
    expect(readyAudits).toHaveLength(1);
    expect(readyAudits[0].targetId).toEqual(cycle._id);

    // Calling it again changes nothing.
    await expect(
      fx.progressService.markReadyIfComplete({ cycleId: cycle._id }),
    ).resolves.toMatchObject({ updated: false, reason: 'NOT_OPEN' });
  });

  test('a failing readiness check never breaks a settlement that already committed', async () => {
    const { fx, cycle } = setup({ required: 1 });
    fx.groupsPort.countActiveMembers.mockRejectedValue(
      new Error('groups down'),
    );
    const payment = pay(fx, cycle);

    await expect(fx.resolver.resolve(payment)).resolves.toEqual({
      outcome: 'VERIFIED',
    });

    expect(fx.LedgerEntry.store).toHaveLength(1);
    expect(fx.quietLogger.error).toHaveBeenCalledWith(
      'Could not update cycle readiness: groups down',
    );
  });

  test('members can see progress for their own group only', async () => {
    const { fx, cycle } = setup({ required: 2 });
    pay(fx, cycle, { status: 'VERIFIED' });
    const memberId = String(oid());
    fx.addMember({ userId: memberId, groupId: cycle.groupId });

    await expect(
      fx.progressService.getProgressForMember({
        cycleId: String(cycle._id),
        userId: memberId,
      }),
    ).resolves.toMatchObject({ required: 2, verified: 1, missing: 1 });

    await expect(
      fx.progressService.getProgressForMember({
        cycleId: String(cycle._id),
        userId: String(oid()),
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'NOT_A_GROUP_MEMBER' });
  });
});
