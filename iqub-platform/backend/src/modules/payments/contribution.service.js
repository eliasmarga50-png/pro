const crypto = require('node:crypto');
const { Contribution: ContributionModel } = require('./contribution.model');
const { Cycle: CycleModel } = require('../groups/cycle.model');
const { AppError } = require('../../shared/errors');
const { ACTIVE_MEMBERSHIP_STATUS } = require('../ledger/ledger.service');
const {
  createContributionSchema,
  verifyReceiptSchema,
} = require('./payments.validation');

const VERIFIER_ROLES = ['GROUP_LEADER', 'GROUP_TREASURER'];

function generateTxRef() {
  // 35 characters, inside Chapa's 50 character limit.
  return `IQ-${crypto.randomUUID().replace(/-/g, '')}`;
}

function toContributionDto(contribution) {
  return {
    id: String(contribution._id),
    cycleId: String(contribution.cycleId),
    membershipId: String(contribution.membershipId),
    amountETB: contribution.amountETB,
    penaltyETB: contribution.penaltyETB,
    method: contribution.method,
    status: contribution.status,
    providerRef: contribution.providerRef || null,
    receiptUrl: contribution.receiptUrl || null,
  };
}

class ContributionService {
  /**
   * groupsPort (implemented by the groups module):
   *   findMembership({ userId, groupId }) -> { _id, status, groupRole } | null
   *   getContributionAmountETB(groupId)   -> number
   *   calculatePenaltyETB({ groupId, cycle, now }) -> number (optional)
   *   getCustomer(userId) -> { firstName, lastName, email, phoneNumber } (optional)
   * gateways: { CHAPA: adapter, TELEBIRR: adapter } each with
   *   initializeTransaction() and verifyTransaction().
   */
  constructor({
    Contribution = ContributionModel,
    Cycle = CycleModel,
    groupsPort,
    gateways = {},
    settlement,
    audit,
    runInTransaction,
    returnUrlBase,
    now = () => new Date(),
    txRefFactory = generateTxRef,
  }) {
    this.Contribution = Contribution;
    this.Cycle = Cycle;
    this.groupsPort = groupsPort;
    this.gateways = gateways;
    this.settlement = settlement;
    this.audit = audit;
    this.runInTransaction = runInTransaction;
    this.returnUrlBase = returnUrlBase;
    this.now = now;
    this.txRefFactory = txRefFactory;
  }

  /** POST /api/v1/cycles/{id}/contributions */
  async createContribution({ cycleId, userId, body }) {
    const input = createContributionSchema.parse(body);

    const cycle = await this.Cycle.findById(cycleId).lean();
    if (!cycle) {
      throw new AppError(404, 'CYCLE_NOT_FOUND', 'Cycle not found');
    }
    if (cycle.status !== 'OPEN') {
      throw new AppError(
        409,
        'CYCLE_NOT_OPEN',
        'This cycle is no longer accepting contributions',
      );
    }

    const membership = await this.groupsPort.findMembership({
      userId,
      groupId: cycle.groupId,
    });
    if (!membership || membership.status !== ACTIVE_MEMBERSHIP_STATUS) {
      throw new AppError(
        403,
        'NOT_A_GROUP_MEMBER',
        'Only active group members can contribute',
      );
    }

    const gateway = this.gateways[input.method];
    if (input.method !== 'BANK_TRANSFER' && !gateway) {
      throw new AppError(
        501,
        'PAYMENT_METHOD_UNAVAILABLE',
        `${input.method} payments are not available yet`,
      );
    }

    // The amount comes from the group's rules, never from the request body.
    const amountETB = await this.groupsPort.getContributionAmountETB(
      cycle.groupId,
    );
    const penaltyETB = this.groupsPort.calculatePenaltyETB
      ? (await this.groupsPort.calculatePenaltyETB({
          groupId: cycle.groupId,
          cycle,
          now: this.now(),
        })) || 0
      : 0;

    const fields = {
      cycleId: cycle._id,
      membershipId: membership._id,
      amountETB,
      penaltyETB,
      method: input.method,
      status: 'PENDING',
      providerRef:
        input.method === 'BANK_TRANSFER' ? undefined : this.txRefFactory(),
      receiptUrl:
        input.method === 'BANK_TRANSFER' ? input.receiptUrl : undefined,
    };

    const contribution = await this.saveAttempt(fields);

    if (input.method === 'BANK_TRANSFER') {
      return { contribution: toContributionDto(contribution) };
    }

    return this.startGatewayPayment({ contribution, gateway, userId });
  }

