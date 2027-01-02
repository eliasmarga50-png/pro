const mongoose = require('mongoose');

const WEBHOOK_PROVIDERS = ['CHAPA', 'TELEBIRR'];
const WEBHOOK_STATUSES = ['DELIVERED', 'FAILED'];

/**
 * One row per (provider, reference, eventType). Repeated deliveries of the
 * same event increase `attempts`, which is what the admin dashboard shows in
 * its webhook delivery log. Only correctly signed deliveries are stored.
 */
const webhookEventSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      enum: WEBHOOK_PROVIDERS,
      required: true,
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
    },
    reference: {
      type: String,
      required: true,
      trim: true,
    },
    httpStatus: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: WEBHOOK_STATUSES,
      required: true,
    },
    outcome: {
      type: String,
      trim: true,
    },
    // Incremented with $inc on every delivery, so it has no default here.
    attempts: {
      type: Number,
      min: 1,
    },
    receivedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'webhookEvents',
    versionKey: false,
  },
);

webhookEventSchema.index(
  { provider: 1, reference: 1, eventType: 1 },
  { unique: true },
);
webhookEventSchema.index({ provider: 1, receivedAt: -1 });
webhookEventSchema.index({ status: 1, receivedAt: -1 });

const WebhookEvent =
  mongoose.models.WebhookEvent ||
  mongoose.model('WebhookEvent', webhookEventSchema);

module.exports = {
  WebhookEvent,
  webhookEventSchema,
  WEBHOOK_PROVIDERS,
  WEBHOOK_STATUSES,
};
