const { smokeClients } = require('../scripts/smoke-clients');

test('checks both client pages and backend health', async () => {
  const fetchImpl = jest.fn(async (url) => {
    if (String(url).endsWith('/api/v1/health')) {
      return {
        ok: true,
        json: async () => ({
          status: 'ok',
          services: { api: 'up', mongodb: 'up', redis: 'up' },
        }),
      };
    }
    return { ok: true, headers: { get: () => 'text/html' } };
  });
  await expect(
    smokeClients({
      frontendUrl: 'https://frontend.example.test',
      dashboardUrl: 'https://dashboard.example.test',
      backendUrl: 'https://backend.example.test',
      fetchImpl,
    }),
  ).resolves.toMatchObject({ status: 'ok' });
  expect(fetchImpl).toHaveBeenCalledTimes(3);
});

test('requires explicit deployment URLs', async () => {
  await expect(smokeClients({})).rejects.toThrow('URLs are required');
});
