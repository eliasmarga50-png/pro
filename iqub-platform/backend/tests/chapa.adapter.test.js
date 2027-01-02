const crypto = require('node:crypto');
const {
  ChapaAdapter,
  ChapaError,
} = require('../src/modules/payments/chapa.adapter');

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function sign(secret, body) {
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

describe('ChapaAdapter', () => {
  const secretKey = 'CHASECK_TEST-secret';

  test('requires a secret key', () => {
    expect(() => new ChapaAdapter({})).toThrow(/secretKey/);
  });

  test('initializeTransaction sends the expected request and returns the checkout url', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      jsonResponse(200, {
        status: 'success',
        data: { checkout_url: 'https://checkout.chapa.co/abc' },
      }),
    );
    const chapa = new ChapaAdapter({ secretKey, fetchImpl });

    const result = await chapa.initializeTransaction({
      amountETB: 1250.5,
      txRef: 'IQ-123',
      returnUrl: 'https://app.example/payments/complete',
      customer: { phoneNumber: '0911000000' },
    });

    expect(result).toEqual({
      checkoutUrl: 'https://checkout.chapa.co/abc',
      txRef: 'IQ-123',
    });

    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.chapa.co/v1/transaction/initialize');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe(`Bearer ${secretKey}`);

    const body = JSON.parse(options.body);
    expect(body).toMatchObject({
      amount: '1250.5',
      currency: 'ETB',
      tx_ref: 'IQ-123',
      phone_number: '0911000000',
    });
  });

  test('initializeTransaction throws ChapaError when Chapa refuses', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(jsonResponse(400, { message: 'Invalid amount' }));
    const chapa = new ChapaAdapter({ secretKey, fetchImpl });

    await expect(
      chapa.initializeTransaction({ amountETB: 0, txRef: 'IQ-1' }),
    ).rejects.toThrow(ChapaError);
  });

  test('initializeTransaction turns network errors into ChapaError', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error('socket hang up'));
    const chapa = new ChapaAdapter({ secretKey, fetchImpl });

    await expect(
      chapa.initializeTransaction({ amountETB: 10, txRef: 'IQ-1' }),
    ).rejects.toThrow(/socket hang up/);
  });

  test.each([
    ['success', 'SUCCESS'],
    ['pending', 'PENDING'],
    ['failed', 'FAILED'],
    ['failed/cancelled', 'FAILED'],
  ])(
    'verifyTransaction maps provider status %s to %s',
    async (status, expected) => {
      const fetchImpl = jest.fn().mockResolvedValue(
        jsonResponse(200, {
          status: 'success',
          data: { status, amount: '1000.00', currency: 'ETB', tx_ref: 'IQ-9' },
        }),
      );
      const chapa = new ChapaAdapter({ secretKey, fetchImpl });

      const result = await chapa.verifyTransaction('IQ-9');

      expect(result).toEqual({
        status: expected,
        amountETB: 1000,
        currency: 'ETB',
        txRef: 'IQ-9',
      });
      expect(fetchImpl.mock.calls[0][0]).toBe(
        'https://api.chapa.co/v1/transaction/verify/IQ-9',
      );
    },
  );

  test('verifyTransaction reports NOT_FOUND for unknown references', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(
        jsonResponse(400, { message: 'Transaction not found' }),
      );
    const chapa = new ChapaAdapter({ secretKey, fetchImpl });

    await expect(chapa.verifyTransaction('IQ-x')).resolves.toEqual({
      status: 'NOT_FOUND',
      txRef: 'IQ-x',
    });
  });

  test('verifyTransaction throws on provider outages', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(jsonResponse(500, { message: 'boom' }));
    const chapa = new ChapaAdapter({ secretKey, fetchImpl });

    await expect(chapa.verifyTransaction('IQ-1')).rejects.toThrow(ChapaError);
  });

  describe('verifyWebhookSignature', () => {
    const webhookSecret = 'hook-secret';
    const chapa = new ChapaAdapter({ secretKey, webhookSecret });
    const rawBody = Buffer.from('{"tx_ref":"IQ-1","status":"success"}');

    test('accepts a correct x-chapa-signature over the raw body', () => {
      const headers = { 'x-chapa-signature': sign(webhookSecret, rawBody) };
      expect(chapa.verifyWebhookSignature(rawBody, headers)).toBe(true);
    });

    test('accepts a signature made over the re-serialized JSON', () => {
      const spaced = Buffer.from('{ "tx_ref": "IQ-1", "status": "success" }');
      const compact = JSON.stringify(JSON.parse(spaced.toString()));
      const headers = { 'x-chapa-signature': sign(webhookSecret, compact) };
      expect(chapa.verifyWebhookSignature(spaced, headers)).toBe(true);
    });

    test('rejects a wrong secret, a tampered body and a missing header', () => {
      const wrong = { 'x-chapa-signature': sign('other-secret', rawBody) };
      expect(chapa.verifyWebhookSignature(rawBody, wrong)).toBe(false);

      const good = { 'x-chapa-signature': sign(webhookSecret, rawBody) };
      const tampered = Buffer.from('{"tx_ref":"IQ-1","status":"failed"}');
      expect(chapa.verifyWebhookSignature(tampered, good)).toBe(false);

      expect(chapa.verifyWebhookSignature(rawBody, {})).toBe(false);
      expect(chapa.verifyWebhookSignature(Buffer.alloc(0), good)).toBe(false);
    });

    test('ignores the Chapa-Signature header, which does not cover the payload', () => {
      const constantSignature = sign(webhookSecret, webhookSecret);
      expect(
        chapa.verifyWebhookSignature(rawBody, {
          'chapa-signature': constantSignature,
        }),
      ).toBe(false);
    });
  });
});
