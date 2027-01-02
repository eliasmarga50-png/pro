const mongoose = require('mongoose');

const CYCLE_STATUSES = ['OPEN', 'READY_FOR_DRAW', 'DRAWN', 'CLOSED'];

const cycleSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    cycleNumber: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'cycleNumber must be a whole number',
      },
    },
    dueDate: {
      type: Date,
      required: true,
    },
    drawDate: {
      type: Date,
      required: true,
      validate: {
        validator: function drawDateNotBeforeDueDate(value) {
          return !this.dueDate || value >= this.dueDate;
        },
        message: 'drawDate cannot be earlier than dueDate',
      },
    },
    status: {
      type: String,
      enum: CYCLE_STATUSES,
      default: 'OPEN',
    },
    winnerMembershipId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      required: [
        function winnerRequiredAfterDraw() {
          return this.status === 'DRAWN';
        },
        'winnerMembershipId is required once a cycle is DRAWN',
      ],
    },
  },
  {
    collection: 'cycles',
    timestamps: true,
    versionKey: false,
  },
);

cycleSchema.index({ groupId: 1, cycleNumber: 1 }, { unique: true });
cycleSchema.index({ groupId: 1, status: 1 });

const Cycle = mongoose.models.Cycle || mongoose.model('Cycle', cycleSchema);

module.exports = {
  Cycle,
  cycleSchema,
  CYCLE_STATUSES,
};
