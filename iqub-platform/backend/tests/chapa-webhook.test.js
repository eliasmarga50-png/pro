const crypto = require('node:crypto');
const request = require('supertest');
const { createApp } = require('../src/app');
const { ChapaAdapter } = require('../src/modules/payments/chapa.adapter');
const {
  ChapaWebhookService,
} = require('../src/modules/payments/chapa-webhook.service');
const {
  createWebhookRouter,
} = require('../src/modules/payments/webhook.router');
const { buildFixture } = require('./helpers/payments-fixture');

const WEBHOOK_SECRET = 'webhook-secret';

function sign(body) {
  return crypto.createHmac('sha256', WEBHOOK_SECRET).update(body).digest('hex');
}

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function verifyBody(status, amount = '1000.00') {
  return {
    status: 'success',
    data: { status, amount, currency: 'ETB', tx_ref: 'IQ-seed-1' },
  };
}

function setup({ fetchImpl }) {
  const chapa = new ChapaAdapter({
    secretKey: 'CHASECK_TEST',
    webhookSecret: WEBHOOK_SECRET,
    fetchImpl,
  });
  const fx = buildFixture({ gateway: chapa });
  const cycle = fx.seedCycle();
  const contribution = fx.seedContribution({ cycleId: cycle._id });
  const chapaWebhookService = new ChapaWebhookService({
    chapa,
    Contribution: fx.Contribution,
    resolver: fx.resolver,
  });
  const app = createApp({
    webhookRouter: createWebhookRouter({ chapaWebhookService }),
  });

  return { fx, app, contribution };
}

function postWebhook(app, rawBody, signature = sign(rawBody)) {
  return request(app)
    .post('/api/v1/webhooks/chapa')
    .set('Content-Type', 'application/json')
    .set('x-chapa-signature', signature)
    .send(rawBody);
}

describe('POST /api/v1/webhooks/chapa', () => {
  const body = JSON.stringify({
    event: 'charge.success',
    tx_ref: 'IQ-seed-1',
    status: 'success',
  });

  test('rejects a missing or wrong signature with 401 and credits nothing', async () => {
    const fetchImpl = jest.fn();
    const { fx, app } = setup({ fetchImpl });

    const forged = await postWebhook(app, body, 'deadbeef');
    expect(forged.status).toBe(401);
    expect(forged.body).toEqual({
      code: 'INVALID_SIGNATURE',
      message: 'Webhook signature verification failed',
      details: [],
    });

    const unsigned = await request(app)
      .post('/api/v1/webhooks/chapa')
      .set('Content-Type', 'application/json')
      .send(body);
    expect(unsigned.status).toBe(401);

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(fx.LedgerEntry.store).toHaveLength(0);
  });

  test('a signed webhook is re-verified with Chapa and then credited', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(jsonResponse(200, verifyBody('success')));
    const { fx, app } = setup({ fetchImpl });

    const res = await postWebhook(app, body);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'received', outcome: 'VERIFIED' });
    expect(fetchImpl.mock.calls[0][0]).toContain(
      '/transaction/verify/IQ-seed-1',
    );
    expect(fx.Contribution.store[0].status).toBe('VERIFIED');
    expect(fx.LedgerEntry.store).toHaveLength(1);
  });

  test('a duplicate webhook is acknowledged but credits the ledger only once', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(jsonResponse(200, verifyBody('success')));
    const { fx, app } = setup({ fetchImpl });

    const first = await postWebhook(app, body);
    const second = await postWebhook(app, body);

    expect(first.body.outcome).toBe('VERIFIED');
    expect(second.status).toBe(200);
    expect(second.body.outcome).toBe('ALREADY_VERIFIED');
    expect(fx.LedgerEntry.store).toHaveLength(1);
  });

  test('a validly signed but false claim is not credited when Chapa says pending', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(jsonResponse(200, verifyBody('pending')));
    const { fx, app } = setup({ fetchImpl });

    const res = await postWebhook(app, body);

    expect(res.status).toBe(200);
    expect(res.body.outcome).toBe('STILL_PENDING');
    expect(fx.LedgerEntry.store).toHaveLength(0);
  });

  test('an unknown tx_ref gets a 200 so Chapa stops retrying', async () => {
    const { fx, app } = setup({ fetchImpl: jest.fn() });
    const unknown = JSON.stringify({ tx_ref: 'IQ-unknown' });

    const res = await postWebhook(app, unknown);

    expect(res.status).toBe(200);
    expect(res.body.outcome).toBe('UNKNOWN_REFERENCE');
    expect(fx.LedgerEntry.store).toHaveLength(0);
  });

  test('a Chapa outage returns 503 so Chapa retries the webhook later', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error('network down'));
    const { fx, app } = setup({ fetchImpl });

    const res = await postWebhook(app, body);

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('GATEWAY_UNAVAILABLE');
    expect(fx.Contribution.store[0].status).toBe('PENDING');
  });

  test('signed payloads without tx_ref or that are not JSON get 400', async () => {
    const { app } = setup({ fetchImpl: jest.fn() });

    const noRef = await postWebhook(app, JSON.stringify({ event: 'x' }));
    expect(noRef.status).toBe(400);
    expect(noRef.body.code).toBe('INVALID_PAYLOAD');

    const notJson = await postWebhook(app, 'not json at all');
    expect(notJson.status).toBe(400);
    expect(notJson.body.code).toBe('INVALID_PAYLOAD');
  });
});
