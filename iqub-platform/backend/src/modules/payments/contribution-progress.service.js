const { Contribution: ContributionModel } = require('./contribution.model');
const { Cycle: CycleModel } = require('../groups/cycle.model');
const { AppError } = require('../../shared/errors');
const { ACTIVE_MEMBERSHIP_STATUS } = require('../ledger/ledger.service');

/**
 * Answers "has everyone paid this cycle?" (FR-12).
 *
 * groupsPort.countActiveMembers(groupId) must return how many members owe a
 * contribution each cycle (every active member, including past winners).
 */
class ContributionProgressService {
  constructor({
    Contribution = ContributionModel,
    Cycle = CycleModel,
    groupsPort,
    audit,
  }) {
    this.Contribution = Contribution;
    this.Cycle = Cycle;
    this.groupsPort = groupsPort;
    this.audit = audit;
  }

  canCountMembers() {
    return Boolean(
      this.groupsPort &&
      typeof this.groupsPort.countActiveMembers === 'function',
    );
  }

  async loadCycle(cycleId) {
    const cycle = await this.Cycle.findById(cycleId).lean();
    if (!cycle) {
      throw new AppError(404, 'CYCLE_NOT_FOUND', 'Cycle not found');
    }
    return cycle;
  }

  async getProgress({ cycleId, cycle }) {
    const current = cycle || (await this.loadCycle(cycleId));

    if (!this.canCountMembers()) {
      throw new AppError(
        501,
        'GROUPS_PORT_INCOMPLETE',
        'groupsPort.countActiveMembers is not available yet',
      );
    }

    const [required, verified, pending] = await Promise.all([
      this.groupsPort.countActiveMembers(current.groupId),
      this.Contribution.countDocuments({
        cycleId: current._id,
        status: 'VERIFIED',
      }),
      this.Contribution.countDocuments({
        cycleId: current._id,
        status: 'PENDING',
      }),
    ]);

    return {
      cycleId: String(current._id),
      cycleStatus: current.status,
      required,
      verified,
      pending,
      missing: Math.max(0, required - verified),
      complete: required > 0 && verified >= required,
    };
  }

  /**
   * For the draw endpoint: call this before drawing. Throws
   * 409 INCOMPLETE_CONTRIBUTIONS unless 100% of contributions are verified.
   * It counts live data, so it is correct even if the cycle status is stale.
   */
  async assertAllContributionsVerified({ cycleId }) {
    const progress = await this.getProgress({ cycleId });

    if (!progress.complete) {
      throw new AppError(
        409,
        'INCOMPLETE_CONTRIBUTIONS',
        `${progress.missing} contribution(s) are still unverified for this cycle`,
        [progress],
      );
    }

    return progress;
  }

  /**
   * Moves an OPEN cycle to READY_FOR_DRAW once everyone has paid. Runs after a
   * settlement commits, so whichever payment lands last always sees the full
   * count. The conditional update makes it safe to call repeatedly.
   */
  async markReadyIfComplete({ cycleId }) {
    if (!this.canCountMembers()) {
      return { updated: false, reason: 'NO_MEMBER_COUNT' };
    }

    const cycle = await this.Cycle.findById(cycleId).lean();
    if (!cycle || cycle.status !== 'OPEN') {
      return { updated: false, reason: 'NOT_OPEN' };
    }

    const progress = await this.getProgress({ cycleId, cycle });
    if (!progress.complete) {
      return { updated: false, reason: 'INCOMPLETE', progress };
    }

    const updated = await this.Cycle.findOneAndUpdate(
      { _id: cycle._id, status: 'OPEN' },
      { $set: { status: 'READY_FOR_DRAW' } },
      { returnDocument: 'after' },
    ).lean();

    if (updated) {
      await this.audit({
        action: 'CYCLE_READY_FOR_DRAW',
        targetType: 'CYCLE',
        targetId: cycle._id,
        metadata: { required: progress.required, verified: progress.verified },
      });
    }

    return { updated: Boolean(updated), progress };
  }

  /** GET /api/v1/cycles/{id}/contributions/progress (counts only, no names). */
  async getProgressForMember({ cycleId, userId }) {
    const cycle = await this.loadCycle(cycleId);
    const membership = await this.groupsPort.findMembership({
      userId,
      groupId: cycle.groupId,
    });

    if (!membership || membership.status !== ACTIVE_MEMBERSHIP_STATUS) {
      throw new AppError(
        403,
        'NOT_A_GROUP_MEMBER',
        'Only active group members can see contribution progress',
      );
    }

    return this.getProgress({ cycleId, cycle });
  }
}

module.exports = {
  ContributionProgressService,
};
