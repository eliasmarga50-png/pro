import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { verifyOtp } from '../../api/auth';
import Button from '../../components/ui/Button';
import { useAuth } from './AuthContext';

export default function OtpCodeForm({ phone, onBack }) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verifiedNotice, setVerifiedNotice] = useState('');
  const { startAuthenticatedSession } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleaned = code.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await verifyOtp({ phone, code: cleaned });
      startAuthenticatedSession({
        accessToken: result?.accessToken,
        user: result?.user,
      });
      setVerifiedNotice('OTP verified. Continuing to MFA check...');
      if (result?.user?.mfaVerified) {
        navigate('/', { replace: true });
      } else {
        navigate('/mfa', { replace: true });
      }
    } catch (err) {
      setError(err?.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {verifiedNotice && (
        <div
          role="status"
          className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800"
        >
          {verifiedNotice}
        </div>
      )}

      <div>
        <label
          htmlFor="otp-code"
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          6-digit OTP code
        </label>
        <input
          id="otp-code"
          name="otpCode"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="123456"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          disabled={loading}
          required
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tracking-widest text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? 'Verifying...' : 'Verify OTP'}
        </Button>
        {onBack && (
          <Button
            variant="secondary"
            onClick={onBack}
            disabled={loading}
            className="w-full"
          >
            Use a different phone number
          </Button>
        )}
      </div>
    </form>
  );
}
