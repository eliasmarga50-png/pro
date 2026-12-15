import { Route, Routes } from 'react-router-dom';
import AdminLayout from '../components/layout/AdminLayout';
import Card from '../components/ui/Card';
import LoginPage from '../features/auth/LoginPage';
import MfaPage from '../features/auth/MfaPage';
import NotFoundPage from './NotFoundPage';
import ProtectedRoute from './ProtectedRoute';

function SectionPlaceholder({ title, description }) {
  return (
    <Card title={title} subtitle="Super-Admin Operations">
      <p className="text-sm text-slate-600">{description}</p>
    </Card>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/mfa" element={<MfaPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route
            path="/"
            element={
              <SectionPlaceholder
                title="Overview"
                description="Platform operations overview will load here."
              />
            }
          />
          <Route
            path="/kyc"
            element={
              <SectionPlaceholder
                title="KYC Queue"
                description="Pending KYC verifications will load here."
              />
            }
          />
          <Route
            path="/payments"
            element={
              <SectionPlaceholder
                title="Payments & Webhooks"
                description="Chapa and Telebirr reconciliation logs will load here."
              />
            }
          />
          <Route
            path="/disputes"
            element={
              <SectionPlaceholder
                title="Disputes"
                description="Member and payout disputes will load here."
              />
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
