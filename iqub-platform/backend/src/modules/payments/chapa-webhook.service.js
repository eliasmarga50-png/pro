const { Contribution: ContributionModel } = require('./contribution.model');
const { AppError } = require('../../shared/errors');

class ChapaWebhookService {
  constructor({ chapa, Contribution = ContributionModel, resolver }) {
    this.chapa = chapa;
    this.Contribution = Contribution;
    this.resolver = resolver;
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

    const contribution = await this.Contribution.findOne({
      providerRef: txRef,
      method: 'CHAPA',
    }).lean();

    if (!contribution) {
      return { outcome: 'UNKNOWN_REFERENCE' };
    }

    return this.resolver.resolve(contribution);
  }
}

module.exports = {
  ChapaWebhookService,
};