  /** Inserts a new attempt, or reuses the member's previously REJECTED one. */
  async saveAttempt(fields) {
    const existing = await this.Contribution.findOne({
      cycleId: fields.cycleId,
      membershipId: fields.membershipId,
    }).lean();

    if (existing && existing.status === 'VERIFIED') {
      throw new AppError(
        409,
        'ALREADY_CONTRIBUTED',
        'You have already paid for this cycle',
      );
    }
    if (existing && existing.status === 'PENDING') {
      throw new AppError(
        409,
        'PAYMENT_IN_PROGRESS',
        'A payment for this cycle is already waiting for confirmation',
      );
    }

    try {
      if (existing) {
        return await this.Contribution.findOneAndUpdate(
          { _id: existing._id, status: 'REJECTED' },
          {
            $set: {
              amountETB: fields.amountETB,
              penaltyETB: fields.penaltyETB,
              method: fields.method,
              status: 'PENDING',
              providerRef: fields.providerRef,
              receiptUrl: fields.receiptUrl,
            },
          },
          { returnDocument: 'after', runValidators: true },
        ).lean();
      }

      const created = await this.Contribution.create(fields);
      return created.toObject ? created.toObject() : created;
    } catch (err) {
      if (err && err.code === 11000) {
        throw new AppError(
          409,
          'PAYMENT_IN_PROGRESS',
          'A payment for this cycle already exists',
        );
      }
      throw err;
    }
  }

  async startGatewayPayment({ contribution, gateway, userId }) {
    const customer = this.groupsPort.getCustomer
      ? await this.groupsPort.getCustomer(userId)
      : {};

    try {
      const { checkoutUrl } = await gateway.initializeTransaction({
        amountETB: contribution.amountETB + contribution.penaltyETB,
        txRef: contribution.providerRef,
        returnUrl: `${this.returnUrlBase}/payments/complete?tx_ref=${encodeURIComponent(contribution.providerRef)}`,
        customer: customer || {},
      });

      return { contribution: toContributionDto(contribution), checkoutUrl };
    } catch {
      await this.settlement.reject({
        contributionId: contribution._id,
        auditAction: 'PAYMENT_INIT_FAILED',
      });
      throw new AppError(
        502,
        'PAYMENT_GATEWAY_ERROR',
        'The payment provider could not start the payment. Please try again.',
      );
    }
  }

  /** PATCH /api/v1/contributions/{id}/verify (manual bank receipts) */
  async verifyManualReceipt({ contributionId, actorId, body }) {
    const input = verifyReceiptSchema.parse(body);

    const contribution =
      await this.Contribution.findById(contributionId).lean();
    if (!contribution) {
      throw new AppError(
        404,
        'CONTRIBUTION_NOT_FOUND',
        'Contribution not found',
      );
    }
    if (contribution.method !== 'BANK_TRANSFER') {
      throw new AppError(
        400,
        'NOT_A_MANUAL_RECEIPT',
        'Only bank transfer receipts are verified manually',
      );
    }
    if (contribution.status !== 'PENDING') {
      throw new AppError(
        409,
        'CONTRIBUTION_NOT_PENDING',
        'This receipt has already been reviewed',
      );
    }

    const cycle = await this.Cycle.findById(contribution.cycleId).lean();
    if (!cycle) {
      throw new AppError(404, 'CYCLE_NOT_FOUND', 'Cycle not found');
    }

    const reviewer = await this.groupsPort.findMembership({
      userId: actorId,
      groupId: cycle.groupId,
    });
    if (
      !reviewer ||
      reviewer.status !== ACTIVE_MEMBERSHIP_STATUS ||
      !VERIFIER_ROLES.includes(reviewer.groupRole)
    ) {
      throw new AppError(
        403,
        'INSUFFICIENT_GROUP_ROLE',
        'Only the group leader or treasurer can review receipts',
      );
    }
    if (String(reviewer._id) === String(contribution.membershipId)) {
      throw new AppError(
        403,
        'SELF_VERIFICATION_FORBIDDEN',
        'You cannot review your own receipt',
      );
    }

    if (input.decision === 'APPROVE') {
      const result = await this.settlement.settle({
        contributionId: contribution._id,
        actorId,
        auditAction: 'RECEIPT_VERIFIED',
        auditMetadata: { source: 'MANUAL' },
      });

      if (!result.settled) {
        throw new AppError(
          409,
          'CONTRIBUTION_NOT_PENDING',
          'This receipt has already been reviewed',
        );
      }
      return { contribution: toContributionDto(result.contribution) };
    }

    const result = await this.settlement.reject({
      contributionId: contribution._id,
      actorId,
      auditAction: 'RECEIPT_REJECTED',
      auditMetadata: { reason: input.reason },
    });

    if (!result.rejected) {
      throw new AppError(
        409,
        'CONTRIBUTION_NOT_PENDING',
        'This receipt has already been reviewed',
      );
    }
    return { contribution: toContributionDto(result.contribution) };
  }
}

module.exports = {
  ContributionService,
  toContributionDto,
  VERIFIER_ROLES,
};
