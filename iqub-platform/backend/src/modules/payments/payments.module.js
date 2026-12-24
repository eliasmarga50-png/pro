const { loadPaymentsConfig } = require('../../config/payments');
const { createAuditRecorder } = require('../../shared/audit');
const {
  runInTransaction: defaultRunInTransaction,
} = require('../../shared/transaction');
const { LedgerService } = require('../ledger/ledger.service');
const { createLedgerRouter } = require('../ledger/ledger.router');
const { ChapaAdapter } = require('./chapa.adapter');
const { SettlementService } = require('./settlement.service');
const { PaymentResolver } = require('./payment-resolver');
const { ChapaWebhookService } = require('./chapa-webhook.service');
const { createWebhookRouter } = require('./webhook.router');
const { ContributionService } = require('./contribution.service');
const { createContributionRouter } = require('./contribution.router');
const { Reconciler, startReconcileJob } = require('./reconciler');

/**
 * Wires the payments + ledger feature together.
 *
 * Works today without other modules: the Chapa webhook and the reconciler.
 * The REST routes (contributions, receipt review, ledger) need two things
 * from teammates and are only built when both are passed in:
 *   - requireAuth:  auth middleware that sets req.user = { id, platformRole }
 *   - groupsPort:   see ContributionService for the methods it must provide
 * Extra gateways (e.g. Telebirr) can be passed in `gateways`.
 */
function createPaymentsModule({
  config = loadPaymentsConfig(),
  requireAuth,
  groupsPort,
  gateways: extraGateways = {},
  runInTransaction = defaultRunInTransaction,
  audit = createAuditRecorder(),
  fetchImpl,
  logger = console,
} = {}) {
  const chapa = config.chapaSecretKey
    ? new ChapaAdapter({
        secretKey: config.chapaSecretKey,
        webhookSecret: config.chapaWebhookSecret,
        baseUrl: config.chapaBaseUrl,
        ...(fetchImpl && { fetchImpl }),
      })
    : null;

  const gateways = { ...(chapa ? { CHAPA: chapa } : {}), ...extraGateways };

  const ledgerService = new LedgerService({ groupsPort });
  const settlement = new SettlementService({
    ledgerService,
    audit,
    runInTransaction,
  });
  const resolver = new PaymentResolver({
    gateways,
    settlement,
    audit,
    abandonAfterMs: config.abandonAfterMs,
  });
  const reconciler = new Reconciler({
    resolver,
    minAgeMs: config.reconcileMinAgeMs,
    logger,
  });

  const webhookRouter = chapa
    ? createWebhookRouter({
        chapaWebhookService: new ChapaWebhookService({ chapa, resolver }),
      })
    : null;

  const contributionService = new ContributionService({
    groupsPort,
    gateways,
    settlement,
    audit,
    runInTransaction,
    returnUrlBase: config.frontendOrigin,
  });

  const apiRouters =
    requireAuth && groupsPort
      ? [
          createContributionRouter({ contributionService, requireAuth }),
          createLedgerRouter({ ledgerService, requireAuth }),
        ]
      : [];

  return {
    chapa,
    ledgerService,
    contributionService,
    reconciler,
    webhookRouter,
    apiRouters,
    startReconciler() {
      return startReconcileJob({
        reconciler,
        intervalMs: config.reconcileIntervalMs,
        logger,
      });
    },
  };
}

module.exports = {
  createPaymentsModule,
};
