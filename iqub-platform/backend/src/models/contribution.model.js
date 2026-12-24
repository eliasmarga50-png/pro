const mongoose = require('mongoose');
const { etbToMinor } = require('../shared/etb');

function decimalText(value) {
  if (typeof value === 'string') return value;
  if (value && value._bsontype === 'Decimal128') return value.toString();
  throw new TypeError('ETB amounts must be decimal strings');
}

function validAmount(value, allowZero) {
  try {
    const minor = etbToMinor(value.toString());
    return allowZero ? minor >= 0 : minor > 0;
  } catch {
    return false;
  }
}

const contributionSchema = new mongoose.Schema(
  {
    cycleId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    membershipId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    amountETB: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      set: decimalText,
      validate: (value) => validAmount(value, false),
    },
    penaltyETB: {
      type: mongoose.Schema.Types.Decimal128,
      default: '0.00',
      set: decimalText,
      validate: (value) => validAmount(value, true),
    },
    method: {
      type: String,
      enum: ['CHAPA', 'TELEBIRR', 'BANK_TRANSFER'],
      required: true,
    },
    providerRef: {
      type: String,
      set: (value) => (value == null ? undefined : value),
    },
    receiptUrl: String,
    status: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'FAILED', 'REJECTED'],
      default: 'PENDING',
      required: true,
    },
  },
  { collection: 'contributions', timestamps: true },
);

contributionSchema.index({ cycleId: 1, membershipId: 1 }, { unique: true });
contributionSchema.index({ providerRef: 1 }, { unique: true, sparse: true });

const Contribution =
  mongoose.models.Contribution ||
  mongoose.model('Contribution', contributionSchema);

module.exports = { Contribution, contributionSchema };
