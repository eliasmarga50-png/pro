import { GROUP_ROLES, KYC_STATUSES, ROUTES } from '../config/constants';

/**
 * Determines the appropriate post-authentication route based on the user's
 * verified KYC status and actual authorized group role.
 */
export function getPostAuthRoute(user) {
  if (!user) {
    return ROUTES.LOGIN;
  }

  if (user.kycStatus !== KYC_STATUSES.VERIFIED) {
    return ROUTES.KYC;
  }

  if (
    user.groupRole === GROUP_ROLES.GROUP_LEADER ||
    user.groupRole === GROUP_ROLES.GROUP_TREASURER
  ) {
    return ROUTES.GROUP_ADMIN_DASHBOARD;
  }

  return ROUTES.MEMBER_DASHBOARD;
}
