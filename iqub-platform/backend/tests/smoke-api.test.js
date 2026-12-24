const { runSmoke } = require('../scripts/smoke-api');

test('accepts a healthy response and uses the versioned health path', async () => {
  const fetchImpl = jest.fn(async () => ({
    ok: true,
    json: async () => ({
      status: 'ok',
      services: { api: 'up', mongodb: 'up', redis: 'up' },
    }),
  }));
  await expect(
    runSmoke('https://example.test', { fetchImpl }),
  ).resolves.toMatchObject({
    status: 'ok',
    elapsedMs: expect.any(Number),
  });
  expect(fetchImpl.mock.calls[0][0].pathname).toBe('/api/v1/health');
});

test('rejects HTTP failures and degraded responses', async () => {
  await expect(
    runSmoke('https://example.test', {
      fetchImpl: async () => ({ ok: false, status: 503 }),
    }),
  ).rejects.toThrow('HTTP 503');
  await expect(
    runSmoke('https://example.test', {
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ status: 'degraded' }),
      }),
    }),
  ).rejects.toThrow('unhealthy dependency');
});

test('requires an explicit target', async () => {
  await expect(runSmoke()).rejects.toThrow('base URL');
});
