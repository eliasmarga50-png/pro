import { ApiError, apiRequest, isMocksEnabled } from './client';
import authMock from './mocks/auth.json';

export async function requestOtp(phone) {
  const trimmed = String(phone || '').trim();
  if (!trimmed) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      message: 'Phone number is required.',
      details: { field: 'phone' },
      status: 400,
    });
  }

  if (isMocksEnabled()) {
    return authMock.otpRequestResponse;
  }

  return apiRequest('/auth/otp/request', {
    method: 'POST',
    body: { phone: trimmed },
    skipAuth: true,
  });
}

export async function verifyOtp({ phone, code }) {
  const trimmedPhone = String(phone || '').trim();
  const trimmedCode = String(code || '').trim();

  if (!trimmedPhone || !trimmedCode) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      message: 'Phone number and OTP code are required.',
      details: null,
      status: 400,
    });
  }

  if (isMocksEnabled()) {
    if (!/^\d{6}$/.test(trimmedCode)) {
      throw new ApiError({
        code: 'INVALID_OTP',
        message: 'Enter a valid 6-digit verification code.',
        details: { field: 'code' },
        status: 400,
      });
    }
    return authMock.otpVerifyResponse;
  }

  return apiRequest('/auth/otp/verify', {
    method: 'POST',
    body: { phone: trimmedPhone, code: trimmedCode },
    skipAuth: true,
  });
}
