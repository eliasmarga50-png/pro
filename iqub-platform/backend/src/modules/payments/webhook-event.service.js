const { WebhookEvent: WebhookEventModel } = require('./webhook-event.model');

class WebhookEventLog {
  constructor({
    WebhookEvent = WebhookEventModel,
    now = () => new Date(),
    logger = console,
  } = {}) {
    this.WebhookEvent = WebhookEvent;
    this.now = now;
    this.logger = logger;
  }

  /** Never throws: a logging problem must not make a webhook fail. */
  async record({ provider, eventType, reference, httpStatus, outcome }) {
    const filter = {
      provider,
      reference,
      eventType: eventType || 'unknown',
    };
    const update = {
      $set: {
        httpStatus,
        outcome,
        status: httpStatus < 400 ? 'DELIVERED' : 'FAILED',
        receivedAt: this.now(),
      },
      $inc: { attempts: 1 },
    };
    const options = { upsert: true, returnDocument: 'after' };

    try {
      try {
        await this.WebhookEvent.findOneAndUpdate(filter, update, options);
      } catch (err) {
        // Two first deliveries can race on the unique key; the second one
        // simply becomes an update of the row the first one created.
        if (err && err.code === 11000) {
          await this.WebhookEvent.findOneAndUpdate(filter, update, options);
        } else {
          throw err;
        }
      }
    } catch (err) {
      this.logger.error(`Could not record webhook event: ${err.message}`);
    }
  }
}

module.exports = {
  WebhookEventLog,
};
