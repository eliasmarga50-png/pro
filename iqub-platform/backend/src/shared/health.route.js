const express = require('express');
const { checkDatabaseHealth } = require('../config/database');
const { checkRedisHealth } = require('../config/redis');

function createHealthRouter({
  checkDb = checkDatabaseHealth,
  checkRedis = checkRedisHealth,
} = {}) {
  const router = express.Router();

  router.get('/health', async (_req, res, next) => {
    try {
      const [mongodb, redis] = await Promise.all([checkDb(), checkRedis()]);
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
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createHealthRouter,
};
