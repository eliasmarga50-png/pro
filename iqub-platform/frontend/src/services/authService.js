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

function normalizeUserPayload(rawUser = {}, fallbackPhone = '') {
  return {
    id: rawUser.id || rawUser._id || null,
    fullName: rawUser.fullName || '',
    phoneMasked: rawUser.phoneMasked || maskPhoneNumber(rawUser.phoneNumber || fallbackPhone),
    platformRole: rawUser.platformRole || PLATFORM_ROLES.USER,
    groupRole: rawUser.groupRole || GROUP_ROLES.MEMBER,
    kycStatus: rawUser.kycStatus || KYC_STATUSES.NONE,
    kycRejectionReason: rawUser.kycRejectionReason || '',
  };
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new window.FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Unable to read selected file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Requests a login/registration SMS OTP via POST /api/v1/auth/otp/request.
 */
export async function requestOtp(phoneNumber) {
  return apiRequest(API_ENDPOINTS.AUTH_OTP_REQUEST, {
    method: 'POST',
    body: { phoneNumber },
  });
}

/**
 * Verifies the SMS OTP via POST /api/v1/auth/otp/verify.
 * Backend creates a new USER account automatically when the phone is new
 * (optionally using fullName) or returns the existing account when already registered.
 * Never hardcodes OTP values or simulates authentication.
 */
export async function verifyOtp(phoneNumber, otp, fullName = '') {
  const body = { phoneNumber, otp };
  const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
  if (trimmedName) {
    body.fullName = trimmedName;
  }

  const response = await apiRequest(API_ENDPOINTS.AUTH_OTP_VERIFY, {
    method: 'POST',
    body,
  });

  const payload = response && response.data ? response.data : response || {};
  const token = payload.accessToken || payload.token || null;
  if (token) {
    inMemoryAccessToken = token;
  }

  const user = normalizeUserPayload(payload.user, phoneNumber);
  setStoredSession({ user });
  return { user, hasAccessToken: Boolean(token) };
}

/**
 * Refreshes the short-lived in-memory JWT access token using the backend's
 * 7-day httpOnly refresh cookie (POST /api/v1/auth/refresh).
 */
export async function refreshSession() {
  const response = await apiRequest(API_ENDPOINTS.AUTH_REFRESH, {
    method: 'POST',
  });

  const payload = response && response.data ? response.data : response || {};
  const token = payload.accessToken || payload.token || null;
  if (token) {
    inMemoryAccessToken = token;
  }

  const user = normalizeUserPayload(payload.user);
  setStoredSession({ user });
  return { user, hasAccessToken: Boolean(token) };
}

/**
 * Revokes the backend refresh cookie (POST /api/v1/auth/logout) and clears local state.
 */
export async function logoutSession() {
  try {
    await apiRequest(API_ENDPOINTS.AUTH_LOGOUT, {
      method: 'POST',
    });
  } catch {
    // Still clear local session even if backend is unreachable or cookie already expired.
  } finally {
    clearSession();
  }
}

/**
 * Submits identity documents as JSON to POST /api/v1/auth/kyc matching
 * backend/src/modules/kyc/kyc.routes.js:
 * { fullName, documentType, idNumber, documentBase64, mimeType }.
 */
export async function submitKyc({ fullName, documentType, idNumber, file }) {
  const documentBase64 = await fileToBase64(file);

  const response = await apiRequest(API_ENDPOINTS.AUTH_KYC, {
    method: 'POST',
    body: {
      fullName: fullName.trim(),
      documentType,
      idNumber: idNumber.trim(),
      documentBase64,
      mimeType: file.type,
    },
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
