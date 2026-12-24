const { createApp } = require('./app');
const { initializeRuntime } = require('./runtime');

function configureDeploymentApp(
  host,
  { initialize = initializeRuntime, application = createApp() } = {},
) {
  host.use(async (_req, res, next) => {
    try {
      await initialize();
      next();
    } catch {
      res.status(503).json({
        code: 'DEPENDENCIES_UNAVAILABLE',
        message: 'Service temporarily unavailable',
        details: [],
      });
    }
  });
  host.use(application);
  return host;
}

module.exports = { configureDeploymentApp };
