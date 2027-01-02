const crypto = require('crypto');
const { encryptBuffer, decryptBuffer } = require('./encryption');
const { base64UrlEncode, base64UrlDecode, safeCompare } = require('../modules/auth/jwt');

const DEFAULT_SIGNED_URL_TTL_SECONDS = 5 * 60; // 5 minutes
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB

function createEncryptedStorage({ encryptionKey, signingSecret, signedUrlBasePath = '/api/v1/kyc/documents' }) {
  const objects = new Map();

  function signDocumentToken(objectKey, expiresInSeconds = DEFAULT_SIGNED_URL_TTL_SECONDS) {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = base64UrlEncode(JSON.stringify({ key: objectKey, exp }));
    const sig = base64UrlEncode(
      crypto.createHmac('sha256', signingSecret).update(payload).digest(),
    );
    return `${payload}.${sig}`;
  }

  function verifyDocumentToken(token) {
    if (!token || typeof token !== 'string') {
      throw new Error('Missing document token');
    }
    const parts = token.split('.');
    if (parts.length !== 2) {
      throw new Error('Malformed document token');
    }
    const [payload, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', signingSecret).update(payload).digest(),
    );
    if (!safeCompare(sig, expectedSig)) {
      throw new Error('Invalid document signature');
    }

    const decoded = JSON.parse(base64UrlDecode(payload));
    if (typeof decoded.exp !== 'number' || decoded.exp <= Math.floor(Date.now() / 1000)) {
      const err = new Error('Signed document URL has expired');
      err.code = 'SIGNED_URL_EXPIRED';
      throw err;
    }

    return decoded;
  }

  async function putEncryptedDocument({ buffer, mimeType, ownerId }) {
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      const err = new Error('Unsupported document type. Allowed: JPEG, PNG, WEBP, PDF.');
      err.code = 'UNSUPPORTED_MEDIA_TYPE';
      err.statusCode = 415;
      throw err;
    }
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      const err = new Error('Document file is empty');
      err.code = 'VALIDATION_ERROR';
      err.statusCode = 400;
      throw err;
    }
    if (buffer.length > MAX_DOCUMENT_BYTES) {
      const err = new Error('Document exceeds maximum allowed size of 5 MB');
      err.code = 'FILE_TOO_LARGE';
      err.statusCode = 413;
      throw err;
    }

    const objectKey = `kyc/${ownerId}/${crypto.randomUUID()}.enc`;
    const encrypted = encryptBuffer(buffer, encryptionKey);

    objects.set(objectKey, {
      ciphertext: encrypted,
      mimeType,
      sizeBytes: buffer.length,
      uploadedAt: new Date().toISOString(),
    });

    return {
      objectKey,
      mimeType,
      sizeBytes: buffer.length,
    };
  }

  function createSignedUrl(objectKey, ttlSeconds = DEFAULT_SIGNED_URL_TTL_SECONDS) {
    const token = signDocumentToken(objectKey, ttlSeconds);
    return {
      url: `${signedUrlBasePath}/${token}`,
      token,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    };
  }

  async function getDecryptedDocumentByToken(token) {
    const decoded = verifyDocumentToken(token);
    const stored = objects.get(decoded.key);
    if (!stored) {
      const err = new Error('Document not found');
      err.code = 'DOCUMENT_NOT_FOUND';
      err.statusCode = 404;
      throw err;
    }
    const plaintext = decryptBuffer(stored.ciphertext, encryptionKey);
    return {
      buffer: plaintext,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
    };
  }

  function hasObject(objectKey) {
    return objects.has(objectKey);
  }

  function getRawEncryptedObject(objectKey) {
    return objects.get(objectKey) || null;
  }

  return {
    putEncryptedDocument,
    createSignedUrl,
    getDecryptedDocumentByToken,
    verifyDocumentToken,
    hasObject,
    getRawEncryptedObject,
  };
}

module.exports = {
  DEFAULT_SIGNED_URL_TTL_SECONDS,
  ALLOWED_MIME_TYPES,
  MAX_DOCUMENT_BYTES,
  createEncryptedStorage,
};
