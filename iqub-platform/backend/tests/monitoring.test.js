const { createOperationalMonitor } = require('../src/monitoring');

test('does not initialize monitoring without a destination', () => {
  const sdk = { init: jest.fn(), captureMessage: jest.fn() };
  createOperationalMonitor({ sdk }).report('API_FAILURE');
  expect(sdk.init).not.toHaveBeenCalled();
});

test('reports known operational events at a bounded rate', () => {
  const sdk = { init: jest.fn(), captureMessage: jest.fn() };
  let timestamp = 0;
  const monitor = createOperationalMonitor({
    dsn: 'test-dsn',
    environment: 'test',
    sdk,
    now: () => timestamp,
    intervalMs: 100,
  });
  monitor.report('API_FAILURE');
  monitor.report('API_FAILURE');
  monitor.report('UNKNOWN');
  timestamp = 100;
  monitor.report('API_FAILURE');
  expect(sdk.captureMessage).toHaveBeenCalledTimes(2);
  expect(sdk.captureMessage).toHaveBeenCalledWith(
    'Backend API returned an internal error',
    'error',
  );
});

test('monitoring failures do not interrupt the caller', () => {
  const sdk = {
    init: jest.fn(),
    captureMessage: () => {
      throw new Error('offline');
    },
  };
  const monitor = createOperationalMonitor({ dsn: 'test-dsn', sdk });
  expect(() => monitor.report('API_FAILURE')).not.toThrow();
});
