const ETHIOPIA_COUNTRY_CODE = '+251';
const LOCAL_MOBILE_REGEX = /^[79]\d{8}$/;

/**
 * Normalizes an Ethiopian mobile number input to E.164 format (+2519XXXXXXXX or +2517XXXXXXXX).
 * Accepts: "911000001", "0911000001", "+251911000001", "251911000001", with spaces/dashes.
 * Returns normalized string or null when invalid.
 */
export function normalizeEthiopianPhone(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') {
    return null;
  }

  const cleaned = rawValue.replace(/[\s\-()]/g, '');
  if (!cleaned) {
    return null;
  }

  let nationalPart = cleaned;
  if (nationalPart.startsWith('+251')) {
    nationalPart = nationalPart.slice(4);
  } else if (nationalPart.startsWith('251')) {
    nationalPart = nationalPart.slice(3);
  } else if (nationalPart.startsWith('0')) {
    nationalPart = nationalPart.slice(1);
  }

  if (!LOCAL_MOBILE_REGEX.test(nationalPart)) {
    return null;
  }

  return `${ETHIOPIA_COUNTRY_CODE}${nationalPart}`;
}

export function isValidEthiopianPhone(rawValue) {
  return normalizeEthiopianPhone(rawValue) !== null;
}

/**
 * Formats an E.164 Ethiopian phone number for display: "+251 911 000 001".
 */
export function formatEthiopianPhoneDisplay(rawValue) {
  const normalized = normalizeEthiopianPhone(rawValue);
  if (!normalized) {
    return rawValue || '';
  }
  const national = normalized.slice(4);
  return `${ETHIOPIA_COUNTRY_CODE} ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
}

/**
 * Masks an Ethiopian phone number so PII is never displayed unnecessarily or logged.
 * Example: "+251911000001" -> "+251 9•• ••• 001".
 */
export function maskPhoneNumber(rawValue) {
  const normalized = normalizeEthiopianPhone(rawValue);
  if (!normalized) {
    return '';
  }
  const national = normalized.slice(4);
  return `${ETHIOPIA_COUNTRY_CODE} ${national.slice(0, 1)}•• ••• ${national.slice(6)}`;
}
