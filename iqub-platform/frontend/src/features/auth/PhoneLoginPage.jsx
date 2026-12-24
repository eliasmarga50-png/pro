import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, ShieldAlert } from 'lucide-react';
import { OTP_CONFIG, ROUTES } from '../../config/constants';
import { requestOtp } from '../../services/authService';
import { validatePhoneInput } from '../../utils/validators';
import { Button } from '../../components/ui/Button';
import { useAuth } from './AuthContext';

function resolveRequestOtpError(err, t) {
  if (!err) {
    return t('auth.errors.requestFailed');
  }
  if (err.code === 'NETWORK_ERROR') {
    return t('auth.errors.networkError');
  }
  if (err.code === 'REQUEST_TIMEOUT') {
    return t('auth.errors.timeout');
  }
  if (err.status === 404 || err.code === 'NOT_FOUND') {
    return t('auth.errors.endpointUnavailable');
  }
  if (err.status === 429 || err.code === 'RATE_LIMITED') {
    return t('auth.errors.rateLimited');
  }
  if (err.status === 400 && err.message && err.message !== 'Request failed') {
    return err.message;
  }
  return t('auth.errors.requestFailed');
}

export function PhoneLoginPage({ t }) {
  const navigate = useNavigate();
  const { pendingPhone, setPendingPhone, setOtpCooldownUntil } = useAuth();

  const [phoneInput, setPhoneInput] = useState(
    pendingPhone ? pendingPhone.replace(/^\+251/, '') : ''
  );
  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePhoneChange = (event) => {
    const nextValue = event.target.value;
    setPhoneInput(nextValue);
    if (validationError) {
      setValidationError('');
    }
    if (apiError) {
      setApiError('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');

    const result = validatePhoneInput(phoneInput);
    if (!result.isValid) {
      setValidationError(t(result.errorKey));
      return;
    }

    setValidationError('');
    setIsSubmitting(true);

    try {
      await requestOtp(result.normalized);
      setPendingPhone(result.normalized);
      setOtpCooldownUntil(Date.now() + OTP_CONFIG.RESEND_COOLDOWN_SECONDS * 1000);
      navigate(ROUTES.OTP_VERIFY, { state: { otpSent: true } });
    } catch (err) {
      setApiError(resolveRequestOtpError(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-md">
      <div className="rounded-card border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-col gap-2">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Phone className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{t('auth.loginTitle')}</h1>
          <p className="text-sm text-slate-600">{t('auth.loginSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="phone-input"
              className="mb-1.5 block text-sm font-medium text-slate-800"
            >
              {t('auth.phoneLabel')}
            </label>
            <div
              className={`flex items-center overflow-hidden rounded-control border bg-white focus-within:ring-2 ${
                validationError
                  ? 'border-red-500 focus-within:ring-red-200'
                  : 'border-slate-300 focus-within:border-brand focus-within:ring-brand/30'
              }`}
            >
              <span className="border-r border-slate-200 bg-slate-50 px-3 py-3 text-sm font-semibold text-slate-700">
                +251
              </span>
              <input
                id="phone-input"
                name="phoneNumber"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder={t('auth.phonePlaceholder')}
                value={phoneInput}
                onChange={handlePhoneChange}
                aria-invalid={validationError ? 'true' : 'false'}
                aria-describedby={validationError ? 'phone-error phone-hint' : 'phone-hint'}
                disabled={isSubmitting}
                className="min-h-[46px] w-full bg-transparent px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50"
              />
            </div>
            <p id="phone-hint" className="mt-1.5 text-xs text-slate-500">
              {t('auth.phoneHint')}
            </p>
            {validationError ? (
              <p id="phone-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                {validationError}
              </p>
            ) : null}
          </div>

          {apiError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-control border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{apiError}</span>
            </div>
          ) : null}

          <Button
            type="submit"
            size="lg"
            isLoading={isSubmitting}
            loadingLabel={t('auth.requestingOtp')}
            className="w-full"
          >
            {t('auth.requestOtp')}
          </Button>
        </form>

        <p className="mt-5 rounded-control border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          {t('auth.contractNotice')}
        </p>
      </div>
    </section>
  );
}
