import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import { useAuth } from './AuthContext';
import { verifyAdminMfaMock } from './mfaVerification';

export default function MfaPage() {
  const { token, isSuperAdmin, mfaVerified, markMfaVerified, logout } = useAuth();
  const [mfaCode, setMfaCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const navigate = useNavigate();

  if (!token || !isSuperAdmin) {
    return <Navigate to="/login" replace />;
  }

  if (mfaVerified) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleaned = mfaCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setError('Enter your 6-digit authenticator code.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const result = await verifyAdminMfaMock({ code: cleaned });
      if (!result?.mfaVerified) {
        throw new Error('MFA verification was not confirmed.');
      }
      markMfaVerified();
      setSuccessMessage('MFA verified.');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'MFA verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card
          title="Multi-Factor Verification"
          subtitle="SUPER_ADMIN access requires a verified second factor"
        >
          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800"
            >
              {successMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="mfa-code"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Authenticator 6-digit code
              </label>
              <input
                id="mfa-code"
                name="mfaCode"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="654321"
                value={mfaCode}
                onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, ''))}
                disabled={loading}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tracking-widest text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-col gap-2">
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? 'Verifying MFA...' : 'Verify & Continue'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => logout()}
                disabled={loading}
                className="w-full"
              >
                Cancel and sign out
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
