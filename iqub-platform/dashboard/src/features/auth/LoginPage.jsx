import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { requestOtp } from '../../api/auth';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import { useAuth } from './AuthContext';
import OtpCodeForm from './OtpCodeForm';

const ETHIOPIAN_PHONE_REGEX = /^(\+251|0)(9|7)\d{8}$/;

export default function LoginPage() {
  const { isAuthorizedAdmin, sessionExpired } = useAuth();
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  if (isAuthorizedAdmin) {
    return <Navigate to="/" replace />;
  }

  const handleRequestOtp = async (event) => {
    event.preventDefault();
    const cleaned = phone.replace(/\s+/g, '');

    if (!ETHIOPIAN_PHONE_REGEX.test(cleaned)) {
      setError('Enter a valid Ethiopian phone number (e.g. +251911223344 or 0911223344).');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      const response = await requestOtp(cleaned);
      setOtpRequested(true);
      setSuccessMessage(
        response?.message || 'Verification code sent. Enter the 6-digit OTP to continue.'
      );
    } catch (err) {
      setError(err?.message || 'Failed to request OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card
          title="Super-Admin Sign In"
          subtitle="Digital Ethiopian Iqub — RB4 Admin Portal"
        >
          {sessionExpired && !error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800"
            >
              Your session expired. Please sign in again.
            </div>
          )}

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

          {!otpRequested ? (
            <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="admin-phone"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Admin phone number
                </label>
                <input
                  id="admin-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+251911223344"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  disabled={loading}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? 'Sending code...' : 'Send OTP Code'}
              </Button>
            </form>
          ) : (
            <OtpCodeForm
              phone={phone.replace(/\s+/g, '')}
              onBack={() => {
                setOtpRequested(false);
                setSuccessMessage('');
                setError('');
              }}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
