const { randomUUID } = require('node:crypto');
const { etbToMinor, minorToEtb } = require('../../shared/etb');

// Amounts and membership must be resolved by the calling business service.
// Providers supply createReference(attemptId) and initiate(payment).
function createPaymentService({
  Contribution,
  providers,
  newAttemptId = randomUUID,
}) {
  async function initiate({
    cycleId,
    membershipId,
    amountETB,
    penaltyETB = '0.00',
    method,
  }) {
    const provider = providers[method];
    if (
      !provider ||
      typeof provider.createReference !== 'function' ||
      typeof provider.initiate !== 'function'
    ) {
      throw new Error('Payment provider is unavailable');
    }
    const amount = etbToMinor(amountETB);
    const penalty = etbToMinor(penaltyETB);
    const total = amount + penalty;
    if (amount <= 0 || !Number.isSafeInteger(total))
      throw new RangeError('Invalid payment amount');

    const providerRef = provider.createReference(newAttemptId());
    let contribution;
    try {
      contribution = await Contribution.create({
        cycleId,
        membershipId,
        amountETB: minorToEtb(amount),
        penaltyETB: minorToEtb(penalty),
        method,
        providerRef,
        status: 'PENDING',
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const existing = await Contribution.findOne({ cycleId, membershipId });
      if (!existing) throw error;
      if (
        existing.method !== method ||
        etbToMinor(existing.amountETB.toString()) !== amount ||
        etbToMinor(existing.penaltyETB.toString()) !== penalty
      ) {
        throw new Error('Existing contribution has different payment details');
      }
      // A previous initiation may have timed out after the provider accepted it.
      // Reconcile the existing reference before attempting another charge.
      return { contribution: existing, checkout: null, existing: true };
    }

    const checkout = await provider.initiate({
      reference: providerRef,
      amountETB: minorToEtb(total),
      currency: 'ETB',
    });
    return { contribution, checkout, existing: false };
  }

  return { initiate };
}

module.exports = { createPaymentService };
