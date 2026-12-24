const mongoose = require('mongoose');
const { addAppendOnlyProtection } = require('../../shared/append-only.plugin');
const { etbToMinor } = require('../../shared/etb');

function ledgerDecimal(value) {
  if (typeof value === 'string') return value;
  if (Number.isSafeInteger(value)) return String(value);
  if (value && value._bsontype === 'Decimal128') return value.toString();
  throw new TypeError(
    'Ledger ETB must be decimal text or a whole safe integer',
  );
}

function validLedgerAmount(value) {
  try {
    const text = value.toString();
    etbToMinor(text.startsWith('-') ? text.slice(1) : text);
    return true;
  } catch {
    return false;
  }
}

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
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      set: ledgerDecimal,
      validate: {
        validator: validLedgerAmount,
        message: 'amountETB must be a supported decimal amount',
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
addAppendOnlyProtection(ledgerEntrySchema);

const LedgerEntry =
  mongoose.models.LedgerEntry ||
  mongoose.model('LedgerEntry', ledgerEntrySchema);

module.exports = {
  LedgerEntry,
  ledgerEntrySchema,
};
