const { AppError } = require('../shared/errors');

const PLATFORM_ROLES = Object.freeze({
  USER: 'USER',
  SUPER_ADMIN: 'SUPER_ADMIN',
});

const GROUP_ROLES = Object.freeze({
  MEMBER: 'MEMBER',
  GROUP_LEADER: 'GROUP_LEADER',
  GROUP_TREASURER: 'GROUP_TREASURER',
});

function requirePlatformRole(...allowedRoles) {
  return function platformRoleGuard(req, _res, next) {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.platformRole)) {
      return next(
        new AppError(403, 'FORBIDDEN', 'You do not have permission to access this resource'),
      );
    }
    return next();
  };
}

function requireSuperAdminMfa() {
  return function mfaGuard(req, _res, next) {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (req.user.platformRole !== PLATFORM_ROLES.SUPER_ADMIN) {
      return next(new AppError(403, 'FORBIDDEN', 'Super-Admin access required'));
    }
    if (!req.user.mfaVerified) {
      return next(
        new AppError(
          403,
          'MFA_REQUIRED',
          'Multi-factor authentication is required for admin endpoints',
        ),
      );
    }
    return next();
  };
}

function requireGroupRole(allowedRoles, resolveGroupRole) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return async function groupRoleGuard(req, _res, next) {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    // Super-Admins with verified MFA bypass group role checks for oversight if needed.
    if (req.user.platformRole === PLATFORM_ROLES.SUPER_ADMIN && req.user.mfaVerified) {
      return next();
    }

    const groupId = req.params.groupId || req.params.id || req.body?.groupId;
    if (!groupId) {
      return next(new AppError(400, 'GROUP_ID_REQUIRED', 'Group identifier is required'));
    }

    try {
      const resolver =
        typeof resolveGroupRole === 'function'
          ? resolveGroupRole
          : async () => req.groupRole || null;
      const groupRole = await resolver({ userId: req.user.id, groupId, req });

      if (!groupRole || !roles.includes(groupRole)) {
        return next(
          new AppError(
            403,
            'FORBIDDEN',
            'Insufficient group role to perform this action',
          ),
        );
      }

      req.groupRole = groupRole;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

function requireKycVerified(lookupUser) {
  return async function kycGuard(req, _res, next) {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    try {
      let status = req.user.kycStatus;
      if (typeof lookupUser === 'function') {
        const freshUser = await lookupUser(req.user.id);
        if (freshUser) {
          status = freshUser.kycStatus;
          req.user.kycStatus = status;
        }
      }

      if (status !== 'VERIFIED') {
        return next(
          new AppError(
            403,
            'KYC_REQUIRED',
            'Verified KYC status is required before joining groups or receiving payouts',
            [{ kycStatus: status || 'NONE' }],
          ),
        );
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = {
  PLATFORM_ROLES,
  GROUP_ROLES,
  requirePlatformRole,
  requireSuperAdminMfa,
  requireGroupRole,
  requireKycVerified,
};
