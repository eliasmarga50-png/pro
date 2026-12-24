const EVENTS = Object.freeze({
  API_FAILURE: 'Backend API returned an internal error',
  DEPENDENCY_INITIALIZATION_FAILED: 'Backend dependency initialization failed',
});

function createOperationalMonitor({
  dsn,
  environment,
  sdk,
  now = Date.now,
  intervalMs = 60000,
} = {}) {
  if (!dsn) return { report: () => {} };
  const sentAt = new Map();
  const sentry = sdk || require('@sentry/node');
  // Report only explicitly named operational events.
  sentry.init({ dsn, environment, defaultIntegrations: false });

  function report(event) {
    if (!Object.hasOwn(EVENTS, event)) return;
    const timestamp = now();
    if (sentAt.has(event) && timestamp - sentAt.get(event) < intervalMs) return;
    sentAt.set(event, timestamp);
    try {
      sentry.captureMessage(EVENTS[event], 'error');
    } catch {
      // Monitoring must not interrupt the application.
    }
  }
  return { report };
}

const monitor = createOperationalMonitor({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
});

module.exports = { createOperationalMonitor, monitor };
