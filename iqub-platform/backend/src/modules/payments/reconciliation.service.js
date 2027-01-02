const { z } = require('zod');
const { Contribution: ContributionModel } = require('./contribution.model');
const { Cycle: CycleModel } = require('../groups/cycle.model');
const { WebhookEvent: WebhookEventModel } = require('./webhook-event.model');
const { GATEWAY_METHODS } = require('./reconciler');

// The admin dashboard speaks SUCCESS / PENDING / FAILED.
const DASHBOARD_STATUS = {
  VERIFIED: 'SUCCESS',
  PENDING: 'PENDING',
  REJECTED: 'FAILED',
};

const reconciliationQuerySchema = z.object({
  provider: z
    .string()
    .optional()
    .transform((value) => (value || 'ALL').toUpperCase())
    .pipe(z.enum(['ALL', ...GATEWAY_METHODS])),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

function toTransactionDto(contribution, groupName) {
  return {
    id: String(contribution._id),
    reference: contribution.providerRef,
    provider: contribution.method,
    type: 'CONTRIBUTION',
    amountEtb: contribution.amountETB + contribution.penaltyETB,
    status: DASHBOARD_STATUS[contribution.status] || contribution.status,
    groupName,
    createdAt: new Date(contribution.createdAt).toISOString(),
  };
}

function toWebhookLogDto(event) {
  return {
    id: String(event._id),
    provider: event.provider,
    eventType: event.eventType,
    reference: event.reference,
    httpStatus: event.httpStatus,
    status: event.status,
    attempts: event.attempts,
    receivedAt: new Date(event.receivedAt).toISOString(),
  };
}

/**
 * Read model for GET /api/v1/admin/reconciliation. The response shape is the
 * one the dashboard (dashboard/src/api/payments.js) already expects.
 *
 * Optional ports:
 *   groupsPort.getGroupNames(groupIds) -> { [groupId]: name }
 *   payoutsPort.listRetryPending({ provider }) -> payout rows in dashboard shape
 */
class ReconciliationService {
  constructor({
    Contribution = ContributionModel,
    Cycle = CycleModel,
    WebhookEvent = WebhookEventModel,
    groupsPort,
    payoutsPort,
  } = {}) {
    this.Contribution = Contribution;
    this.Cycle = Cycle;
    this.WebhookEvent = WebhookEvent;
    this.groupsPort = groupsPort;
    this.payoutsPort = payoutsPort;
  }

  async getReconciliation(query = {}) {
    const { provider, limit } = reconciliationQuerySchema.parse(query);
    const methods = provider === 'ALL' ? GATEWAY_METHODS : [provider];

    const [contributions, events, pendingCount, failedWebhooks, payouts] =
      await Promise.all([
        this.Contribution.find({ method: { $in: methods } })
          .sort({ createdAt: -1 })
          .limit(limit)
          .lean(),
        this.WebhookEvent.find({ provider: { $in: methods } })
          .sort({ receivedAt: -1 })
          .limit(limit)
          .lean(),
        this.Contribution.countDocuments({
          method: { $in: methods },
          status: 'PENDING',
        }),
        this.WebhookEvent.countDocuments({
          provider: { $in: methods },
          status: 'FAILED',
        }),
        this.payoutsPort
          ? this.payoutsPort.listRetryPending({ provider })
          : Promise.resolve([]),
      ]);

    const groupNames = await this.lookupGroupNames(contributions);

    return {
      transactions: contributions.map((contribution) =>
        toTransactionDto(contribution, groupNames[contribution._id] || null),
      ),
      webhookLogs: events.map(toWebhookLogDto),
      retryPendingPayouts: payouts,
      summary: {
        pendingGatewayPayments: pendingCount,
        failedWebhooks,
        retryPendingPayouts: payouts.length,
      },
    };
  }

  /** Returns { [contributionId]: groupName } for the contributions shown. */
  async lookupGroupNames(contributions) {
    if (!this.groupsPort || !this.groupsPort.getGroupNames) {
      return {};
    }

    const cycleIds = [...new Set(contributions.map((c) => String(c.cycleId)))];
    const cycles = await this.Cycle.find({ _id: { $in: cycleIds } }).lean();
    const groupByCycle = new Map(
      cycles.map((cycle) => [String(cycle._id), String(cycle.groupId)]),
    );

    const names = await this.groupsPort.getGroupNames([
      ...new Set(groupByCycle.values()),
    ]);

    const result = {};
    for (const contribution of contributions) {
      const groupId = groupByCycle.get(String(contribution.cycleId));
      result[contribution._id] = (groupId && names[groupId]) || null;
    }
    return result;
  }
}

module.exports = {
  ReconciliationService,
  reconciliationQuerySchema,
  DASHBOARD_STATUS,
};
