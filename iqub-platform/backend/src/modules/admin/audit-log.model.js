const mongoose = require('mongoose');
const { addAppendOnlyProtection } = require('../../shared/append-only.plugin');

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },
    targetType: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
      immutable: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    collection: 'auditLogs',
    versionKey: false,
  },
);

auditLogSchema.index({ actorId: 1, timestamp: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });
addAppendOnlyProtection(auditLogSchema);

const AuditLog =
  mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);

module.exports = {
  AuditLog,
  auditLogSchema,
};
