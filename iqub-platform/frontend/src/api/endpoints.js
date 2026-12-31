/**
 * Documented and mounted backend API paths (relative to VITE_API_BASE_URL, /api/v1).
 * Verified against backend/src/modules/auth/auth.routes.js and kyc.routes.js.
 *
 * NOTE: Admin endpoints (/api/v1/admin/*) belong exclusively to dashboard/ and
 * must never be referenced from frontend/.
 */
export const API_ENDPOINTS = {
  HEALTH: '/health',
  AUTH_OTP_REQUEST: '/auth/otp/request',
  AUTH_OTP_VERIFY: '/auth/otp/verify',
  AUTH_REFRESH: '/auth/refresh',
  AUTH_LOGOUT: '/auth/logout',
  AUTH_KYC: '/auth/kyc',
};
