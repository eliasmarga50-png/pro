const express = require('express');
const helmet = require('helmet');
const { createCorsMiddleware } = require('./config/cors');
const { notFoundHandler, errorHandler } = require('./shared/errors');

function createApp(options = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(createCorsMiddleware(options.allowedOrigins));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
