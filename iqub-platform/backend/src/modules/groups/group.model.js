const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 100,
    },
    contributionAmountETB: {
      type: Number,
      required: true,
      min: 0.01,
    },
    cycleFrequency: {
      type: String,
      enum: ['WEEKLY', 'BIWEEKLY', 'MONTHLY'],
      required: true,
    },
    maxMembers: {
      type: Number,
      required: true,
      min: 2,
      max: 100,
      validate: {
        validator: Number.isInteger,
        message: 'maxMembers must be a whole number',
      },
    },
  },
  {
    collection: 'groups',
    timestamps: true,
    versionKey: false,
  },
);

const Group = mongoose.models.Group || mongoose.model('Group', groupSchema);

module.exports = {
  Group,
  groupSchema,
};
