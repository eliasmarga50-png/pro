const { minorToEtb } = require('../../shared/etb');
const { DrawError, getEligibleMembershipIds } = require('./draw-eligibility');
const { selectWinner } = require('./select-winner');

function createDrawService({
  connection,
  lock,
  Cycle,
  IqubGroup,
  Membership,
  Contribution,
  DrawResult,
  AuditLog,
  Payout,
  calculatePayoutMinor,
  chooseWinner = selectWinner,
}) {
  if (typeof calculatePayoutMinor !== 'function') {
    throw new TypeError('An explicit payout calculation policy is required');
  }

  async function draw({ cycleId, actorId }) {
    return lock.run(cycleId, async () => {
      const session = await connection.startSession();
      try {
        return await session.withTransaction(async () => {
          const cycle = await Cycle.findById(cycleId).session(session);
          if (!cycle) throw new DrawError('CYCLE_NOT_FOUND', 404);
          const group = await IqubGroup.findById(cycle.groupId).session(
            session,
          );
          if (!group) throw new DrawError('GROUP_NOT_FOUND', 404);
          // Serialize draws across cycles in the same group. A conflicting
          // transaction retries with the latest winner history.
          const groupWrite = await IqubGroup.updateOne(
            { _id: cycle.groupId },
            { $inc: { drawRevision: 1 } },
            { session },
          );
          if (groupWrite.modifiedCount !== 1)
            throw new DrawError('GROUP_NOT_FOUND', 404);
          const memberships = await Membership.find({
            groupId: cycle.groupId,
            status: 'ACTIVE',
          }).session(session);
          const contributions = await Contribution.find({ cycleId }).session(
            session,
          );
          const previous = await Cycle.find({
            groupId: cycle.groupId,
            _id: { $ne: cycleId },
            winnerMembershipId: { $ne: null },
          }).session(session);
          const eligibleMembershipIds = getEligibleMembershipIds({
            cycle,
            group,
            memberships,
            contributions,
            previousWinnerIds: previous.map((item) => item.winnerMembershipId),
          });
          const winnerMembershipId = chooseWinner(eligibleMembershipIds);
          if (
            !eligibleMembershipIds.some(
              (id) => String(id) === String(winnerMembershipId),
            )
          ) {
            throw new Error('Selected winner is not eligible');
          }
          const payoutMinor = await calculatePayoutMinor({
            group,
            cycle,
            contributions,
            memberships,
          });
          if (!Number.isSafeInteger(payoutMinor) || payoutMinor <= 0) {
            throw new RangeError(
              'Payout must be a positive safe integer in santim',
            );
          }
          const updated = await Cycle.updateOne(
            {
              _id: cycleId,
              status: { $in: ['OPEN', 'READY_FOR_DRAW'] },
              winnerMembershipId: null,
            },
            { $set: { status: 'DRAWN', winnerMembershipId } },
            { session },
          );
          if (updated.modifiedCount !== 1)
            throw new DrawError('DRAW_ALREADY_RECORDED');
          const [result] = await DrawResult.create(
            [
              {
                groupId: cycle.groupId,
                cycleId,
                winnerMembershipId,
                eligibleMembershipIds,
              },
            ],
            { session },
          );
          await AuditLog.create(
            [
              {
                actorId,
                action: 'CYCLE_DRAWN',
                targetType: 'CYCLE',
                targetId: cycleId,
                metadata: { winnerMembershipId: String(winnerMembershipId) },
              },
            ],
            { session },
          );
          await Payout.create(
            [
              {
                cycleId,
                winnerMembershipId,
                amountETB: minorToEtb(payoutMinor),
                status: 'PENDING',
              },
            ],
            { session },
          );
          return result;
        });
      } finally {
        await session.endSession();
      }
    });
  }
  return { draw };
}

module.exports = { createDrawService };
