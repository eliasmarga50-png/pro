const { etbToMinor, minorToEtb } = require('../../shared/etb');

class ContributionPaymentError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

// Resolve financial terms from stored records. The calling HTTP layer must
// separately establish the caller's authority to act for the membership.
function createContributionPaymentService({
  Cycle,
  IqubGroup,
  Membership,
  paymentService,
  calculatePenalty,
}) {
  async function initiate({ cycleId, membershipId, method, now = new Date() }) {
    const [cycle, membership] = await Promise.all([
      Cycle.findById(cycleId),
      Membership.findById(membershipId),
    ]);
    if (!cycle || !membership)
      throw new ContributionPaymentError('RECORD_NOT_FOUND', 404);
    if (
      cycle.status !== 'OPEN' ||
      membership.status !== 'ACTIVE' ||
      String(membership.groupId) !== String(cycle.groupId)
    ) {
      throw new ContributionPaymentError('CONTRIBUTION_NOT_ELIGIBLE', 409);
    }
    const group = await IqubGroup.findById(cycle.groupId);
    if (!group || group.status !== 'ACTIVE') {
      throw new ContributionPaymentError('GROUP_NOT_ACTIVE', 409);
    }
    const amount = etbToMinor(group.contributionAmountETB.toString());
    const penalty = etbToMinor(
      await calculatePenalty({ group, cycle, membership, now }),
    );
    return paymentService.initiate({
      cycleId,
      membershipId,
      method,
      amountETB: minorToEtb(amount),
      penaltyETB: minorToEtb(penalty),
    });
  }
  return { initiate };
}

module.exports = { ContributionPaymentError, createContributionPaymentService };
