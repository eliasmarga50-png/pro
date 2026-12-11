const express = require('express');
const helmet = require('helmet');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  return app;
}

module.exports = {
  createApp,
};
