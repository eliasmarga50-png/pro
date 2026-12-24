const mongoose = require('mongoose');
const { LedgerEntry: LedgerEntryModel } = require('./ledger-entry.model');
const { AppError } = require('../../shared/errors');
const { sessionOptions } = require('../../shared/transaction');
const { ledgerQuerySchema } = require('./ledger.validation');

const ACTIVE_MEMBERSHIP_STATUS = 'ACTIVE';

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toLedgerDto(entry) {
  return {
    id: String(entry._id),
    groupId: String(entry.groupId),
    cycleId: String(entry.cycleId),
    entryType: entry.entryType,
    amountETB: entry.amountETB,
    referenceId: String(entry.referenceId),
    correctionOf: entry.correctionOf ? String(entry.correctionOf) : null,
    recordedAt: entry.recordedAt,
  };
}

class LedgerService {
  /**
   * `groupsPort.findMembership({ userId, groupId })` is provided by the
   * groups module and returns { _id, status, groupRole } or null.
   */
  constructor({ LedgerEntry = LedgerEntryModel, groupsPort } = {}) {
    this.LedgerEntry = LedgerEntry;
    this.groupsPort = groupsPort;
  }

  async assertGroupMember({ userId, groupId }) {
    const membership = await this.groupsPort.findMembership({
      userId,
      groupId,
    });

    if (!membership || membership.status !== ACTIVE_MEMBERSHIP_STATUS) {
      throw new AppError(
        403,
        'NOT_A_GROUP_MEMBER',
        'Only active group members can view this ledger',
      );
    }

    return membership;
  }

  /** GET /api/v1/iqubs/{id}/ledger */
  async listLedger({ groupId, userId, query = {} }) {
    await this.assertGroupMember({ userId, groupId });

    const { page, limit, cycleId, entryType, from, to } =
      ledgerQuerySchema.parse(query);

    const filter = { groupId };
    if (cycleId) filter.cycleId = cycleId;
    if (entryType) filter.entryType = entryType;
    if (from || to) {
      filter.recordedAt = {};
      if (from) filter.recordedAt.$gte = from;
      if (to) filter.recordedAt.$lte = to;
    }

    const [entries, total, grouped] = await Promise.all([
      this.LedgerEntry.find(filter)
        .sort({ recordedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.LedgerEntry.countDocuments(filter),
      this.LedgerEntry.aggregate([
        {
          $match: {
            ...filter,
            groupId: new mongoose.Types.ObjectId(groupId),
            ...(cycleId && { cycleId: new mongoose.Types.ObjectId(cycleId) }),
          },
        },
        { $group: { _id: '$entryType', totalETB: { $sum: '$amountETB' } } },
      ]),
    ]);

    return {
      data: entries.map(toLedgerDto),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: this.buildSummary(grouped),
    };
  }

  buildSummary(grouped) {
    const totals = { CONTRIBUTION: 0, PENALTY: 0, PAYOUT: 0, CORRECTION: 0 };

    for (const row of grouped) {
      totals[row._id] = round2(row.totalETB);
    }

    return {
      totalsByType: totals,
      // Payouts are stored as positive amounts that leave the pot.
      netBalanceETB: round2(
        totals.CONTRIBUTION +
          totals.PENALTY +
          totals.CORRECTION -
          totals.PAYOUT,
      ),
    };
  }

  /** Appends entries inside the caller's transaction (used by settlement). */
  async appendEntries(entries, { session } = {}) {
    return this.LedgerEntry.create(entries, {
      ...sessionOptions(session),
      ordered: true,
    });
  }

  /**
   * Ledger records can never be edited. A mistake is fixed by appending a
   * CORRECTION entry that points at the original entry.
   */
  async appendCorrection({ originalEntryId, amountETB, session }) {
    const original = await this.LedgerEntry.findById(
      originalEntryId,
      null,
      sessionOptions(session),
    ).lean();

    if (!original) {
      throw new AppError(
        404,
        'LEDGER_ENTRY_NOT_FOUND',
        'Original ledger entry not found',
      );
    }

    if (original.entryType === 'CORRECTION') {
      throw new AppError(
        409,
        'CANNOT_CORRECT_A_CORRECTION',
        'Correct the original entry instead of a correction',
      );
    }

    const [correction] = await this.appendEntries(
      [
        {
          groupId: original.groupId,
          cycleId: original.cycleId,
          entryType: 'CORRECTION',
          amountETB,
          referenceId: original.referenceId,
          correctionOf: original._id,
        },
      ],
      { session },
    );

    return correction;
  }
}

module.exports = {
  LedgerService,
  ACTIVE_MEMBERSHIP_STATUS,
  toLedgerDto,
};
