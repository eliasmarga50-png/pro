const { AppError } = require('../shared/errors');
const { verifyJwt } = require('../modules/auth/jwt');

function createAuthenticateMiddleware({ jwtSecrets }) {
  return function authenticate(req, _res, next) {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Bearer access token is required'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Bearer access token is required'));
    }

    try {
      const payload = verifyJwt(token, jwtSecrets.accessSecret, {
        expectedType: 'access',
      });
      req.user = {
        id: payload.sub,
        platformRole: payload.platformRole || 'USER',
        kycStatus: payload.kycStatus || 'NONE',
        mfaVerified: Boolean(payload.mfaVerified),
        jti: payload.jti,
      };
      return next();
    } catch (err) {
      return next(new AppError(401, err.code || 'TOKEN_INVALID', err.message));
    }
  };
}

module.exports = {
  createAuthenticateMiddleware,
};
