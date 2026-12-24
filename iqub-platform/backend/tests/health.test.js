const request = require('supertest');
const { createApp } = require('../src/app');
const { validateEnv } = require('../src/config/env');

describe('Express Foundation: Health, CORS, Env & Error Handler', () => {
  const allowedOrigins = ['http://localhost:5173', 'http://localhost:5174'];

  test('GET /api/v1/health returns 200 when API, MongoDB, and Redis are up', async () => {
    const app = createApp({
      allowedOrigins,
      checkDb: async () => ({ status: 'up' }),
      checkRedis: async () => ({ status: 'up' }),
    });

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.services).toEqual({
      api: 'up',
      mongodb: 'up',
      redis: 'up',
    });
    expect(res.body.timestamp).toBeDefined();
  });

  test('GET /api/v1/health returns 503 when MongoDB or Redis is down', async () => {
    const app = createApp({
      allowedOrigins,
      checkDb: async () => ({ status: 'down', message: 'MongoDB down' }),
      checkRedis: async () => ({ status: 'up' }),
    });

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.services.mongodb).toBe('down');
  });

  test('CORS allows configured frontend and dashboard origins', async () => {
    const app = createApp({
      allowedOrigins,
      checkDb: async () => ({ status: 'up' }),
      checkRedis: async () => ({ status: 'up' }),
    });

    const feRes = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');
    expect(feRes.status).toBe(200);
    expect(feRes.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );

    const dashRes = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5174');
    expect(dashRes.status).toBe(200);
    expect(dashRes.headers['access-control-allow-origin']).toBe(
      'http://localhost:5174',
    );
  });

  test('CORS blocks unauthorized origins with 403 error envelope', async () => {
    const app = createApp({
      allowedOrigins,
      checkDb: async () => ({ status: 'up' }),
      checkRedis: async () => ({ status: 'up' }),
    });

    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://unauthorized.example.com');

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      code: 'CORS_ORIGIN_FORBIDDEN',
      message:
        'Origin https://unauthorized.example.com is not allowed by CORS policy',
      details: [],
    });
  });

  test('Unknown route returns standardized 404 { code, message, details }', async () => {
    const app = createApp({ allowedOrigins });
    const res = await request(app).get('/api/v1/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      code: 'NOT_FOUND',
      message: 'Route GET /api/v1/unknown-route not found',
      details: [],
    });
  });

  test('validateEnv rejects missing production database and Redis vars', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        PORT: '5000',
        FRONTEND_ORIGIN: 'https://iqub.example.com',
        DASHBOARD_ORIGIN: 'https://admin.iqub.example.com',
      }),
    ).toThrow(/Invalid environment configuration/);
  });
});
