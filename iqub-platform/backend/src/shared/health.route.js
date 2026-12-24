const express = require('express');
const { checkDatabaseHealth } = require('../config/database');
const { checkRedisHealth } = require('../config/redis');

function createHealthRouter({
  checkDb = checkDatabaseHealth,
  checkRedis = checkRedisHealth,
  timeoutMs = 2000,
} = {}) {
  const router = express.Router();

  async function checkDependency(check) {
    let timer;
    try {
      const result = await Promise.race([
        Promise.resolve().then(check),
        new Promise((resolve) => {
          timer = setTimeout(() => resolve({ status: 'down' }), timeoutMs);
        }),
      ]);
      return { status: result?.status === 'up' ? 'up' : 'down' };
    } catch {
      return { status: 'down' };
    } finally {
      clearTimeout(timer);
    }
  }

  router.get('/health', async (_req, res) => {
    const [mongodb, redis] = await Promise.all([
      checkDependency(checkDb),
      checkDependency(checkRedis),
    ]);
    const isHealthy = mongodb.status === 'up' && redis.status === 'up';

    return res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'ok' : 'degraded',
      services: {
        api: 'up',
        mongodb: mongodb.status,
        redis: redis.status,
      },
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}

module.exports = {
  createHealthRouter,
};
