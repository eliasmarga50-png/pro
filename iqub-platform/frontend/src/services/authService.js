import { apiRequest, configureAccessTokenGetter } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { GROUP_ROLES, KYC_STATUSES, PLATFORM_ROLES } from '../config/constants';
import { maskPhoneNumber } from '../utils/phone';
import { clearStoredSession, getStoredSession, setStoredSession } from './storageService';

/**
 * In-memory short-lived JWT access token (15m per System Design Section 8.1).
 * Never written to localStorage or sessionStorage.
 */
let inMemoryAccessToken = null;

configureAccessTokenGetter(() => inMemoryAccessToken);

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function clearSession() {
  inMemoryAccessToken = null;
  clearStoredSession();
}

export function restoreSession() {
  return getStoredSession();
}

/**
 * Requests a login/registration SMS OTP via POST /api/v1/auth/otp/request.
 * Payload field name is provisional pending backend/docs/api/ (RB1 / DN1).
 */
export async function requestOtp(phoneNumber) {
  return apiRequest(API_ENDPOINTS.AUTH_OTP_REQUEST, {
    method: 'POST',
    body: { phoneNumber },
  });
}

/**
 * Verifies the SMS OTP via POST /api/v1/auth/otp/verify.
 * Does not hardcode OTP values or simulate authentication.
 */
export async function verifyOtp(phoneNumber, otp) {
  const response = await apiRequest(API_ENDPOINTS.AUTH_OTP_VERIFY, {
    method: 'POST',
    body: { phoneNumber, otp },
  });

  const payload = response && response.data ? response.data : response || {};
  const token = payload.accessToken || payload.token || null;
  if (token) {
    inMemoryAccessToken = token;
  }

  const rawUser = payload.user || {};
  const user = {
    id: rawUser.id || rawUser._id || null,
    fullName: rawUser.fullName || '',
    phoneMasked: rawUser.phoneMasked || maskPhoneNumber(rawUser.phoneNumber || phoneNumber),
    platformRole: rawUser.platformRole || PLATFORM_ROLES.USER,
    groupRole: rawUser.groupRole || GROUP_ROLES.MEMBER,
    kycStatus: rawUser.kycStatus || KYC_STATUSES.NONE,
    kycRejectionReason: rawUser.kycRejectionReason || '',
  };

  setStoredSession({ user });
  return { user, hasAccessToken: Boolean(token) };
}

/**
 * Submits identity documents via multipart FormData to POST /api/v1/auth/kyc.
 * Provisional field names (fullName, documentType, idNumber, document) pending RB3 / DN1 contract.
 */
export async function submitKyc({ fullName, documentType, idNumber, file }) {
  const formData = new FormData();
  formData.append('fullName', fullName.trim());
  formData.append('documentType', documentType);
  formData.append('idNumber', idNumber.trim());
  formData.append('document', file);

  const response = await apiRequest(API_ENDPOINTS.AUTH_KYC, {
    method: 'POST',
    body: formData,
    auth: true,
  });

  const payload = response && response.data ? response.data : response || {};
  const nextStatus = payload.kycStatus || KYC_STATUSES.PENDING;

  const existing = getStoredSession();
  if (existing && existing.user) {
    setStoredSession({
      user: {
        ...existing.user,
        fullName: fullName.trim(),
        kycStatus: nextStatus,
        kycRejectionReason: '',
      },
    });
  }

  return {
    kycStatus: nextStatus,
    message: payload.message || '',
  };
}
