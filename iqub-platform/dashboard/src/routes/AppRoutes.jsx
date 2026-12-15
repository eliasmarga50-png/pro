import { Route, Routes } from 'react-router-dom';
import AdminLayout from '../components/layout/AdminLayout';
import OverviewPage from '../features/analytics/OverviewPage';
import LoginPage from '../features/auth/LoginPage';
import MfaPage from '../features/auth/MfaPage';
import DisputesPage from '../features/disputes/DisputesPage';
import KycQueuePage from '../features/kyc/KycQueuePage';
import PaymentsPage from '../features/payments/PaymentsPage';
import NotFoundPage from './NotFoundPage';
import ProtectedRoute from './ProtectedRoute';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/mfa" element={<MfaPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/kyc" element={<KycQueuePage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/disputes" element={<DisputesPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
