const request = require('supertest');
const { createApp } = require('../src/app');

test('reports a rejected dependency as degraded', async () => {
  const app = createApp({
    checkDb: async () => {
      throw new Error('unavailable');
    },
    checkRedis: async () => ({ status: 'up' }),
  });
  const response = await request(app).get('/api/v1/health').expect(503);
  expect(response.body.services).toEqual({
    api: 'up',
    mongodb: 'down',
    redis: 'up',
  });
});

test('reports a slow dependency as degraded after the deadline', async () => {
  const app = createApp({
    checkDb: async () => ({ status: 'up' }),
    checkRedis: () => new Promise(() => {}),
    healthTimeoutMs: 20,
  });
  const response = await request(app).get('/api/v1/health').expect(503);
  expect(response.body.services).toEqual({
    api: 'up',
    mongodb: 'up',
    redis: 'down',
  });
});
