const {
  assertPayoutTransition,
} = require('../src/modules/payouts/payout-state');

test.each([
  ['PENDING', 'RETRY_PENDING'],
  ['PENDING', 'COMPLETED'],
  ['RETRY_PENDING', 'COMPLETED'],
])('allows %s to %s', (from, to) => {
  expect(() => assertPayoutTransition(from, to)).not.toThrow();
});

test.each([
  ['COMPLETED', 'RETRY_PENDING'],
  ['RETRY_PENDING', 'PENDING'],
  ['UNKNOWN', 'COMPLETED'],
  ['PENDING', 'PENDING'],
])('rejects %s to %s', (from, to) => {
  expect(() => assertPayoutTransition(from, to)).toThrow(
    'INVALID_PAYOUT_TRANSITION',
  );
});
