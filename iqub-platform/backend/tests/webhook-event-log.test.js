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
const {
  WebhookEventLog,
} = require('../src/modules/payments/webhook-event.service');
const { createFakeModel } = require('./helpers/fakes');
const { buildFixture } = require('./helpers/payments-fixture');

describe('WebhookEventLog', () => {
  const base = {
    provider: 'CHAPA',
    eventType: 'charge.success',
    reference: 'IQ-1',
  };

  test('counts repeated deliveries of the same event', async () => {
    const WebhookEvent = createFakeModel();
    const log = new WebhookEventLog({ WebhookEvent });

    await log.record({
      ...base,
      httpStatus: 503,
      outcome: 'GATEWAY_UNAVAILABLE',
    });
    await log.record({ ...base, httpStatus: 200, outcome: 'VERIFIED' });

    expect(WebhookEvent.store).toHaveLength(1);
    expect(WebhookEvent.store[0]).toMatchObject({
      attempts: 2,
      httpStatus: 200,
      status: 'DELIVERED',
      outcome: 'VERIFIED',
    });
  });

  test('marks 4xx and 5xx responses as FAILED and keeps events apart', async () => {
    const WebhookEvent = createFakeModel();
    const log = new WebhookEventLog({ WebhookEvent });

    await log.record({ ...base, httpStatus: 502, outcome: 'X' });
    await log.record({ ...base, eventType: 'charge.failed', httpStatus: 200 });
    await log.record({ ...base, eventType: undefined, httpStatus: 400 });

    expect(WebhookEvent.store.map((e) => [e.eventType, e.status])).toEqual([
      ['charge.success', 'FAILED'],
      ['charge.failed', 'DELIVERED'],
      ['unknown', 'FAILED'],
    ]);
  });

  test('retries once when two first deliveries race on the unique key', async () => {
    const WebhookEvent = createFakeModel();
    const real = WebhookEvent.findOneAndUpdate;
    let calls = 0;
    WebhookEvent.findOneAndUpdate = (...args) => {
      calls += 1;
      if (calls === 1) {
        throw Object.assign(new Error('E11000'), { code: 11000 });
      }
      return real(...args);
    };
    const log = new WebhookEventLog({ WebhookEvent });

    await log.record({ ...base, httpStatus: 200 });

    expect(calls).toBe(2);
    expect(WebhookEvent.store).toHaveLength(1);
  });

  test('never throws, even when the database is down', async () => {
    const logger = { error: jest.fn() };
    const WebhookEvent = {
      findOneAndUpdate: () => {
        throw new Error('db down');
      },
    };
    const log = new WebhookEventLog({ WebhookEvent, logger });

    await expect(
      log.record({ ...base, httpStatus: 200 }),
    ).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith(
      'Could not record webhook event: db down',
    );
  });
});

describe('Chapa webhook delivery log', () => {
  const secret = 'hook';
  const body = JSON.stringify({ event: 'charge.success', tx_ref: 'IQ-seed-1' });
  const sign = (raw) =>
    crypto.createHmac('sha256', secret).update(raw).digest('hex');

  function jsonResponse(status, payload) {
    return { ok: status < 400, status, json: async () => payload };
  }

  function setup(fetchImpl) {
    const chapa = new ChapaAdapter({
      secretKey: 'CHASECK',
      webhookSecret: secret,
      fetchImpl,
    });
    const fx = buildFixture({ gateway: chapa });
    const cycle = fx.seedCycle();
    fx.seedContribution({ cycleId: cycle._id });
    const service = new ChapaWebhookService({
      chapa,
      Contribution: fx.Contribution,
      resolver: fx.resolver,
      webhookLog: fx.webhookLog,
    });
    const app = createApp({
      webhookRouter: createWebhookRouter({ chapaWebhookService: service }),
    });
    const post = (raw, signature = sign(raw)) =>
      request(app)
        .post('/api/v1/webhooks/chapa')
        .set('Content-Type', 'application/json')
        .set('x-chapa-signature', signature)
        .send(raw);
    return { fx, post };
  }

  const verified = jsonResponse(200, {
    status: 'success',
    data: { status: 'success', amount: '1000', currency: 'ETB' },
  });

  test('a delivered webhook is logged, and a duplicate raises attempts', async () => {
    const { fx, post } = setup(jest.fn().mockResolvedValue(verified));

    await post(body);
    await post(body);

    expect(fx.WebhookEvent.store).toHaveLength(1);
    expect(fx.WebhookEvent.store[0]).toMatchObject({
      provider: 'CHAPA',
      eventType: 'charge.success',
      reference: 'IQ-seed-1',
      httpStatus: 200,
      status: 'DELIVERED',
      attempts: 2,
      outcome: 'ALREADY_VERIFIED',
    });
  });

  test('a provider outage is logged as FAILED with the 503 code', async () => {
    const { fx, post } = setup(jest.fn().mockRejectedValue(new Error('down')));

    const res = await post(body);

    expect(res.status).toBe(503);
    expect(fx.WebhookEvent.store[0]).toMatchObject({
      httpStatus: 503,
      status: 'FAILED',
      outcome: 'GATEWAY_UNAVAILABLE',
    });
  });

  test('unknown references are logged; forged signatures are not', async () => {
    const { fx, post } = setup(jest.fn());

    await post(JSON.stringify({ event: 'charge.success', tx_ref: 'IQ-nope' }));
    expect(fx.WebhookEvent.store[0]).toMatchObject({
      reference: 'IQ-nope',
      outcome: 'UNKNOWN_REFERENCE',
    });

    const forged = await post(body, 'deadbeef');
    expect(forged.status).toBe(401);
    expect(fx.WebhookEvent.store).toHaveLength(1);
  });
});
