const express = require('express');
const helmet = require('helmet');
const { createCorsMiddleware } = require('./config/cors');
const { createHealthRouter } = require('./shared/health.route');
const { notFoundHandler, errorHandler } = require('./shared/errors');

function createApp(options = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(createCorsMiddleware(options.allowedOrigins));

  // Payment webhooks need the raw body for signature checks, so they are
  // mounted before the JSON parser.
  if (options.webhookRouter) {
    app.use('/api/v1/webhooks', options.webhookRouter);
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use(
    '/api/v1',
    createHealthRouter({
      checkDb: options.checkDb,
      checkRedis: options.checkRedis,
    })
  );

  for (const router of options.routers || []) {
    app.use('/api/v1', router);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
