const { env } = require('./config/env');
const { connectDatabase } = require('./config/database');
const { createRedisClient } = require('./config/redis');
const { createApp } = require('./app');
const { createPaymentsModule } = require('./modules/payments/payments.module');

async function startServer() {
  await connectDatabase(env.MONGODB_URI);
  createRedisClient(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN);

  // TODO(auth, groups): pass requireAuth and groupsPort here to also enable
  // the contribution, receipt review and ledger routes (payments.module.js).
  const payments = createPaymentsModule();
  const app = createApp({
    webhookRouter: payments.webhookRouter,
    routers: payments.apiRouters,
  });
  if (payments.chapa) {
    payments.startReconciler();
  }
  const server = app.listen(env.PORT, () => {
    console.log(`Iqub backend listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = {
  startServer,
};
