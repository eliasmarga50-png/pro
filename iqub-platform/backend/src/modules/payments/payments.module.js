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
const { WebhookEventLog } = require('./webhook-event.service');
const {
  ContributionProgressService,
} = require('./contribution-progress.service');
const { ReconciliationService } = require('./reconciliation.service');
const { createReconciliationRouter } = require('./reconciliation.router');

/**
 * Wires the payments + ledger feature together.
 *
 * Works today without other modules: the Chapa webhook and the reconciler.
 * The REST routes need things from teammates and are only built when given:
 *   - requireAuth + groupsPort: contributions, receipt review, ledger, progress
 *     (groupsPort methods are listed in ContributionService and
 *     ContributionProgressService)
 *   - requireSuperAdmin: GET /api/v1/admin/reconciliation
 *     (payoutsPort.listRetryPending adds RETRY_PENDING payouts to it)
 * Extra gateways (e.g. Telebirr) can be passed in `gateways`.
 */
function createPaymentsModule({
  config = loadPaymentsConfig(),
  requireAuth,
  requireSuperAdmin,
  groupsPort,
  payoutsPort,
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
  const progressService = new ContributionProgressService({
    groupsPort,
    audit,
  });
  const settlement = new SettlementService({
    ledgerService,
    audit,
    runInTransaction,
    progress: progressService,
    logger,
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
        chapaWebhookService: new ChapaWebhookService({
          chapa,
          resolver,
          webhookLog: new WebhookEventLog({ logger }),
        }),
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

  const reconciliationService = new ReconciliationService({
    groupsPort,
    payoutsPort,
  });

  const apiRouters = [];
  if (requireAuth && groupsPort) {
    apiRouters.push(
      createContributionRouter({
        contributionService,
        progressService,
        requireAuth,
      }),
      createLedgerRouter({ ledgerService, requireAuth }),
    );
  }
  if (requireSuperAdmin) {
    apiRouters.push(
      createReconciliationRouter({ reconciliationService, requireSuperAdmin }),
    );
  }

  return {
    chapa,
    ledgerService,
    contributionService,
    progressService,
    reconciliationService,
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
