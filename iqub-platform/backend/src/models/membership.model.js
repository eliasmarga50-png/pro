const mongoose = require('mongoose');

const membershipSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    guarantorMembershipId: mongoose.Schema.Types.ObjectId,
    status: {
      type: String,
      enum: ['PENDING', 'ACTIVE', 'REJECTED'],
      default: 'PENDING',
      required: true,
    },
  },
  { collection: 'iqubMemberships', timestamps: true },
);

membershipSchema.index({ groupId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ groupId: 1, status: 1 });

const Membership =
  mongoose.models.IqubMembership ||
  mongoose.model('IqubMembership', membershipSchema);

module.exports = { Membership, membershipSchema };
