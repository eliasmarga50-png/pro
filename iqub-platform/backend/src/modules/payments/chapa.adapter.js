const crypto = require('node:crypto');

class ChapaError extends Error {
  constructor(message, { status = null, body = null } = {}) {
    super(message);
    this.name = 'ChapaError';
    this.status = status;
    this.body = body;
  }
}

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function safeEqualHex(a, b) {
  const left = Buffer.from(String(a), 'utf8');
  const right = Buffer.from(String(b), 'utf8');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

class ChapaAdapter {
  constructor({
    secretKey,
    webhookSecret,
    baseUrl = 'https://api.chapa.co/v1',
    fetchImpl = globalThis.fetch,
    timeoutMs = 10000,
  } = {}) {
    if (!secretKey) {
      throw new Error('ChapaAdapter requires a secretKey');
    }

    this.secretKey = secretKey;
    this.webhookSecret = webhookSecret || secretKey;
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  async request(method, path, body) {
    let response;

    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      throw new ChapaError(`Chapa request failed: ${err.message}`);
    }

    let json = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }

    return { ok: response.ok, status: response.status, json };
  }

  /**
   * Creates a hosted checkout session. `txRef` is our idempotency key and is
   * stored on the contribution as `providerRef` before this call is made.
   */
  async initializeTransaction({ amountETB, txRef, returnUrl, customer = {} }) {
    const payload = {
      amount: String(amountETB),
      currency: 'ETB',
      tx_ref: txRef,
      return_url: returnUrl,
      first_name: customer.firstName,
      last_name: customer.lastName,
      email: customer.email,
      phone_number: customer.phoneNumber,
      customization: {
        title: 'Iqub payment',
        description: 'Iqub cycle contribution',
      },
    };

    const { ok, status, json } = await this.request(
      'POST',
      '/transaction/initialize',
      payload,
    );

    const checkoutUrl = json && json.data && json.data.checkout_url;

    if (!ok || !json || json.status !== 'success' || !checkoutUrl) {
      throw new ChapaError(
        (json && json.message) || 'Chapa could not start the payment',
        { status, body: json },
      );
    }

    return { checkoutUrl, txRef };
  }

  /**
   * Asks Chapa for the real state of a transaction. Always call this before
   * crediting the ledger, even after a signed webhook.
   * Returns { status: SUCCESS | PENDING | FAILED | NOT_FOUND, amountETB, currency, txRef }.
   */
  async verifyTransaction(txRef) {
    const { ok, status, json } = await this.request(
      'GET',
      `/transaction/verify/${encodeURIComponent(txRef)}`,
    );

    if (!ok) {
      const message = (json && json.message) || '';
      if (status === 404 || /not found/i.test(message)) {
        return { status: 'NOT_FOUND', txRef };
      }
      throw new ChapaError(message || 'Chapa verification failed', {
        status,
        body: json,
      });
    }

    const data = (json && json.data) || {};
    const providerStatus = String(data.status || '').toLowerCase();
    let normalized = 'FAILED';

    if (providerStatus === 'success') {
      normalized = 'SUCCESS';
    } else if (providerStatus === 'pending') {
      normalized = 'PENDING';
    }

    return {
      status: normalized,
      amountETB: toNumber(data.amount),
      currency: data.currency || null,
      txRef: data.tx_ref || txRef,
    };
  }

  /**
   * Chapa signs the raw body with HMAC-SHA256 and sends it in x-chapa-signature.
   * The other header (Chapa-Signature) signs the secret itself, so it proves
   * nothing about the payload and is deliberately ignored.
   */
  verifyWebhookSignature(rawBody, headers = {}) {
    const received = headers['x-chapa-signature'];

    if (!received || !Buffer.isBuffer(rawBody) || rawBody.length === 0) {
      return false;
    }

    const candidates = [rawBody];

    try {
      candidates.push(
        Buffer.from(JSON.stringify(JSON.parse(rawBody.toString('utf8')))),
      );
    } catch {
      // Not JSON: the raw body check above is the only candidate.
    }

    return candidates.some((candidate) => {
      const expected = crypto
        .createHmac('sha256', this.webhookSecret)
        .update(candidate)
        .digest('hex');
      return safeEqualHex(expected, String(received).trim().toLowerCase());
    });
  }
}

module.exports = {
  ChapaAdapter,
  ChapaError,
};
