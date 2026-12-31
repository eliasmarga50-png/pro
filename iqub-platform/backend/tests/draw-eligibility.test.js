const {
  getEligibleMembershipIds,
} = require('../src/modules/draws/draw-eligibility');

function input(overrides = {}) {
  return {
    cycle: { status: 'OPEN' },
    group: { contributionAmountETB: '100.25' },
    memberships: [
      { _id: 'a', status: 'ACTIVE' },
      { _id: 'b', status: 'ACTIVE' },
    ],
    contributions: [
      { membershipId: 'a', status: 'VERIFIED', amountETB: '100.25' },
      { membershipId: 'b', status: 'VERIFIED', amountETB: '100.25' },
    ],
    previousWinnerIds: [],
    ...overrides,
  };
}

test('returns only active members who have not won', () => {
  expect(getEligibleMembershipIds(input({ previousWinnerIds: ['a'] }))).toEqual(
    ['b'],
  );
});

test.each(
  [
    [],
    [{ membershipId: 'a', status: 'PENDING', amountETB: '100.25' }],
    [
      { membershipId: 'a', status: 'VERIFIED', amountETB: '100.25' },
      { membershipId: 'b', status: 'VERIFIED', amountETB: '100.24' },
    ],
  ].map((contributions) => ({ contributions })),
)('rejects incomplete or underpaid cycles', ({ contributions }) => {
  expect(() => getEligibleMembershipIds(input({ contributions }))).toThrow(
    'INCOMPLETE_CONTRIBUTIONS',
  );
});

test('rejects an already drawn cycle and exhausted candidates', () => {
  expect(() =>
    getEligibleMembershipIds(input({ cycle: { status: 'DRAWN' } })),
  ).toThrow('DRAW_ALREADY_RECORDED');
  expect(() =>
    getEligibleMembershipIds(input({ previousWinnerIds: ['a', 'b'] })),
  ).toThrow('NO_ELIGIBLE_MEMBERS');
});
