const crypto = require('crypto');
const { AppError } = require('../../shared/errors');
const { maskPhoneNumber } = require('./phone');
const {
  OTP_TTL_SECONDS,
  OTP_MAX_ATTEMPTS,
  hashOtp,
  generateOtpCode,
} = require('./otp.store');
const {
  issueTokenPair,
  verifyJwt,
  safeCompare,
  DEFAULT_REFRESH_TTL_SECONDS,
} = require('./jwt');

function sanitizeUser(user) {
  return {
    id: String(user.id || user._id),
    fullName: user.fullName || '',
    phoneMasked: maskPhoneNumber(user.phoneNumber),
    platformRole: user.platformRole || 'USER',
    kycStatus: user.kycStatus || 'NONE',
    kycRejectionReason: user.kycRejectionReason || '',
    mfaEnabled: Boolean(user.mfaEnabled),
  };
}

function createAuthService({ userRepository, otpStore, smsProvider, jwtSecrets, nodeEnv }) {
  const isLocalLike = (nodeEnv || process.env.NODE_ENV) !== 'production';

  async function requestOtp(phoneNumber) {
    const otp = generateOtpCode();
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = hashOtp(otp, salt);

    await otpStore.saveOtp(
      phoneNumber,
      {
        otpHash,
        salt,
        attempts: 0,
      },
      OTP_TTL_SECONDS,
    );

    const message = `Your Digital Iqub verification code is ${otp}. It expires in 5 minutes.`;
    await smsProvider.sendSms({ to: phoneNumber, message });

    const response = {
      message: 'OTP sent successfully',
      phoneMasked: maskPhoneNumber(phoneNumber),
      expiresInSeconds: OTP_TTL_SECONDS,
    };

    if (isLocalLike && smsProvider.sentMessages) {
      response.devOtpPreview = otp;
    }

    return response;
  }

  async function verifyOtp({ phoneNumber, otp, fullName }) {
    const record = await otpStore.getOtp(phoneNumber);
    if (!record) {
      throw new AppError(401, 'OTP_EXPIRED', 'OTP has expired or was not requested');
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await otpStore.deleteOtp(phoneNumber);
      throw new AppError(
        429,
        'OTP_MAX_ATTEMPTS',
        'Maximum OTP verification attempts exceeded. Request a new code.',
      );
    }

    const candidateHash = hashOtp(otp, record.salt);
    if (!safeCompare(candidateHash, record.otpHash)) {
      await otpStore.saveOtp(
        phoneNumber,
        {
          ...record,
          attempts: record.attempts + 1,
        },
        OTP_TTL_SECONDS,
      );
      throw new AppError(401, 'INVALID_OTP', 'Invalid verification code');
    }

    // Consume OTP immediately to prevent replay attacks.
    await otpStore.deleteOtp(phoneNumber);

    let user = await userRepository.findByPhone(phoneNumber);
    if (!user) {
      user = await userRepository.create({
        phoneNumber,
        fullName: fullName || '',
        platformRole: 'USER',
        kycStatus: 'NONE',
      });
    } else if (!user.isActive) {
      throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated');
    }

    const requiresMfa = user.platformRole === 'SUPER_ADMIN' && Boolean(user.mfaEnabled);
    const tokens = issueTokenPair(user, jwtSecrets, {
      mfaVerified: !requiresMfa && user.platformRole !== 'SUPER_ADMIN',
    });

    return {
      user: sanitizeUser(user),
      requiresMfa,
      ...tokens,
    };
  }

  async function refreshSession(refreshToken) {
    if (!refreshToken) {
      throw new AppError(401, 'REFRESH_TOKEN_MISSING', 'Refresh token cookie is required');
    }

    let payload;
    try {
      payload = verifyJwt(refreshToken, jwtSecrets.refreshSecret, {
        expectedType: 'refresh',
      });
    } catch (err) {
      throw new AppError(401, err.code || 'TOKEN_INVALID', err.message);
    }

    const revoked = await otpStore.isRefreshJtiRevoked(payload.jti);
    if (revoked) {
      throw new AppError(401, 'REFRESH_TOKEN_REVOKED', 'Refresh token has been revoked');
    }

    const user = await userRepository.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new AppError(401, 'USER_NOT_FOUND', 'Account is unavailable');
    }

    // Rotate refresh token by revoking the old jti.
    const remainingTtl = Math.max(1, payload.exp - Math.floor(Date.now() / 1000));
    await otpStore.revokeRefreshJti(payload.jti, remainingTtl);

    const tokens = issueTokenPair(user, jwtSecrets, {
      mfaVerified: Boolean(payload.mfaVerified),
    });

    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  }

  async function logout(refreshToken) {
    if (refreshToken) {
      try {
        const payload = verifyJwt(refreshToken, jwtSecrets.refreshSecret, {
          expectedType: 'refresh',
        });
        const remainingTtl = Math.max(1, payload.exp - Math.floor(Date.now() / 1000));
        await otpStore.revokeRefreshJti(payload.jti, remainingTtl);
      } catch {
        // Best-effort revocation; still clear the client cookie.
        await otpStore.revokeRefreshJti(null, DEFAULT_REFRESH_TTL_SECONDS);
      }
    }
    return { message: 'Logged out successfully' };
  }

  return {
    requestOtp,
    verifyOtp,
    refreshSession,
    logout,
    sanitizeUser,
  };
}

module.exports = {
  createAuthService,
  sanitizeUser,
};
