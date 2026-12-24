const mongoose = require('mongoose');

const cycleSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    cycleNumber: {
      type: Number,
      required: true,
      min: 1,
      immutable: true,
      validate: Number.isSafeInteger,
    },
    dueDate: { type: Date, required: true },
    drawDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['OPEN', 'READY_FOR_DRAW', 'DRAWN', 'CLOSED'],
      default: 'OPEN',
      required: true,
    },
    winnerMembershipId: mongoose.Schema.Types.ObjectId,
  },
  { collection: 'cycles', timestamps: true },
);

cycleSchema.index({ groupId: 1, cycleNumber: 1 }, { unique: true });

const Cycle = mongoose.models.Cycle || mongoose.model('Cycle', cycleSchema);

module.exports = { Cycle, cycleSchema };
