import { Navigate, useLocation } from 'react-router-dom';
import { KYC_STATUSES, ROUTES } from '../../config/constants';
import { useAuth } from '../../features/auth/AuthContext';
import { ErrorState } from '../common/ErrorState';

/**
 * Guards routes by authentication, group role, and optional KYC verification requirement
 * (System Design FR-02: unverified users blocked from joining groups / receiving payouts).
 */
export function RoleGuard({ allowedGroupRoles = null, requireVerifiedKyc = false, t, children }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location.pathname }} replace />;
  }

  if (requireVerifiedKyc && user.kycStatus !== KYC_STATUSES.VERIFIED) {
    return <Navigate to={ROUTES.KYC} replace />;
  }

  if (
    Array.isArray(allowedGroupRoles) &&
    allowedGroupRoles.length > 0 &&
    !allowedGroupRoles.includes(user.groupRole)
  ) {
    return (
      <div className="mx-auto max-w-lg py-8">
        <ErrorState
          title={t ? t('groupAdmin.accessDeniedTitle') : 'Access restricted'}
          description={
            t
              ? t('groupAdmin.accessDeniedDescription')
              : 'You do not have permission to view this page.'
          }
        />
      </div>
    );
  }

  return children;
}
