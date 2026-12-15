const { env } = require('./config/env');
const { connectDatabase } = require('./config/database');
const { createRedisClient } = require('./config/redis');
const { createApp } = require('./app');

async function startServer() {
  await connectDatabase(env.MONGODB_URI);
  createRedisClient(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN);

  const app = createApp();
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
