const { etbToMinor } = require('../../shared/etb');

class DrawError extends Error {
  constructor(code, status = 409) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

function getEligibleMembershipIds({
  cycle,
  group,
  memberships,
  contributions,
  previousWinnerIds,
}) {
  if (
    !['OPEN', 'READY_FOR_DRAW'].includes(cycle.status) ||
    cycle.winnerMembershipId
  ) {
    throw new DrawError('DRAW_ALREADY_RECORDED');
  }
  const active = memberships.filter((member) => member.status === 'ACTIVE');
  if (active.length === 0) throw new DrawError('INCOMPLETE_CONTRIBUTIONS');
  const expected = etbToMinor(group.contributionAmountETB.toString());
  const byMember = new Map(
    contributions.map((item) => [String(item.membershipId), item]),
  );
  for (const member of active) {
    const contribution = byMember.get(String(member._id));
    if (
      !contribution ||
      contribution.status !== 'VERIFIED' ||
      etbToMinor(contribution.amountETB.toString()) !== expected
    ) {
      throw new DrawError('INCOMPLETE_CONTRIBUTIONS');
    }
  }
  const winners = new Set(previousWinnerIds.map(String));
  const eligible = active
    .filter((member) => !winners.has(String(member._id)))
    .map((member) => member._id);
  if (eligible.length === 0) throw new DrawError('NO_ELIGIBLE_MEMBERS');
  return eligible;
}

module.exports = { DrawError, getEligibleMembershipIds };
