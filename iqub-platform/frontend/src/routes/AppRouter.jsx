import { Navigate, Route, Routes } from 'react-router-dom';
import { GROUP_ROLES, ROUTES } from '../config/constants';
import { AppLayout } from '../components/layout/AppLayout';
import { RoleGuard } from '../components/layout/RoleGuard';
import { OtpVerifyPage } from '../features/auth/OtpVerifyPage';
import { PhoneLoginPage } from '../features/auth/PhoneLoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { GroupAdminDashboardPage } from '../features/group-admin/GroupAdminDashboardPage';
import { KycSubmissionPage } from '../features/kyc/KycSubmissionPage';
import { HomeFoundationPage } from '../features/member/HomeFoundationPage';
import { MemberDashboardPage } from '../features/member/MemberDashboardPage';

export function AppRouter({ locale, setLocale, t }) {
  return (
    <AppLayout locale={locale} setLocale={setLocale} t={t}>
      <Routes>
        <Route path={ROUTES.HOME} element={<HomeFoundationPage t={t} />} />
        <Route path={ROUTES.LOGIN} element={<PhoneLoginPage t={t} />} />
        <Route path={ROUTES.REGISTER} element={<RegisterPage t={t} />} />
        <Route path={ROUTES.OTP_VERIFY} element={<OtpVerifyPage t={t} />} />
        <Route
          path={ROUTES.KYC}
          element={
            <RoleGuard t={t}>
              <KycSubmissionPage t={t} />
            </RoleGuard>
          }
        />
        <Route
          path={ROUTES.MEMBER_DASHBOARD}
          element={
            <RoleGuard t={t}>
              <MemberDashboardPage t={t} />
            </RoleGuard>
          }
        />
        <Route
          path={ROUTES.GROUP_ADMIN_DASHBOARD}
          element={
            <RoleGuard
              t={t}
              allowedGroupRoles={[GROUP_ROLES.GROUP_LEADER, GROUP_ROLES.GROUP_TREASURER]}
            >
              <GroupAdminDashboardPage t={t} />
            </RoleGuard>
          }
        />
        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Routes>
    </AppLayout>
  );
}
