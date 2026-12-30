import { DEFAULT_COUNTRY_CODE, SUPPORTED_COUNTRIES } from '../config/constants';

export function getCountryConfig(countryCode = DEFAULT_COUNTRY_CODE) {
  return (
    SUPPORTED_COUNTRIES.find((country) => country.code === countryCode) || SUPPORTED_COUNTRIES[0]
  );
}

export function getCountryByPhone(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') {
    return getCountryConfig(DEFAULT_COUNTRY_CODE);
  }
  const cleaned = rawValue.replace(/[\s\-()]/g, '');
  const matched = SUPPORTED_COUNTRIES.find(
    (country) => cleaned.startsWith(country.dialCode) || cleaned.startsWith(country.dialDigits)
  );
  return matched || getCountryConfig(DEFAULT_COUNTRY_CODE);
}

/**
 * Strips non-digits, removes accidental repeated country codes (e.g., "+251" or "251")
 * and leading trunk "0" so users enter clean local mobile digits only.
 */
export function sanitizeLocalPhoneInput(rawValue, countryCode = DEFAULT_COUNTRY_CODE) {
  if (rawValue === null || rawValue === undefined) {
    return '';
  }

  const country = getCountryConfig(countryCode);
  let digits = String(rawValue).replace(/\D/g, '');

  // Strip repeated country calling code if pasted or typed after the selector.
  while (digits.startsWith(country.dialDigits) && digits.length > country.minLength) {
    digits = digits.slice(country.dialDigits.length);
  }

  // Strip trunk leading zero (e.g., "09..." -> "9...").
  while (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits.slice(0, country.maxLength);
}

/**
 * Normalizes a local or E.164 phone number for the selected country (ET +251 or BI +257).
 * Returns E.164 string (e.g., "+251911234567" or "+25779123456") or null when invalid.
 */
export function normalizePhoneNumber(rawValue, countryCode = DEFAULT_COUNTRY_CODE) {
  if (!rawValue || typeof rawValue !== 'string') {
    return null;
  }

  const country = getCountryConfig(countryCode);
  const cleaned = rawValue.replace(/[\s\-()]/g, '');
  if (!cleaned) {
    return null;
  }

  // Reject an explicit mismatched country code (e.g., typing +257 while ET +251 is selected).
  if (cleaned.startsWith('+')) {
    const hasMatchingCode = cleaned.startsWith(country.dialCode);
    if (!hasMatchingCode) {
      return null;
    }
  }

  let nationalPart = cleaned;
  if (nationalPart.startsWith(country.dialCode)) {
    nationalPart = nationalPart.slice(country.dialCode.length);
  } else if (
    nationalPart.startsWith(country.dialDigits) &&
    nationalPart.length > country.maxLength
  ) {
    nationalPart = nationalPart.slice(country.dialDigits.length);
  } else if (nationalPart.startsWith('0')) {
    nationalPart = nationalPart.slice(1);
  }

  if (!country.localPattern.test(nationalPart)) {
    return null;
  }

  return `${country.dialCode}${nationalPart}`;
}

export function normalizeEthiopianPhone(rawValue) {
  return normalizePhoneNumber(rawValue, 'ET');
}

export function isValidEthiopianPhone(rawValue) {
  return normalizeEthiopianPhone(rawValue) !== null;
}

/**
 * Formats local digits visually for readability while typing.
 * Ethiopia (9 digits): "911 234 567"
 * Burundi (8–9 digits): "79 123 456" / "791 234 567"
 */
export function formatLocalPhoneInput(rawDigits, countryCode = DEFAULT_COUNTRY_CODE) {
  const digits = sanitizeLocalPhoneInput(rawDigits, countryCode);
  if (!digits) {
    return '';
  }

  if (countryCode === 'BI' && digits.length <= 8) {
    const p1 = digits.slice(0, 2);
    const p2 = digits.slice(2, 5);
    const p3 = digits.slice(5, 8);
    return [p1, p2, p3].filter(Boolean).join(' ');
  }

  const p1 = digits.slice(0, 3);
  const p2 = digits.slice(3, 6);
  const p3 = digits.slice(6, 9);
  return [p1, p2, p3].filter(Boolean).join(' ');
}

/**
 * Formats a full E.164 phone number for display.
 * Example: "+251911234567" -> "+251 911 234 567".
 */
export function formatPhoneDisplay(rawValue, countryCode) {
  const inferredCountry = countryCode ? getCountryConfig(countryCode) : getCountryByPhone(rawValue);
  const normalized = normalizePhoneNumber(rawValue, inferredCountry.code);
  if (!normalized) {
    return rawValue || '';
  }
  const national = normalized.slice(inferredCountry.dialCode.length);
  return `${inferredCountry.dialCode} ${formatLocalPhoneInput(national, inferredCountry.code)}`;
}

export function formatEthiopianPhoneDisplay(rawValue) {
  return formatPhoneDisplay(rawValue, 'ET');
}

/**
 * Masks a supported phone number so PII is never displayed unnecessarily or logged.
 * Example: "+251911000001" -> "+251 9•• ••• 001", "+25779123456" -> "+257 7• ••• 456".
 */
export function maskPhoneNumber(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') {
    return '';
  }
  const country = getCountryByPhone(rawValue);
  const normalized = normalizePhoneNumber(rawValue, country.code);
  if (!normalized) {
    return '';
  }
  const national = normalized.slice(country.dialCode.length);
  const lastThree = national.slice(-3);
  const firstDigit = national.slice(0, 1);
  return `${country.dialCode} ${firstDigit}•• ••• ${lastThree}`;
}
