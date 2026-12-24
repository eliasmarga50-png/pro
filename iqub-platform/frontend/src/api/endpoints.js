/**
 * Documented centralized backend API paths (relative to VITE_API_BASE_URL, /api/v1).
 * Source: System Design & Architecture Section 8.2.
 *
 * NOTE: Admin endpoints (/api/v1/admin/*) belong exclusively to dashboard/ and
 * must never be referenced from frontend/.
 * Token refresh/logout endpoint paths are not yet listed in Section 8.2 and will
 * be added once published in backend/docs/api/ (DN1 / RB1).
 */
export const API_ENDPOINTS = {
  HEALTH: '/health',
  AUTH_OTP_REQUEST: '/auth/otp/request',
  AUTH_OTP_VERIFY: '/auth/otp/verify',
  AUTH_KYC: '/auth/kyc',
};
