const { AppError } = require('../../shared/errors');

const AMOUNT_TOLERANCE_ETB = 0.01;

/**
 * Decides what a gateway contribution is worth by asking the provider.
 * Used by the webhook handler and by the 5-minute reconciler, so a payment is
 * judged the same way no matter how we found out about it.
 */
class PaymentResolver {
  constructor({
    gateways,
    settlement,
    audit,
    now = () => new Date(),
    abandonAfterMs = 60 * 60 * 1000,
  }) {
    this.gateways = gateways;
    this.settlement = settlement;
    this.audit = audit;
    this.now = now;
    this.abandonAfterMs = abandonAfterMs;
  }

  async resolve(contribution) {
    if (contribution.status === 'VERIFIED') {
      return { outcome: 'ALREADY_VERIFIED' };
    }

    const gateway = this.gateways[contribution.method];
    if (!gateway || !contribution.providerRef) {
      throw new AppError(
        501,
        'PAYMENT_METHOD_UNAVAILABLE',
        `No gateway configured for ${contribution.method}`,
      );
    }

    let result;
    try {
      result = await gateway.verifyTransaction(contribution.providerRef);
    } catch {
      // 503 makes the provider retry its webhook later.
      throw new AppError(
        503,
        'GATEWAY_UNAVAILABLE',
        'Could not verify the payment with the provider',
      );
    }

    switch (result.status) {
      case 'SUCCESS':
        return this.handleSuccess(contribution, result);
      case 'PENDING':
        return { outcome: 'STILL_PENDING' };
      case 'NOT_FOUND':
        return this.handleNotFound(contribution);
      default:
        return this.handleFailed(contribution, result);
    }
  }

  async handleSuccess(contribution, result) {
    const expected =
      Math.round((contribution.amountETB + contribution.penaltyETB) * 100) /
      100;
    const amountMatches =
      result.amountETB !== null &&
      Math.abs(result.amountETB - expected) <= AMOUNT_TOLERANCE_ETB;

    if (result.currency !== 'ETB' || !amountMatches) {
      // Money arrived but it is not the amount we asked for: never credit
      // automatically, leave it for an admin to look at.
      await this.audit({
        action: 'PAYMENT_AMOUNT_MISMATCH',
        targetType: 'CONTRIBUTION',
        targetId: contribution._id,
        metadata: {
          method: contribution.method,
          expectedETB: expected,
          receivedETB: result.amountETB,
          currency: result.currency,
        },
      });
      return { outcome: 'AMOUNT_MISMATCH' };
    }

    const settled = await this.settlement.settle({
      contributionId: contribution._id,
      // A late success may arrive after we gave up on the payment.
      allowedFrom: ['PENDING', 'REJECTED'],
      auditAction: 'PAYMENT_VERIFIED',
      auditMetadata: { source: 'GATEWAY' },
    });

    return { outcome: settled.settled ? 'VERIFIED' : 'ALREADY_VERIFIED' };
  }

  async handleNotFound(contribution) {
    const age =
      this.now().getTime() - new Date(contribution.createdAt).getTime();

    if (age < this.abandonAfterMs) {
      return { outcome: 'STILL_PENDING' };
    }

    await this.settlement.reject({
      contributionId: contribution._id,
      auditAction: 'PAYMENT_ABANDONED',
    });
    return { outcome: 'ABANDONED' };
  }

  async handleFailed(contribution, result) {
    await this.settlement.reject({
      contributionId: contribution._id,
      auditAction: 'PAYMENT_FAILED',
      auditMetadata: { providerStatus: result.status },
    });
    return { outcome: 'FAILED' };
  }
}

module.exports = {
  PaymentResolver,
};
