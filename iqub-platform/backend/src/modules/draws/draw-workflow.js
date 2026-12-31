const mongoose = require('mongoose');
const { Cycle } = require('../../models/cycle.model');
const { IqubGroup } = require('../../models/iqub-group.model');
const { Membership } = require('../../models/membership.model');
const { Contribution } = require('../../models/contribution.model');
const { Payout } = require('../../models/payout.model');
const { AuditLog } = require('../admin/audit-log.model');
const { createPayoutService } = require('../payouts/payout.service');
const { DrawResult } = require('./draw-result.model');
const { createDrawLock } = require('./draw-lock');
const { createDrawService } = require('./draw.service');

function createDrawWorkflow({
  redis,
  calculatePayoutMinor,
  connection = mongoose.connection,
  onReleaseError,
}) {
  if (!redis) throw new TypeError('Redis is required for draws');
  const lock = createDrawLock({ redis, onReleaseError });
  const draws = createDrawService({
    connection,
    lock,
    Cycle,
    IqubGroup,
    Membership,
    Contribution,
    DrawResult,
    AuditLog,
    Payout,
    calculatePayoutMinor,
  });
  const payouts = createPayoutService({ Payout });
  return { draws, payouts };
}

module.exports = { createDrawWorkflow };
