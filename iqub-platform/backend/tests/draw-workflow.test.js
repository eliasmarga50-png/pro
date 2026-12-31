const { createDrawWorkflow } = require('../src/modules/draws/draw-workflow');

test('requires Redis and an explicit payout policy', () => {
  expect(() => createDrawWorkflow({})).toThrow('Redis');
  expect(() => createDrawWorkflow({ redis: {} })).toThrow(
    'payout calculation policy',
  );
});

test('composes draw and non-disbursing payout services', () => {
  const workflow = createDrawWorkflow({
    redis: {},
    calculatePayoutMinor: () => 100,
  });
  expect(typeof workflow.draws.draw).toBe('function');
  expect(typeof workflow.payouts.requestRetry).toBe('function');
});
