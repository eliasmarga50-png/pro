const { Contribution: ContributionModel } = require('./contribution.model');
const { Cycle: CycleModel } = require('../groups/cycle.model');
const { sessionOptions } = require('../../shared/transaction');
const { AppError } = require('../../shared/errors');

/**
 * The single place where a contribution becomes VERIFIED and money enters the
 * ledger. Webhooks, the reconciler and manual receipt approval all use it, so
 * the idempotency rule lives in one spot:
 *   - the status flip only succeeds for a contribution still in `allowedFrom`
 *   - the flip and the ledger entries commit together or not at all
 */
class SettlementService {
  constructor({
    Contribution = ContributionModel,
    Cycle = CycleModel,
    ledgerService,
    audit,
    runInTransaction,
  }) {
    this.Contribution = Contribution;
    this.Cycle = Cycle;
    this.ledgerService = ledgerService;
    this.audit = audit;
    this.runInTransaction = runInTransaction;
  }

  async settle({
    contributionId,
    allowedFrom = ['PENDING'],
    actorId,
    auditAction,
    auditMetadata = {},
  }) {
    return this.runInTransaction(async (session) => {
      const verified = await this.Contribution.findOneAndUpdate(
        { _id: contributionId, status: { $in: allowedFrom } },
        { $set: { status: 'VERIFIED' } },
        { new: true, ...sessionOptions(session) },
      ).lean();

      if (!verified) {
        return { settled: false, reason: 'ALREADY_PROCESSED' };
      }

      const cycle = await this.Cycle.findById(
        verified.cycleId,
        null,
        sessionOptions(session),
      ).lean();

      if (!cycle) {
        throw new AppError(
          500,
          'CYCLE_MISSING',
          'Contribution references a cycle that does not exist',
        );
      }

      const entries = [
        {
          groupId: cycle.groupId,
          cycleId: cycle._id,
          entryType: 'CONTRIBUTION',
          amountETB: verified.amountETB,
          referenceId: verified._id,
        },
      ];

      if (verified.penaltyETB > 0) {
        entries.push({
          groupId: cycle.groupId,
          cycleId: cycle._id,
          entryType: 'PENALTY',
          amountETB: verified.penaltyETB,
          referenceId: verified._id,
        });
      }

      await this.ledgerService.appendEntries(entries, { session });

      await this.audit(
        {
          actorId,
          action: auditAction,
          targetType: 'CONTRIBUTION',
          targetId: verified._id,
          metadata: { method: verified.method, ...auditMetadata },
        },
        { session },
      );

      return { settled: true, contribution: verified };
    });
  }

  /** Marks a still-PENDING contribution REJECTED (failed or abandoned payment). */
  async reject({ contributionId, actorId, auditAction, auditMetadata = {} }) {
    return this.runInTransaction(async (session) => {
      const rejected = await this.Contribution.findOneAndUpdate(
        { _id: contributionId, status: 'PENDING' },
        { $set: { status: 'REJECTED' } },
        { new: true, ...sessionOptions(session) },
      ).lean();

      if (!rejected) {
        return { rejected: false, reason: 'ALREADY_PROCESSED' };
      }

      await this.audit(
        {
          actorId,
          action: auditAction,
          targetType: 'CONTRIBUTION',
          targetId: rejected._id,
          metadata: { method: rejected.method, ...auditMetadata },
        },
        { session },
      );

      return { rejected: true, contribution: rejected };
    });
  }
}

module.exports = {
  SettlementService,
};
