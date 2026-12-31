const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function deriveKey(rawKey) {
  if (!rawKey) {
    throw new Error('Encryption key is required');
  }
  if (Buffer.isBuffer(rawKey) && rawKey.length === 32) {
    return rawKey;
  }
  return crypto.createHash('sha256').update(String(rawKey)).digest();
}

function encryptBuffer(plainBuffer, rawKey) {
  const key = deriveKey(rawKey);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]);
}

function decryptBuffer(encryptedPayload, rawKey) {
  if (!Buffer.isBuffer(encryptedPayload) || encryptedPayload.length <= IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error('Invalid encrypted payload');
  }
  const key = deriveKey(rawKey);
  const iv = encryptedPayload.subarray(0, IV_LENGTH);
  const authTag = encryptedPayload.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = encryptedPayload.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function encryptText(plainText, rawKey) {
  const encrypted = encryptBuffer(Buffer.from(String(plainText), 'utf8'), rawKey);
  return encrypted.toString('base64');
}

function decryptText(base64Payload, rawKey) {
  const decrypted = decryptBuffer(Buffer.from(String(base64Payload), 'base64'), rawKey);
  return decrypted.toString('utf8');
}

module.exports = {
  encryptBuffer,
  decryptBuffer,
  encryptText,
  decryptText,
};
