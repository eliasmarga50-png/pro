import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ChevronDown, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_COUNTRY_CODE,
  OTP_CONFIG,
  ROUTES,
  SUPPORTED_COUNTRIES,
} from '../../config/constants';
import { requestOtp } from '../../services/authService';
import { getPostAuthRoute } from '../../utils/authNavigation';
import {
  formatLocalPhoneInput,
  getCountryByPhone,
  getCountryConfig,
  sanitizeLocalPhoneInput,
} from '../../utils/phone';
import { validatePhoneInput } from '../../utils/validators';
import { IqubLogo } from '../../components/common/IqubLogo';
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
  const { user, isAuthenticated, pendingPhone, sessionExpired, beginOtpFlow, setOtpCooldownUntil } =
    useAuth();

  const initialCountry = pendingPhone
    ? getCountryByPhone(pendingPhone)
    : getCountryConfig(DEFAULT_COUNTRY_CODE);

  const [countryCode, setCountryCode] = useState(initialCountry.code);
  const [phoneInput, setPhoneInput] = useState(() =>
    pendingPhone
      ? formatLocalPhoneInput(
          pendingPhone.slice(initialCountry.dialCode.length),
          initialCountry.code
        )
      : ''
  );
  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={getPostAuthRoute(user)} replace />;
  }

  const selectedCountry = getCountryConfig(countryCode);
  const localDigits = sanitizeLocalPhoneInput(phoneInput, countryCode);
  const combinedPreview = localDigits
    ? `${selectedCountry.dialCode} ${formatLocalPhoneInput(localDigits, countryCode)}`
    : '';

  const handleCountryChange = (event) => {
    const nextCode = event.target.value;
    setCountryCode(nextCode);
    setPhoneInput((prev) => formatLocalPhoneInput(prev, nextCode));
    if (validationError) {
      setValidationError('');
    }
    if (apiError) {
      setApiError('');
    }
  };

  const handlePhoneChange = (event) => {
    const rawValue = event.target.value;
    const strippedCallingCode = rawValue.startsWith(selectedCountry.dialCode)
      ? rawValue.slice(selectedCountry.dialCode.length)
      : rawValue;

    setPhoneInput(formatLocalPhoneInput(strippedCallingCode, countryCode));
    if (validationError) {
      setValidationError('');
    }
    if (apiError) {
      setApiError('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setApiError('');

    const result = validatePhoneInput(localDigits, countryCode);
    if (!result.isValid) {
      setValidationError(t(result.errorKey));
      return;
    }

    setValidationError('');
    setIsSubmitting(true);

    try {
      await requestOtp(result.normalized);
      beginOtpFlow({ phoneNumber: result.normalized, mode: 'login' });
      setOtpCooldownUntil(Date.now() + OTP_CONFIG.RESEND_COOLDOWN_SECONDS * 1000);
      navigate(ROUTES.OTP_VERIFY, { state: { otpSent: true, mode: 'login' } });
    } catch (err) {
      setApiError(resolveRequestOtpError(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-4xl py-2 sm:py-6 lg:py-10">
      <div className="animate-fade-in-up overflow-hidden rounded-panel border border-slate-200/80 bg-white shadow-card lg:grid lg:grid-cols-12">
        {/* Brand Panel */}
        <aside className="relative flex flex-col items-center justify-center border-b border-teal-200/80 bg-gradient-to-br from-emerald-200 via-teal-200 to-sky-200 px-6 py-8 text-center sm:px-10 sm:py-10 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div className="flex flex-col items-center">
            <div className="rounded-panel bg-white/95 p-4 shadow-md">
              <IqubLogo
                variant="primary"
                alt={t('app.brandTagline')}
                className="h-24 w-auto sm:h-28 lg:h-32"
              />
            </div>
            <p className="mt-5 max-w-[16rem] text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-slate-800">
              {t('app.brandTagline')}
            </p>
          </div>

          <div className="mt-6 hidden w-full max-w-[16rem] border-t border-teal-900/15 pt-5 lg:block">
            <p className="text-xs leading-relaxed text-slate-700">{t('auth.brandMessage')}</p>
          </div>
        </aside>

        {/* Sign-In Form Panel */}
        <div className="flex flex-col justify-center px-6 py-8 sm:px-10 sm:py-10 lg:col-span-7 lg:px-12 lg:py-12">
          <div className="mx-auto w-full max-w-sm">
            <header className="mb-8 text-center lg:text-left">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[1.75rem]">
                {t('auth.loginTitle')}
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-[0.9375rem]">
                {t('auth.loginSubtitle')}
              </p>
            </header>

            {sessionExpired ? (
              <div
                role="status"
                aria-live="polite"
                className="mb-5 rounded-control border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
              >
                {t('auth.sessionExpiredNotice')}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <div>
                <label
                  htmlFor="phone-input"
                  className="mb-2 block text-sm font-medium text-slate-800"
                >
                  {t('auth.phoneLabel')}
                </label>

                <div
                  className={`group flex h-12 w-full items-stretch overflow-hidden rounded-control border bg-white transition-all duration-150 focus-within:ring-2 ${
                    validationError
                      ? 'border-red-500 focus-within:border-red-500 focus-within:ring-red-200/80'
                      : 'border-slate-300 hover:border-slate-400 focus-within:border-brand focus-within:ring-brand/20'
                  } ${isSubmitting ? 'bg-slate-50 opacity-75' : ''}`}
                >
                  <div className="relative flex shrink-0 items-center border-r border-slate-200 bg-slate-50/90 transition-colors group-hover:bg-slate-100/70">
                    <select
                      id="country-code-select"
                      name="countryCode"
                      aria-label={t('auth.countryCodeLabel')}
                      value={countryCode}
                      disabled={isSubmitting}
                      onChange={handleCountryChange}
                      className="h-full cursor-pointer appearance-none bg-transparent pl-3 pr-7 text-sm font-semibold text-slate-800 focus:outline-none disabled:cursor-not-allowed"
                    >
                      {SUPPORTED_COUNTRIES.map((country) => (
                        <option key={country.code} value={country.code}>
                          {country.code} {country.dialCode}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2 h-4 w-4 text-slate-500"
                      aria-hidden="true"
                    />
                  </div>

                  <input
                    id="phone-input"
                    name="phoneNumber"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder={selectedCountry.placeholder}
                    value={phoneInput}
                    onChange={handlePhoneChange}
                    aria-invalid={validationError ? 'true' : 'false'}
                    aria-describedby={validationError ? 'phone-error phone-hint' : 'phone-hint'}
                    disabled={isSubmitting}
                    className="h-full w-full min-w-0 bg-transparent px-3.5 text-[0.9375rem] font-medium tracking-wide text-slate-900 placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed"
                  />
                </div>

                {validationError ? (
                  <p
                    id="phone-error"
                    role="alert"
                    className="mt-2 text-xs font-medium text-red-700"
                  >
                    {validationError}
                  </p>
                ) : null}

                <p id="phone-hint" className="mt-2 text-xs text-slate-500">
                  {combinedPreview ? (
                    <>
                      {t('auth.fullNumberLabel')}:{' '}
                      <span className="font-semibold text-slate-700">{combinedPreview}</span>
                    </>
                  ) : (
                    t('auth.phoneHint')
                  )}
                </p>
              </div>

              {apiError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-control border border-red-200 bg-red-50 p-3.5 text-sm leading-snug text-red-800"
                >
                  <ShieldAlert
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                    aria-hidden="true"
                  />
                  <span>{apiError}</span>
                </div>
              ) : null}

              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                isLoading={isSubmitting}
                loadingLabel={
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{t('auth.requestingOtp')}</span>
                  </span>
                }
                className="h-12 w-full text-[0.9375rem] font-semibold shadow-sm transition-all duration-150 hover:shadow"
              >
                {t('auth.signInButton')}
              </Button>

              <p className="flex items-center justify-center gap-2 text-center text-xs text-slate-500 lg:justify-start lg:text-left">
                <ShieldCheck className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <span>{t('auth.otpNotice')}</span>
              </p>

              <div className="border-t border-slate-200 pt-4 text-center text-sm text-slate-600 lg:text-left">
                <span>{t('auth.noAccountPrompt')} </span>
                <Link to={ROUTES.REGISTER} className="font-semibold text-brand hover:underline">
                  {t('auth.createAccountLink')}
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
