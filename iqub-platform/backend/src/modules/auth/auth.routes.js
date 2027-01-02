const express = require('express');
const { otpRequestSchema, otpVerifySchema } = require('./auth.validators');
const {
  REFRESH_COOKIE_NAME,
  parseCookies,
  setRefreshCookie,
  clearRefreshCookie,
} = require('./cookies');
const { createRateLimiter } = require('./rate-limiter');

function createAuthRouter({ authService, otpRateLimiter, nodeEnv }) {
  const router = express.Router();

  const limiter =
    otpRateLimiter ||
    createRateLimiter({
      windowSeconds: 60,
      maxRequests: 5,
      keyPrefix: 'rl:otp',
      message: 'Too many OTP requests. Please wait before trying again.',
      code: 'OTP_RATE_LIMIT_EXCEEDED',
    });

  router.post('/auth/otp/request', limiter, async (req, res, next) => {
    try {
      const { phoneNumber } = otpRequestSchema.parse(req.body);
      const result = await authService.requestOtp(phoneNumber);
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/otp/verify', limiter, async (req, res, next) => {
    try {
      const input = otpVerifySchema.parse(req.body);
      const result = await authService.verifyOtp(input);
      setRefreshCookie(res, result.refreshToken, {
        nodeEnv,
        maxAgeSeconds: result.refreshTokenExpiresIn,
      });
      return res.status(200).json({
        accessToken: result.accessToken,
        accessTokenExpiresIn: result.accessTokenExpiresIn,
        requiresMfa: result.requiresMfa,
        user: result.user,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/refresh', async (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const refreshToken = cookies[REFRESH_COOKIE_NAME];
      const result = await authService.refreshSession(refreshToken);
      setRefreshCookie(res, result.refreshToken, {
        nodeEnv,
        maxAgeSeconds: result.refreshTokenExpiresIn,
      });
      return res.status(200).json({
        accessToken: result.accessToken,
        accessTokenExpiresIn: result.accessTokenExpiresIn,
        user: result.user,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/auth/logout', async (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const refreshToken = cookies[REFRESH_COOKIE_NAME];
      const result = await authService.logout(refreshToken);
      clearRefreshCookie(res, { nodeEnv });
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createAuthRouter,
};
