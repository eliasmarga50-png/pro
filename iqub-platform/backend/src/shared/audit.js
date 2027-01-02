const mongoose = require('mongoose');
const { AuditLog } = require('../modules/admin/audit-log.model');
const { sessionOptions } = require('./transaction');

// Actor used for automated events (webhooks, reconciliation job).
const SYSTEM_ACTOR_ID = new mongoose.Types.ObjectId('000000000000000000000000');

function createAuditRecorder(AuditLogModel = AuditLog) {
  return async function recordAudit(
    { actorId = SYSTEM_ACTOR_ID, action, targetType, targetId, metadata = {} },
    { session } = {},
  ) {
    const [entry] = await AuditLogModel.create(
      [{ actorId, action, targetType, targetId, metadata }],
      sessionOptions(session),
    );
    return entry;
  };
}

module.exports = {
  SYSTEM_ACTOR_ID,
  createAuditRecorder,
};
