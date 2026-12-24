const mongoose = require('mongoose');
const { etbToMinor } = require('../shared/etb');

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    contributionAmountETB: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      set: (value) => {
        if (typeof value === 'string') return value;
        if (value && value._bsontype === 'Decimal128') return value.toString();
        throw new TypeError('Contribution amount must be decimal text');
      },
      validate: (value) => {
        try {
          return etbToMinor(value.toString()) > 0;
        } catch {
          return false;
        }
      },
    },
    cycleFrequency: { type: String, required: true },
    maxMembers: {
      type: Number,
      required: true,
      min: 2,
      validate: Number.isSafeInteger,
    },
    payoutRules: mongoose.Schema.Types.Mixed,
    penaltyRules: mongoose.Schema.Types.Mixed,
    inviteCode: { type: String, required: true, immutable: true },
    status: { type: String, required: true },
    drawRevision: { type: Number, default: 0, min: 0 },
  },
  { collection: 'iqubGroups', timestamps: true },
);

groupSchema.index({ inviteCode: 1 }, { unique: true });

const IqubGroup =
  mongoose.models.IqubGroup || mongoose.model('IqubGroup', groupSchema);

module.exports = { IqubGroup, groupSchema };
