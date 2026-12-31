const crypto = require('crypto');
const { signJwt, verifyJwt, base64UrlEncode } = require('../../src/modules/auth/jwt');
const { redactPii, maskPhoneNumber } = require('../../src/modules/auth/phone');
const {
  verifyChapaWebhookSignature,
  verifyTelebirrWebhookSignature,
} = require('../../src/modules/auth/webhook-security');

describe('RB5: Security Audit, Webhook Signatures & PII Redaction', () => {
  const secret = 'security-audit-test-secret-key-32-bytes';

  test('Chapa HMAC-SHA256 webhook verification accepts valid signature and rejects forged/tampered bodies', () => {
    const rawBody = JSON.stringify({ tx_ref: 'iq-tx-100', amount: '5000', status: 'success' });
    const validSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    expect(verifyChapaWebhookSignature({ rawBody, signature: validSig, secret })).toBe(true);
    expect(verifyChapaWebhookSignature({ rawBody, signature: 'forged-sig', secret })).toBe(false);
    expect(
      verifyChapaWebhookSignature({
        rawBody: JSON.stringify({ tx_ref: 'iq-tx-100', amount: '999999', status: 'success' }),
        signature: validSig,
        secret,
      }),
    ).toBe(false);
  });

  test('Telebirr RSA-SHA256 webhook verification accepts valid signature and rejects forged callbacks', () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const rawBody = JSON.stringify({ outTradeNo: 'tb-200', totalAmount: '2500' });
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(rawBody);
    signer.end();
    const signatureBase64 = signer.sign(privateKey, 'base64');

    expect(
      verifyTelebirrWebhookSignature({
        rawBody,
        signatureBase64,
        publicKeyPem: publicKey,
      }),
    ).toBe(true);

    expect(
      verifyTelebirrWebhookSignature({
        rawBody: JSON.stringify({ outTradeNo: 'tb-200', totalAmount: '1' }),
        signatureBase64,
        publicKeyPem: publicKey,
      }),
    ).toBe(false);

    expect(
      verifyTelebirrWebhookSignature({
        rawBody,
        signatureBase64: 'invalid-base64',
        publicKeyPem: publicKey,
      }),
    ).toBe(false);
  });

  test('JWT rejects alg:none confusion and expired tokens', () => {
    const noneHeader = base64UrlEncode(JSON.stringify({ alg: 'none', typ: 'JWT' }));
    const payload = base64UrlEncode(
      JSON.stringify({ sub: 'attacker', platformRole: 'SUPER_ADMIN', exp: 9999999999 }),
    );
    expect(() => verifyJwt(`${noneHeader}.${payload}.`, secret)).toThrow(/Unsupported token algorithm/);

    const expiredToken = signJwt({ sub: 'u1', type: 'access' }, secret, { expiresInSeconds: -10 });
    expect(() => verifyJwt(expiredToken, secret)).toThrow(/Token expired/);
  });

  test('redactPii masks Ethiopian phone numbers, JWTs, OTPs, and ID numbers', () => {
    const sanitized = redactPii({
      phoneNumber: '+251911223344',
      otp: '123456',
      accessToken: 'abc.def.ghi',
      idNumber: 'FIN-123456789',
      note: 'User +251911223344 sent Bearer aaa.bbb.ccc',
    });

    expect(sanitized.phoneNumber).toBe(maskPhoneNumber('+251911223344'));
    expect(sanitized.otp).toBe('[REDACTED]');
    expect(sanitized.accessToken).toBe('[REDACTED]');
    expect(sanitized.idNumber).toBe('[REDACTED]');
    expect(sanitized.note).not.toContain('911223344');
    expect(sanitized.note).not.toContain('aaa.bbb.ccc');
  });
});
