// Internal amounts use integer santim (100 santim = 1 ETB).
// Provider wire formatting is deliberately left to the approved adapter.
function validatePaymentAmount({ amountMinor, currency } = {}) {
  if (currency !== 'ETB') {
    throw new RangeError('Currency must be ETB');
  }
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new RangeError('Amount must be a positive safe integer in santim');
  }
  return { amountMinor, currency };
}

module.exports = { validatePaymentAmount };
