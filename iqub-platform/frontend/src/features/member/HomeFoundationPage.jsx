import { Link } from 'react-router-dom';
import { KYC_STATUSES, ROUTES } from '../../config/constants';
import { IqubLogo } from '../../components/common/IqubLogo';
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
    <section className="mx-auto max-w-2xl py-4 sm:py-8">
      <div className="rounded-panel border border-slate-200/80 bg-white p-6 shadow-card sm:p-10">
        <div className="mb-5 flex justify-start">
          <IqubLogo variant="primary" alt={t('app.brandTagline')} className="h-24 w-auto" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          {t('home.title')}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          {t('home.description')}
        </p>

        <div className="mt-8">
          <Link
            to={ctaPath}
            className="inline-flex h-12 items-center justify-center rounded-control bg-brand px-6 text-[0.9375rem] font-semibold text-white shadow-sm transition-all duration-150 hover:bg-brand-hover hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}
