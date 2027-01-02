const REFRESH_COOKIE_NAME = 'iq_refresh_token';
const DEFAULT_REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return cookies;
  }

  for (const part of cookieHeader.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = value;
    }
  }

  return cookies;
}

function buildCookieHeader(name, value, options = {}) {
  const segments = [`${name}=${encodeURIComponent(value)}`];

  if (options.maxAgeSeconds !== undefined) {
    segments.push(`Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`);
  }
  segments.push(`Path=${options.path || '/'}`);
  if (options.httpOnly !== false) {
    segments.push('HttpOnly');
  }
  if (options.sameSite) {
    segments.push(`SameSite=${options.sameSite}`);
  }
  if (options.secure) {
    segments.push('Secure');
  }

  return segments.join('; ');
}

function setRefreshCookie(res, token, options = {}) {
  const isProd = (options.nodeEnv || process.env.NODE_ENV) === 'production';
  const maxAgeSeconds = options.maxAgeSeconds ?? Math.floor(DEFAULT_REFRESH_MAX_AGE_MS / 1000);
  const header = buildCookieHeader(REFRESH_COOKIE_NAME, token, {
    maxAgeSeconds,
    httpOnly: true,
    sameSite: options.sameSite || (isProd ? 'None' : 'Lax'),
    secure: isProd,
    path: '/api/v1/auth',
  });
  res.append('Set-Cookie', header);
}

function clearRefreshCookie(res, options = {}) {
  const isProd = (options.nodeEnv || process.env.NODE_ENV) === 'production';
  const header = buildCookieHeader(REFRESH_COOKIE_NAME, '', {
    maxAgeSeconds: 0,
    httpOnly: true,
    sameSite: options.sameSite || (isProd ? 'None' : 'Lax'),
    secure: isProd,
    path: '/api/v1/auth',
  });
  res.append('Set-Cookie', header);
}

module.exports = {
  REFRESH_COOKIE_NAME,
  parseCookies,
  buildCookieHeader,
  setRefreshCookie,
  clearRefreshCookie,
};
