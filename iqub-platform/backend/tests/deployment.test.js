const express = require('express');
const request = require('supertest');
const { configureDeploymentApp } = require('../src/deployment');
const { createRuntimeInitializer } = require('../src/runtime');

test('shares initialization across concurrent requests and retries after failure', async () => {
  const connectDatabase = jest
    .fn()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce({});
  const createRedisClient = jest.fn();
  const initialize = createRuntimeInitializer({
    connectDatabase,
    createRedisClient,
    env: {},
  });
  await expect(Promise.all([initialize(), initialize()])).rejects.toThrow(
    'unavailable',
  );
  await Promise.all([initialize(), initialize()]);
  expect(connectDatabase).toHaveBeenCalledTimes(2);
  expect(createRedisClient).toHaveBeenCalledTimes(1);
});

test('serves the application after initialization', async () => {
  const application = express();
  application.get('/example', (_req, res) => res.json({ ok: true }));
  const host = configureDeploymentApp(express(), {
    initialize: async () => {},
    application,
  });
  await request(host).get('/example').expect(200, { ok: true });
});

test('returns 503 when initialization fails', async () => {
  const host = configureDeploymentApp(express(), {
    initialize: async () => {
      throw new Error('unavailable');
    },
  });
  await request(host).get('/api/v1/health').expect(503);
});
