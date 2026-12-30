const express = require('express');
const { z } = require('zod');
const { requirePlatformRole, PLATFORM_ROLES } = require('../../middleware/rbac');
const { setRefreshCookie } = require('../auth/cookies');

const mfaVerifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'MFA code must be a 6-digit numeric code'),
});

function createMfaRouter({ mfaService, authenticate, nodeEnv }) {
  const router = express.Router();

  router.post(
    '/admin/mfa/enroll',
    authenticate,
    requirePlatformRole(PLATFORM_ROLES.SUPER_ADMIN),
    async (req, res, next) => {
      try {
        const result = await mfaService.enroll(req.user.id);
        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.post(
    '/admin/mfa/verify',
    authenticate,
    requirePlatformRole(PLATFORM_ROLES.SUPER_ADMIN),
    async (req, res, next) => {
      try {
        const { code } = mfaVerifySchema.parse(req.body);
        const result = await mfaService.verify(req.user.id, code);
        setRefreshCookie(res, result.refreshToken, {
          nodeEnv,
          maxAgeSeconds: result.refreshTokenExpiresIn,
        });
        return res.status(200).json({
          mfaVerified: true,
          accessToken: result.accessToken,
          accessTokenExpiresIn: result.accessTokenExpiresIn,
          user: result.user,
        });
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}

module.exports = {
  createMfaRouter,
};
