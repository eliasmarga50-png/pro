const { etbToMinor, minorToEtb } = require('../../shared/etb');

// Providers return normalized status records after querying their own systems.
// This service never accepts a callback payload as payment confirmation.
function createConfirmationService({
  connection,
  Contribution,
  Cycle,
  LedgerEntry,
  providers,
}) {
  async function reconcile(contributionId) {
    const initial = await Contribution.findById(contributionId);
    if (!initial) throw new Error('Contribution not found');
    if (initial.status !== 'PENDING') return initial.status;

    const provider = providers[initial.method];
    if (!provider || !initial.providerRef) {
      throw new Error('A payment provider and reference are required');
    }

    const result = await provider.queryStatus(initial.providerRef);
    if (result.status === 'PENDING') return 'PENDING';
    if (!['PAID', 'FAILED'].includes(result.status)) {
      throw new Error('Unrecognized provider payment status');
    }
    if (result.reference !== initial.providerRef) {
      throw new Error('Provider reference does not match the contribution');
    }

    const session = await connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const current =
          await Contribution.findById(contributionId).session(session);
        if (!current) throw new Error('Contribution not found');
        if (current.status !== 'PENDING') return current.status;
        if (
          current.providerRef !== result.reference ||
          current.method !== initial.method
        ) {
          throw new Error('Contribution payment details changed');
        }

        if (result.status === 'FAILED') {
          const update = await Contribution.updateOne(
            { _id: contributionId, status: 'PENDING' },
            { $set: { status: 'FAILED' } },
            { session },
          );
          if (update.modifiedCount !== 1)
            throw new Error('Contribution changed during confirmation');
          return 'FAILED';
        }

        const amount = etbToMinor(current.amountETB.toString());
        const penalty = etbToMinor(current.penaltyETB.toString());
        const total = amount + penalty;
        if (
          !Number.isSafeInteger(total) ||
          result.currency !== 'ETB' ||
          etbToMinor(result.amountETB) !== total
        ) {
          throw new Error(
            'Provider amount or currency does not match the contribution',
          );
        }

        const cycle = await Cycle.findById(current.cycleId).session(session);
        if (!cycle) throw new Error('Contribution cycle not found');
        const entries = [
          {
            groupId: cycle.groupId,
            cycleId: current.cycleId,
            entryType: 'CONTRIBUTION',
            amountETB: minorToEtb(amount),
            referenceId: current._id,
          },
        ];
        if (penalty > 0) {
          entries.push({
            groupId: cycle.groupId,
            cycleId: current.cycleId,
            entryType: 'PENALTY',
            amountETB: minorToEtb(penalty),
            referenceId: current._id,
          });
        }
        const update = await Contribution.updateOne(
          { _id: contributionId, status: 'PENDING' },
          { $set: { status: 'VERIFIED' } },
          { session },
        );
        if (update.modifiedCount !== 1)
          throw new Error('Contribution changed during confirmation');
        await LedgerEntry.create(entries, { session });
        return 'VERIFIED';
      });
    } finally {
      await session.endSession();
    }
  }

  return { reconcile };
}

module.exports = { createConfirmationService };
