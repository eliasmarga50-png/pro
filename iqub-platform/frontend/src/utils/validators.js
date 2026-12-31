import { DEFAULT_COUNTRY_CODE, KYC_UPLOAD_CONSTRAINTS, OTP_CONFIG } from '../config/constants';
import { getCountryConfig, normalizePhoneNumber } from './phone';

const NUMERIC_ONLY_REGEX = /^\d+$/;

export function validatePhoneInput(rawValue, countryCode = DEFAULT_COUNTRY_CODE) {
  const country = getCountryConfig(countryCode);
  if (!rawValue || !String(rawValue).trim()) {
    return { isValid: false, errorKey: 'auth.errors.phoneRequired', normalized: null };
  }
  const normalized = normalizePhoneNumber(String(rawValue), country.code);
  if (!normalized) {
    return { isValid: false, errorKey: country.errorKey, normalized: null };
  }
  return { isValid: true, errorKey: null, normalized };
}

export function validateFullName(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) {
    return { isValid: false, errorKey: 'auth.errors.fullNameRequired', value: '' };
  }
  if (trimmed.length < 2) {
    return { isValid: false, errorKey: 'auth.errors.fullNameTooShort', value: trimmed };
  }
  if (trimmed.length > 120) {
    return { isValid: false, errorKey: 'auth.errors.fullNameTooLong', value: trimmed };
  }
  return { isValid: true, errorKey: null, value: trimmed };
}

export function validateOtpCode(rawCode, requiredLength = OTP_CONFIG.LENGTH) {
  const code = String(rawCode || '').trim();
  if (!code) {
    return { isValid: false, errorKey: 'auth.errors.otpRequired' };
  }
  if (!NUMERIC_ONLY_REGEX.test(code) || code.length !== requiredLength) {
    return { isValid: false, errorKey: 'auth.errors.otpIncomplete' };
  }
  return { isValid: true, errorKey: null };
}

/**
 * Validates identity document file constraints.
 * Note: Accepted MIME types and 5 MB max size are provisional frontend defaults
 * pending finalization in backend/docs/api/ (DN1 / RB3).
 */
export function validateKycFile(file) {
  if (!file) {
    return { isValid: false, errorKey: 'kyc.errors.fileRequired' };
  }
  if (!KYC_UPLOAD_CONSTRAINTS.ACCEPTED_MIME_TYPES.includes(file.type)) {
    return { isValid: false, errorKey: 'kyc.errors.fileType' };
  }
  if (file.size > KYC_UPLOAD_CONSTRAINTS.MAX_FILE_SIZE_BYTES) {
    return { isValid: false, errorKey: 'kyc.errors.fileSize' };
  }
  return { isValid: true, errorKey: null };
}

export function validateKycForm({ fullName, idNumber, file }) {
  const errors = {};

  if (!fullName || !String(fullName).trim()) {
    errors.fullName = 'kyc.errors.fullNameRequired';
  }

  if (!idNumber || !String(idNumber).trim()) {
    errors.idNumber = 'kyc.errors.idNumberRequired';
  }

  const fileCheck = validateKycFile(file);
  if (!fileCheck.isValid) {
    errors.file = fileCheck.errorKey;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
