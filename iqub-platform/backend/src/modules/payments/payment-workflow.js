const mongoose = require('mongoose');
const { Contribution } = require('../../models/contribution.model');
const { Cycle } = require('../../models/cycle.model');
const { IqubGroup } = require('../../models/iqub-group.model');
const { Membership } = require('../../models/membership.model');
const { LedgerEntry } = require('../ledger/ledger-entry.model');
const { createPaymentService } = require('./payment.service');
const { createConfirmationService } = require('./confirmation.service');
const {
  createContributionPaymentService,
} = require('./contribution-payment.service');

function createPaymentWorkflow({
  providers,
  calculatePenalty,
  connection = mongoose.connection,
}) {
  if (typeof calculatePenalty !== 'function') {
    throw new TypeError('A penalty calculation policy is required');
  }
  const paymentService = createPaymentService({ Contribution, providers });
  const contributionPayments = createContributionPaymentService({
    Cycle,
    IqubGroup,
    Membership,
    paymentService,
    calculatePenalty,
  });
  const confirmation = createConfirmationService({
    connection,
    Contribution,
    Cycle,
    LedgerEntry,
    providers,
  });
  return { contributionPayments, confirmation };
}

module.exports = { createPaymentWorkflow };
