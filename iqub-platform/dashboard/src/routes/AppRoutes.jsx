import { Route, Routes } from 'react-router-dom';
import AdminLayout from '../components/layout/AdminLayout';
import Card from '../components/ui/Card';
import NotFoundPage from './NotFoundPage';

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
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
