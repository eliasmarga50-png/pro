const crypto = require('crypto');

const DEFAULT_ISSUER = 'iqub-platform-api';
const DEFAULT_ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const DEFAULT_REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

function base64UrlEncode(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buffer.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + padding, 'base64').toString('utf8');
}

function signHmac(data, secret) {
  return base64UrlEncode(crypto.createHmac('sha256', secret).update(data).digest());
}

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function signJwt(payload, secret, options = {}) {
  if (!secret || String(secret).length < 16) {
    throw new Error('JWT secret must be at least 16 characters');
  }

  const now = Math.floor(Date.now() / 1000);
  const expiresIn = options.expiresInSeconds ?? DEFAULT_ACCESS_TTL_SECONDS;
  const issuer = options.issuer || DEFAULT_ISSUER;

  const header = { alg: 'HS256', typ: 'JWT' };
  const fullPayload = {
    ...payload,
    iss: issuer,
    iat: now,
    exp: now + expiresIn,
    jti: payload.jti || crypto.randomUUID(),
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = signHmac(signingInput, secret);

  return `${signingInput}.${signature}`;
}

function verifyJwt(token, secret, options = {}) {
  if (!token || typeof token !== 'string') {
    const err = new Error('Missing token');
    err.code = 'TOKEN_MISSING';
    throw err;
  }

  if (!secret) {
    const err = new Error('JWT secret is not configured');
    err.code = 'JWT_CONFIG_ERROR';
    throw err;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    const err = new Error('Malformed token');
    err.code = 'TOKEN_INVALID';
    throw err;
  }

  const [encodedHeader, encodedPayload, signature] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(base64UrlDecode(encodedHeader));
    payload = JSON.parse(base64UrlDecode(encodedPayload));
  } catch {
    const err = new Error('Invalid token encoding');
    err.code = 'TOKEN_INVALID';
    throw err;
  }

  if (header.alg !== 'HS256' || header.typ !== 'JWT') {
    const err = new Error('Unsupported token algorithm');
    err.code = 'TOKEN_INVALID';
    throw err;
  }

  const expectedSignature = signHmac(`${encodedHeader}.${encodedPayload}`, secret);
  if (!safeCompare(signature, expectedSignature)) {
    const err = new Error('Invalid token signature');
    err.code = 'TOKEN_INVALID';
    throw err;
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= now) {
    const err = new Error('Token expired');
    err.code = 'TOKEN_EXPIRED';
    throw err;
  }

  const expectedIssuer = options.issuer || DEFAULT_ISSUER;
  if (payload.iss !== expectedIssuer) {
    const err = new Error('Invalid token issuer');
    err.code = 'TOKEN_INVALID';
    throw err;
  }

  if (options.expectedType && payload.type !== options.expectedType) {
    const err = new Error('Invalid token type');
    err.code = 'TOKEN_INVALID';
    throw err;
  }

  return payload;
}

function issueTokenPair(user, secrets, options = {}) {
  const accessTtl = options.accessTtlSeconds ?? DEFAULT_ACCESS_TTL_SECONDS;
  const refreshTtl = options.refreshTtlSeconds ?? DEFAULT_REFRESH_TTL_SECONDS;
  const mfaVerified = Boolean(options.mfaVerified);

  const baseClaims = {
    sub: String(user.id || user._id),
    platformRole: user.platformRole || 'USER',
    kycStatus: user.kycStatus || 'NONE',
    mfaVerified,
  };

  const accessToken = signJwt({ ...baseClaims, type: 'access' }, secrets.accessSecret, {
    expiresInSeconds: accessTtl,
  });
  const refreshToken = signJwt({ ...baseClaims, type: 'refresh' }, secrets.refreshSecret, {
    expiresInSeconds: refreshTtl,
  });

  return {
    accessToken,
    refreshToken,
    accessTokenExpiresIn: accessTtl,
    refreshTokenExpiresIn: refreshTtl,
  };
}

module.exports = {
  DEFAULT_ACCESS_TTL_SECONDS,
  DEFAULT_REFRESH_TTL_SECONDS,
  DEFAULT_ISSUER,
  base64UrlEncode,
  base64UrlDecode,
  safeCompare,
  signJwt,
  verifyJwt,
  issueTokenPair,
};
