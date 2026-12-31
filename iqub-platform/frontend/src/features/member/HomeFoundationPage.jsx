import { Link } from 'react-router-dom';
import { KYC_STATUSES, ROUTES } from '../../config/constants';
import { IqubLogo } from '../../components/common/IqubLogo';
import { useAuth } from '../auth/AuthContext';
import communityImage from '../../assets/home-iqub-community.jpg';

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
    <section className="mx-auto w-full max-w-5xl py-4 sm:py-8">
      <div className="grid items-center gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="rounded-panel border border-slate-200/80 bg-white p-6 shadow-card sm:p-10 lg:col-span-6">
          <div className="mb-5 flex justify-start">
            <IqubLogo variant="primary" alt={t('app.brandTagline')} className="h-24 w-auto" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {t('home.title')}
          </h1>
          <p className="mt-3 text-justify text-sm leading-relaxed text-black sm:text-base">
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

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-panel border-2 border-[#eab308]/80 bg-[#064e3b] shadow-card">
            <img
              src={communityImage}
              alt={t('home.communityImageAlt')}
              className="aspect-[4/3] w-full object-cover object-center"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
