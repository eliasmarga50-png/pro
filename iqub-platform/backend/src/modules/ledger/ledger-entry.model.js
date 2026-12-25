const mongoose = require('mongoose');
const { addAppendOnlyProtection } = require('../../shared/append-only.plugin');

const ledgerEntrySchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    cycleId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    entryType: {
      type: String,
      enum: ['CONTRIBUTION', 'PENALTY', 'PAYOUT', 'CORRECTION'],
      required: true,
      immutable: true,
    },
    amountETB: {
      type: Number,
      required: true,
      validate: {
        validator: Number.isFinite,
        message: 'amountETB must be a finite number',
      },
      immutable: true,
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    correctionOf: {
      type: mongoose.Schema.Types.ObjectId,
      immutable: true,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    collection: 'ledgerEntries',
    versionKey: false,
  },
);

ledgerEntrySchema.index({ groupId: 1, recordedAt: -1 });
ledgerEntrySchema.index({ cycleId: 1, recordedAt: -1 });
ledgerEntrySchema.index({ referenceId: 1 });
// Safety net: a contribution, penalty or payout can only be recorded once,
// even if two requests race. CORRECTION entries may repeat for one reference.
ledgerEntrySchema.index(
  { referenceId: 1, entryType: 1 },
  {
    unique: true,
    partialFilterExpression: {
      entryType: { $in: ['CONTRIBUTION', 'PENALTY', 'PAYOUT'] },
    },
  },
);
addAppendOnlyProtection(ledgerEntrySchema);

const LedgerEntry =
  mongoose.models.LedgerEntry ||
  mongoose.model('LedgerEntry', ledgerEntrySchema);

module.exports = {
  LedgerEntry,
  ledgerEntrySchema,
};
