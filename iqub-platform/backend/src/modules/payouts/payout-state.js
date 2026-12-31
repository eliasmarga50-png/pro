const TRANSITIONS = Object.freeze({
  PENDING: ['RETRY_PENDING', 'COMPLETED'],
  RETRY_PENDING: ['COMPLETED'],
  COMPLETED: [],
});

class PayoutError extends Error {
  constructor(code, status = 409) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

function assertPayoutTransition(from, to) {
  if (!Object.hasOwn(TRANSITIONS, from) || !TRANSITIONS[from].includes(to)) {
    throw new PayoutError('INVALID_PAYOUT_TRANSITION');
  }
}

module.exports = { PayoutError, assertPayoutTransition };
