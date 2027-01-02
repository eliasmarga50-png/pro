const mongoose = require('mongoose');

const CONTRIBUTION_METHODS = ['CHAPA', 'TELEBIRR', 'BANK_TRANSFER'];
const CONTRIBUTION_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED'];

const contributionSchema = new mongoose.Schema(
  {
    cycleId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    membershipId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    amountETB: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isFinite,
        message: 'amountETB must be a finite number',
      },
    },
    penaltyETB: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isFinite,
        message: 'penaltyETB must be a finite number',
      },
    },
    method: {
      type: String,
      enum: CONTRIBUTION_METHODS,
      required: true,
    },
    // Idempotency key: Chapa tx_ref or Telebirr OutTradeNo.
    providerRef: {
      type: String,
      trim: true,
      required: [
        function providerRefRequiredForGateways() {
          return this.method === 'CHAPA' || this.method === 'TELEBIRR';
        },
        'providerRef is required for Chapa and Telebirr payments',
      ],
    },
    receiptUrl: {
      type: String,
      trim: true,
      required: [
        function receiptRequiredForBankTransfer() {
          return this.method === 'BANK_TRANSFER';
        },
        'receiptUrl is required for bank transfer payments',
      ],
    },
    status: {
      type: String,
      enum: CONTRIBUTION_STATUSES,
      default: 'PENDING',
    },
  },
  {
    collection: 'contributions',
    timestamps: true,
    versionKey: false,
  },
);

// One contribution per member per cycle.
contributionSchema.index({ cycleId: 1, membershipId: 1 }, { unique: true });
// Sparse unique key so duplicate webhooks are ignored; bank transfers have none.
contributionSchema.index({ providerRef: 1 }, { unique: true, sparse: true });
contributionSchema.index({ cycleId: 1, status: 1 });

const Contribution =
  mongoose.models.Contribution ||
  mongoose.model('Contribution', contributionSchema);

module.exports = {
  Contribution,
  contributionSchema,
  CONTRIBUTION_METHODS,
  CONTRIBUTION_STATUSES,
};
