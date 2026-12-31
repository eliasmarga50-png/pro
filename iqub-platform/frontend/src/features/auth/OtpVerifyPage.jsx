import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ShieldAlert } from 'lucide-react';
import { KYC_STATUSES, OTP_CONFIG, ROUTES } from '../../config/constants';
import { requestOtp, verifyOtp } from '../../services/authService';
import { getPostAuthRoute } from '../../utils/authNavigation';
import { formatCountdown } from '../../utils/formatters';
import { maskPhoneNumber } from '../../utils/phone';
import { validateOtpCode } from '../../utils/validators';
import { IqubLogo } from '../../components/common/IqubLogo';
import { Button } from '../../components/ui/Button';
import { useAuth } from './AuthContext';

function createEmptyDigits() {
  return Array.from({ length: OTP_CONFIG.LENGTH }, () => '');
}

function getRemainingSeconds(cooldownUntil) {
  if (!cooldownUntil) {
    return 0;
  }
  return Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
}

function resolveVerifyOtpError(err, t) {
  if (!err) {
    return t('auth.errors.verifyFailed');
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
  if (err.code === 'OTP_EXPIRED') {
    return t('auth.errors.otpExpired');
  }
  if (err.code === 'ACCOUNT_DISABLED' || err.status === 403) {
    return t('auth.errors.accountDisabled');
  }
  if (err.status === 401 || err.code === 'INVALID_OTP') {
    return t('auth.errors.otpInvalid');
  }
  if (err.status === 400 && err.message && err.message !== 'Request failed') {
    return err.message;
  }
  return t('auth.errors.verifyFailed');
}

function resolveResendError(err, t) {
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
  return t('auth.errors.requestFailed');
}

export function OtpVerifyPage({ t }) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    pendingPhone,
    pendingFullName,
    authMode,
    otpCooldownUntil,
    setOtpCooldownUntil,
    completeLogin,
  } = useAuth();
  const isRegisterMode = authMode === 'register' || location.state?.mode === 'register';
  const backRoute = isRegisterMode ? ROUTES.REGISTER : ROUTES.LOGIN;

  const [digits, setDigits] = useState(createEmptyDigits);
  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [statusMessage, setStatusMessage] = useState(() =>
    location.state && location.state.otpSent ? t('auth.otpSentSuccess') : ''
  );
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() => getRemainingSeconds(otpCooldownUntil));

  const inputRefs = useRef([]);

  useEffect(() => {
    setSecondsLeft(getRemainingSeconds(otpCooldownUntil));
    if (!otpCooldownUntil || otpCooldownUntil <= Date.now()) {
      return undefined;
    }

    const timer = setInterval(() => {
      const remaining = getRemainingSeconds(otpCooldownUntil);
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [otpCooldownUntil]);

  if (!pendingPhone) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  const handleDigitChange = (index, rawValue) => {
    const cleaned = rawValue.replace(/\D/g, '');
    setValidationError('');
    setApiError('');

    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    const nextDigits = [...digits];
    const chars = cleaned.slice(0, OTP_CONFIG.LENGTH - index).split('');
    chars.forEach((char, offset) => {
      nextDigits[index + offset] = char;
    });
    setDigits(nextDigits);

    const nextFocusIndex = Math.min(index + chars.length, OTP_CONFIG.LENGTH - 1);
    const nextInput = inputRefs.current[nextFocusIndex];
    if (nextInput) {
      nextInput.focus();
    }
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      const prevInput = inputRefs.current[index - 1];
      if (prevInput) {
        prevInput.focus();
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      const prevInput = inputRefs.current[index - 1];
      if (prevInput) {
        prevInput.focus();
      }
    } else if (event.key === 'ArrowRight' && index < OTP_CONFIG.LENGTH - 1) {
      const nextInput = inputRefs.current[index + 1];
      if (nextInput) {
        nextInput.focus();
      }
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pasted = (event.clipboardData.getData('text') || '').replace(/\D/g, '');
    if (!pasted) {
      return;
    }
    const nextDigits = createEmptyDigits();
    pasted
      .slice(0, OTP_CONFIG.LENGTH)
      .split('')
      .forEach((char, idx) => {
        nextDigits[idx] = char;
      });
    setDigits(nextDigits);
    setValidationError('');
    setApiError('');

    const focusIdx = Math.min(pasted.length, OTP_CONFIG.LENGTH - 1);
    const targetInput = inputRefs.current[focusIdx];
    if (targetInput) {
      targetInput.focus();
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setApiError('');
    setStatusMessage('');

    const otpCode = digits.join('');
    const validation = validateOtpCode(otpCode);
    if (!validation.isValid) {
      setValidationError(t(validation.errorKey));
      return;
    }

    setValidationError('');
    setIsVerifying(true);

    try {
      const { user } = await verifyOtp(
        pendingPhone,
        otpCode,
        isRegisterMode ? pendingFullName : ''
      );
      setStatusMessage(t('auth.verifiedSuccess'));
      completeLogin(user);

      if (user.kycStatus !== KYC_STATUSES.VERIFIED) {
        navigate(ROUTES.KYC, { replace: true });
      } else {
        navigate(getPostAuthRoute(user), { replace: true });
      }
    } catch (err) {
      setApiError(resolveVerifyOtpError(err, t));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || isResending) {
      return;
    }
    setApiError('');
    setValidationError('');
    setStatusMessage('');
    setIsResending(true);

    try {
      await requestOtp(pendingPhone);
      setDigits(createEmptyDigits());
      setOtpCooldownUntil(Date.now() + OTP_CONFIG.RESEND_COOLDOWN_SECONDS * 1000);
      setStatusMessage(t('auth.resendSuccess'));
      const firstInput = inputRefs.current[0];
      if (firstInput) {
        firstInput.focus();
      }
    } catch (err) {
      setApiError(resolveResendError(err, t));
    } finally {
      setIsResending(false);
    }
  };

  const maskedPhone = maskPhoneNumber(pendingPhone);

  return (
    <section className="mx-auto w-full max-w-md">
      <div className="rounded-card border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex flex-col items-center gap-2.5 text-center">
          <IqubLogo variant="primary" alt={t('app.title')} className="h-24 w-auto" />
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{t('auth.otpTitle')}</h1>
          <p className="text-sm text-slate-600">
            {t('auth.otpSubtitle')}{' '}
            <span className="font-semibold text-slate-900">{maskedPhone}</span>
          </p>
        </div>

        {statusMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 flex items-start gap-2 rounded-control border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        <form onSubmit={handleVerify} noValidate className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-800">
              {t('auth.otpInputLabel')}
            </legend>
            <div className="grid grid-cols-6 gap-2" onPaste={handlePaste}>
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  value={digit}
                  aria-label={`${t('auth.otpDigitLabel')} ${index + 1}`}
                  aria-invalid={validationError ? 'true' : 'false'}
                  disabled={isVerifying}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className={`min-h-[48px] w-full rounded-control border text-center text-lg font-semibold text-slate-900 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                    validationError
                      ? 'border-red-500 focus:ring-red-200'
                      : 'border-slate-300 focus:border-brand focus:ring-brand/30'
                  }`}
                />
              ))}
            </div>
            {validationError ? (
              <p role="alert" className="mt-2 text-xs font-medium text-red-700">
                {validationError}
              </p>
            ) : null}
          </fieldset>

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
            isLoading={isVerifying}
            loadingLabel={t('auth.verifyingOtp')}
            className="w-full"
          >
            {t('auth.verifyOtp')}
          </Button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-3 border-t border-slate-200 pt-5 text-sm">
          {secondsLeft > 0 ? (
            <p className="text-slate-600" aria-live="polite">
              {t('auth.resendIn')}{' '}
              <span className="font-semibold text-slate-900">
                {formatCountdown(secondsLeft)}
                {t('auth.seconds')}
              </span>
            </p>
          ) : (
            <Button
              variant="outline"
              size="sm"
              isLoading={isResending}
              loadingLabel={t('auth.resendingCode')}
              onClick={handleResend}
            >
              {t('auth.resendCode')}
            </Button>
          )}

          <Link
            to={backRoute}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {isRegisterMode ? t('auth.backToRegister') : t('auth.changePhone')}
          </Link>
        </div>
      </div>
    </section>
  );
}
