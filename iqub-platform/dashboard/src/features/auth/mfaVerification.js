import { ApiError } from '../../api/client';
import authMock from '../../api/mocks/auth.json';

// TODO(MFA-endpoint): Replace this mock verification with the real backend MFA endpoint once defined.
export async function verifyAdminMfaMock({ code }) {
  const cleaned = String(code || '').trim();
  if (!/^\d{6}$/.test(cleaned)) {
    throw new ApiError({
      code: 'INVALID_MFA_CODE',
      message: 'Enter a valid 6-digit MFA code.',
      details: { field: 'mfaCode' },
      status: 400,
    });
  }

  return authMock.mfaVerifyResponse;
}
