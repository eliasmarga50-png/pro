const request = require('supertest');
const { createApp } = require('../src/app');
const spec = require('../docs/openapi-payments.json');
const { createLedgerRouter } = require('../src/modules/ledger/ledger.router');
const {
  createContributionRouter,
} = require('../src/modules/payments/contribution.router');
const {
  createReconciliationRouter,
} = require('../src/modules/payments/reconciliation.router');
const {
  createWebhookRouter,
} = require('../src/modules/payments/webhook.router');
const { AppError } = require('../src/shared/errors');

const SAMPLE_ID = '65a1b2c3d4e5f60718293a4b';

function deny(status, code) {
  return (req, res) =>
    res.status(status).json({ code, message: 'denied', details: [] });
}

function buildApp() {
  return createApp({
    webhookRouter: createWebhookRouter({
      chapaWebhookService: {
        handle: async () => {
          throw new AppError(401, 'INVALID_SIGNATURE', 'bad signature');
        },
      },
    }),
    routers: [
      createContributionRouter({
        contributionService: {},
        progressService: {},
        requireAuth: deny(401, 'UNAUTHENTICATED'),
      }),
      createLedgerRouter({
        ledgerService: {},
        requireAuth: deny(401, 'UNAUTHENTICATED'),
      }),
      createReconciliationRouter({
        reconciliationService: {},
        requireSuperAdmin: deny(403, 'FORBIDDEN'),
      }),
    ],
  });
}

const operations = Object.entries(spec.paths).flatMap(([path, methods]) =>
  Object.keys(methods).map((method) => [method.toUpperCase(), path]),
);

describe('OpenAPI contract (docs/openapi-payments.json)', () => {
  test('is a valid OpenAPI 3 document with the standard error schema', () => {
    expect(spec.openapi).toMatch(/^3\./);
    expect(spec.servers[0].url).toBe('/api/v1');
    expect(spec.components.schemas.Error.required).toEqual([
      'code',
      'message',
      'details',
    ]);
  });

  test('every $ref points at a schema that exists', () => {
    const refs = [
      ...JSON.stringify(spec).matchAll(/#\/components\/schemas\/(\w+)/g),
    ];

    expect(refs.length).toBeGreaterThan(0);
    for (const [, name] of refs) {
      expect(spec.components.schemas[name]).toBeDefined();
    }
  });

  test.each(operations)(
    '%s %s is implemented by a mounted route',
    async (method, path) => {
      const url = `/api/v1${path.replace('{id}', SAMPLE_ID)}`;

      const res = await request(buildApp())[method.toLowerCase()](url).send({});

      expect(res.status).not.toBe(404);
    },
  );

  test('documented secured routes reject anonymous callers', async () => {
    const secured = operations.filter(([, path]) => path !== '/webhooks/chapa');

    for (const [method, path] of secured) {
      const url = `/api/v1${path.replace('{id}', SAMPLE_ID)}`;
      const res = await request(buildApp())[method.toLowerCase()](url).send({});
      expect([401, 403]).toContain(res.status);
      expect(spec.paths[path][method.toLowerCase()].security).toBeDefined();
    }
  });
});
