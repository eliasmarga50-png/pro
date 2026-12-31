const mongoose = require('mongoose');

const kycSubmissionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    documentType: {
      type: String,
      enum: ['NATIONAL_ID', 'FAYDA_ID', 'PASSPORT', 'DRIVING_LICENSE'],
      default: 'FAYDA_ID',
    },
    documentNumberMasked: {
      type: String,
      required: true,
      trim: true,
    },
    documentObjectKey: {
      type: String,
      required: true,
      select: false,
    },
    mimeType: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    rejectionReason: {
      type: String,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'kycSubmissions',
    timestamps: true,
  },
);

const KycSubmission =
  mongoose.models.KycSubmission || mongoose.model('KycSubmission', kycSubmissionSchema);

module.exports = {
  KycSubmission,
  kycSubmissionSchema,
};
