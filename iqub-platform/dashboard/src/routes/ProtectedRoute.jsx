import { Navigate, Outlet } from 'react-router-dom';
import Button from '../components/ui/Button';
import ErrorState from '../components/ui/ErrorState';
import { useAuth } from '../features/auth/AuthContext';

export default function ProtectedRoute({ children }) {
  const { token, isSuperAdmin, mfaVerified, logout } = useAuth();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full space-y-4">
          <ErrorState
            title="Access Denied"
            message="SUPER_ADMIN privileges are required to access this portal."
          />
          <div className="flex justify-center">
            <Button variant="secondary" onClick={() => logout()}>
              Return to Sign In
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!mfaVerified) {
    return <Navigate to="/mfa" replace />;
  }

  return children || <Outlet />;
}
