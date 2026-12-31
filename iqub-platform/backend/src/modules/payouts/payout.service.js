const { PayoutError, assertPayoutTransition } = require('./payout-state');
const {
  createPendingDisbursementBoundary,
} = require('./disbursement-boundary');

function createPayoutService({
  Payout,
  disbursement = createPendingDisbursementBoundary(),
}) {
  async function recordFailure(payoutId) {
    const existing = await Payout.findById(payoutId);
    if (!existing) throw new PayoutError('PAYOUT_NOT_FOUND', 404);
    if (existing.status === 'RETRY_PENDING') return existing;
    assertPayoutTransition(existing.status, 'RETRY_PENDING');
    const payout = await Payout.findOneAndUpdate(
      { _id: payoutId, status: 'PENDING' },
      { $set: { status: 'RETRY_PENDING' } },
      { new: true },
    );
    if (payout) return payout;
    const current = await Payout.findById(payoutId);
    if (current?.status === 'RETRY_PENDING') return current;
    throw new PayoutError('INVALID_PAYOUT_TRANSITION');
  }

  async function requestRetry(payoutId) {
    const payout = await Payout.findById(payoutId);
    if (!payout) throw new PayoutError('PAYOUT_NOT_FOUND', 404);
    if (payout.status !== 'RETRY_PENDING')
      throw new PayoutError('PAYOUT_NOT_RETRYABLE');
    // The boundary only reports the pending decision. It cannot move the
    // winner or create another draw.
    const decision = await disbursement.request(payout);
    return { payout, ...decision };
  }

  return { recordFailure, requestRetry };
}

module.exports = { createPayoutService };
