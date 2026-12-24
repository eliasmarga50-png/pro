const express = require('express');
const helmet = require('helmet');
const { createCorsMiddleware } = require('./config/cors');
const { createHealthRouter } = require('./shared/health.route');
const { notFoundHandler, errorHandler } = require('./shared/errors');
const { monitor } = require('./monitoring');

function createApp(options = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(createCorsMiddleware(options.allowedOrigins));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use(
    '/api/v1',
    createHealthRouter({
      checkDb: options.checkDb,
      checkRedis: options.checkRedis,
      timeoutMs: options.healthTimeoutMs,
    }),
  );

  app.use(notFoundHandler);
  app.use((err, _req, _res, next) => {
    if (!err.statusCode || err.statusCode >= 500) monitor.report('API_FAILURE');
    next(err);
  });
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
