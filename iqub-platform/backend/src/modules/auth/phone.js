const ETHIOPIAN_PHONE_REGEX = /^\+251[79]\d{8}$/;

function normalizeEthiopianPhone(rawPhone) {
  const cleaned = String(rawPhone || '')
    .trim()
    .replace(/[\s\-()]/g, '');

  if (ETHIOPIAN_PHONE_REGEX.test(cleaned)) {
    return cleaned;
  }
  if (/^251[79]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^0[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned.slice(1)}`;
  }
  if (/^[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned}`;
  }
  return null;
}

function maskPhoneNumber(phone) {
  const normalized = normalizeEthiopianPhone(phone) || String(phone || '').trim();
  if (normalized.length <= 6) {
    return '****';
  }
  return `${normalized.slice(0, 6)}****${normalized.slice(-2)}`;
}

function maskDocumentNumber(docNumber) {
  const cleaned = String(docNumber || '').trim();
  if (cleaned.length <= 4) {
    return '****';
  }
  return `${'*'.repeat(Math.max(4, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

function redactPii(input) {
  if (input === null || input === undefined) {
    return input;
  }
  if (typeof input === 'string') {
    return input
      .replace(/\+?251[79]\d{8}/g, (match) => maskPhoneNumber(match))
      .replace(/Bearer\s+[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi, 'Bearer [REDACTED]');
  }
  if (Array.isArray(input)) {
    return input.map(redactPii);
  }
  if (typeof input === 'object') {
    const output = {};
    const sensitiveKeys = new Set([
      'password',
      'token',
      'accesstoken',
      'refreshtoken',
      'otp',
      'code',
      'secret',
      'authorization',
      'cookie',
      'idnumber',
      'documentnumber',
      'rawdocument',
    ]);
    for (const [key, value] of Object.entries(input)) {
      if (sensitiveKeys.has(key.toLowerCase())) {
        output[key] = '[REDACTED]';
      } else if (key.toLowerCase().includes('phone')) {
        output[key] = typeof value === 'string' ? maskPhoneNumber(value) : '[REDACTED]';
      } else {
        output[key] = redactPii(value);
      }
    }
    return output;
  }
  return input;
}

module.exports = {
  ETHIOPIAN_PHONE_REGEX,
  normalizeEthiopianPhone,
  maskPhoneNumber,
  maskDocumentNumber,
  redactPii,
};
