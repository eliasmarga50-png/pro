const mongoose = require('mongoose');
const { addAppendOnlyProtection } = require('../../shared/append-only.plugin');

const drawResultSchema = new mongoose.Schema(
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
    winnerMembershipId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    eligibleMembershipIds: {
      type: [mongoose.Schema.Types.ObjectId],
      required: true,
      immutable: true,
      validate: (ids) => ids.length > 0,
    },
    selectedAt: { type: Date, default: Date.now, immutable: true },
  },
  { collection: 'drawResults', versionKey: false },
);

drawResultSchema.index({ cycleId: 1 }, { unique: true });
drawResultSchema.index({ groupId: 1, selectedAt: -1 });
addAppendOnlyProtection(drawResultSchema);

const DrawResult =
  mongoose.models.DrawResult || mongoose.model('DrawResult', drawResultSchema);

module.exports = { DrawResult, drawResultSchema };
