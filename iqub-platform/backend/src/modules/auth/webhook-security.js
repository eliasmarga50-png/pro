const crypto = require('crypto');

/**
 * Verifies Chapa webhook signature using HMAC-SHA256 and constant-time comparison.
 * Prevents forged payment confirmation webhooks and timing side-channel attacks.
 */
function verifyChapaWebhookSignature({ rawBody, signature, secret }) {
  if (!secret || !signature || rawBody === undefined || rawBody === null) {
    return false;
  }

  const bodyBuffer = Buffer.isBuffer(rawBody)
    ? rawBody
    : Buffer.from(typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody), 'utf8');

  const expectedHex = crypto.createHmac('sha256', secret).update(bodyBuffer).digest('hex');
  const provided = Buffer.from(String(signature).trim(), 'utf8');
  const expected = Buffer.from(expectedHex, 'utf8');

  if (provided.length !== expected.length) {
    return false;
  }

  return crypto.timingSafeEqual(provided, expected);
}

/**
 * Verifies Telebirr webhook callback signature using RSA-SHA256.
 * Rejects tampered payloads or forged callbacks missing a valid provider signature.
 */
function verifyTelebirrWebhookSignature({ rawBody, signatureBase64, publicKeyPem }) {
  if (!publicKeyPem || !signatureBase64 || rawBody === undefined || rawBody === null) {
    return false;
  }

  try {
    const bodyBuffer = Buffer.isBuffer(rawBody)
      ? rawBody
      : Buffer.from(typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody), 'utf8');
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(bodyBuffer);
    verifier.end();
    return verifier.verify(publicKeyPem, Buffer.from(String(signatureBase64).trim(), 'base64'));
  } catch {
    return false;
  }
}

module.exports = {
  verifyChapaWebhookSignature,
  verifyTelebirrWebhookSignature,
};
