const mongoose = require('mongoose');

const PLATFORM_ROLES = ['USER', 'SUPER_ADMIN'];
const KYC_STATUSES = ['NONE', 'PENDING', 'VERIFIED', 'REJECTED'];

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      trim: true,
      default: '',
    },
    phoneNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    platformRole: {
      type: String,
      enum: PLATFORM_ROLES,
      default: 'USER',
    },
    kycStatus: {
      type: String,
      enum: KYC_STATUSES,
      default: 'NONE',
    },
    kycRejectionReason: {
      type: String,
      default: null,
    },
    mfaEnabled: {
      type: Boolean,
      default: false,
    },
    mfaSecretEncrypted: {
      type: String,
      default: null,
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: 'users',
    timestamps: true,
  },
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

module.exports = {
  User,
  userSchema,
  PLATFORM_ROLES,
  KYC_STATUSES,
};
