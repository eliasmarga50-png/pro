import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { KYC_STATUSES, ROUTES } from '../../config/constants';
import { useAuth } from '../auth/AuthContext';

export function HomeFoundationPage({ t }) {
  const { user, isAuthenticated } = useAuth();

  const ctaPath = !isAuthenticated
    ? ROUTES.LOGIN
    : user.kycStatus === KYC_STATUSES.VERIFIED
      ? ROUTES.MEMBER_DASHBOARD
      : ROUTES.KYC;

  const ctaLabel = !isAuthenticated
    ? t('home.signInCta')
    : user.kycStatus === KYC_STATUSES.VERIFIED
      ? t('home.dashboardCta')
      : t('home.kycCta');

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-card border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{t('home.title')}</h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">{t('home.description')}</p>

        <div className="mt-6">
          <Link
            to={ctaPath}
            className="inline-flex min-h-[48px] items-center justify-center rounded-control bg-brand px-5 text-base font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>

      <div className="rounded-card border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">{t('home.stepsTitle')}</h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-600">
          <li>{t('home.step1')}</li>
          <li>{t('home.step2')}</li>
          <li>{t('home.step3')}</li>
        </ul>
      </div>
    </section>
  );
}
