const { Contribution: ContributionModel } = require('./contribution.model');
const { AppError } = require('../../shared/errors');

class ChapaWebhookService {
  constructor({
    chapa,
    Contribution = ContributionModel,
    resolver,
    webhookLog = null,
  }) {
    this.chapa = chapa;
    this.Contribution = Contribution;
    this.resolver = resolver;
    this.webhookLog = webhookLog;
  }

  /**
   * Handles POST /api/v1/webhooks/chapa.
   * Order matters: signature -> find by providerRef -> ask Chapa -> settle.
   * Anything we can safely ignore returns normally so Chapa gets a 200 and
   * stops retrying; only "try again later" cases throw.
   */
  async handle({ rawBody, headers }) {
    if (!this.chapa.verifyWebhookSignature(rawBody, headers)) {
      throw new AppError(
        401,
        'INVALID_SIGNATURE',
        'Webhook signature verification failed',
      );
    }

    let payload;
    try {
      payload = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new AppError(400, 'INVALID_PAYLOAD', 'Webhook body is not JSON');
    }

    const txRef = payload.tx_ref || payload.trx_ref;
    if (!txRef || typeof txRef !== 'string') {
      throw new AppError(400, 'INVALID_PAYLOAD', 'tx_ref is missing');
    }

    const eventType = payload.event || payload.type || 'unknown';

    try {
      const contribution = await this.Contribution.findOne({
        providerRef: txRef,
        method: 'CHAPA',
      }).lean();

      const result = contribution
        ? await this.resolver.resolve(contribution)
        : { outcome: 'UNKNOWN_REFERENCE' };

      await this.logDelivery({ eventType, txRef, httpStatus: 200, ...result });
      return result;
    } catch (err) {
      await this.logDelivery({
        eventType,
        txRef,
        httpStatus: err.statusCode || 500,
        outcome: err.code || 'ERROR',
      });
      throw err;
    }
  }

  async logDelivery({ eventType, txRef, httpStatus, outcome }) {
    if (!this.webhookLog) return;

    await this.webhookLog.record({
      provider: 'CHAPA',
      eventType,
      reference: txRef,
      httpStatus,
      outcome,
    });
  }
}

module.exports = {
  ChapaWebhookService,
};
