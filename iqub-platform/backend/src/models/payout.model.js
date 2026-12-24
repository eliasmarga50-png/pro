const mongoose = require('mongoose');
const { etbToMinor } = require('../shared/etb');

const payoutSchema = new mongoose.Schema(
  {
    cycleId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    winnerMembershipId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    amountETB: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      immutable: true,
      set: (value) => {
        if (typeof value === 'string') return value;
        if (value && value._bsontype === 'Decimal128') return value.toString();
        throw new TypeError('Payout amount must be decimal text');
      },
      validate: (value) => {
        try {
          return etbToMinor(value.toString()) > 0;
        } catch {
          return false;
        }
      },
    },
    status: {
      type: String,
      enum: ['PENDING', 'RETRY_PENDING', 'COMPLETED'],
      default: 'PENDING',
      required: true,
    },
    disbursementRef: String,
    paidAt: Date,
  },
  { collection: 'payouts', timestamps: true },
);

payoutSchema.index({ cycleId: 1 }, { unique: true });

const Payout = mongoose.models.Payout || mongoose.model('Payout', payoutSchema);

module.exports = { Payout, payoutSchema };
