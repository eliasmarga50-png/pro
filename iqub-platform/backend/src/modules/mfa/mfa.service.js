const { AppError } = require('../../shared/errors');
const { issueTokenPair } = require('../auth/jwt');
const { sanitizeUser } = require('../auth/auth.service');
const {
  generateTotpSecret,
  verifyTotpCode,
  buildOtpAuthUri,
} = require('./totp');

function createMfaService({ userRepository, jwtSecrets, encryptText, decryptText }) {
  async function enroll(userId) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }
    if (user.platformRole !== 'SUPER_ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'MFA enrollment is reserved for Super-Admins');
    }

    const secret = generateTotpSecret();
    const encryptedSecret = encryptText ? encryptText(secret) : secret;

    await userRepository.updateById(userId, {
      mfaSecretEncrypted: encryptedSecret,
      mfaEnabled: true,
    });

    return {
      secret,
      otpauthUri: buildOtpAuthUri({
        secret,
        accountName: user.phoneNumber || userId,
      }),
    };
  }

  async function verify(userId, code) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }
    if (user.platformRole !== 'SUPER_ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'MFA verification is reserved for Super-Admins');
    }
    if (!user.mfaEnabled || !user.mfaSecretEncrypted) {
      throw new AppError(400, 'MFA_NOT_ENROLLED', 'Super-Admin MFA has not been enrolled');
    }

    const secret = decryptText ? decryptText(user.mfaSecretEncrypted) : user.mfaSecretEncrypted;
    const valid = verifyTotpCode(secret, code);
    if (!valid) {
      throw new AppError(401, 'INVALID_MFA_CODE', 'Invalid MFA verification code');
    }

    const tokens = issueTokenPair(user, jwtSecrets, { mfaVerified: true });
    return {
      mfaVerified: true,
      user: sanitizeUser(user),
      ...tokens,
    };
  }

  return {
    enroll,
    verify,
  };
}

module.exports = {
  createMfaService,
};
