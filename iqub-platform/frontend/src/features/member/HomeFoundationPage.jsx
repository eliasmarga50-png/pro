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
          <figure className="overflow-hidden rounded-panel border-2 border-[#eab308]/90 bg-white shadow-card">
            <div className="relative">
              <img
                src={communityImage}
                alt={t('home.communityImageAlt')}
                className="aspect-[4/3] w-full object-cover object-center"
              />
              <div className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border border-[#eab308]/80 bg-white/95 px-3 py-1.5 shadow-sm backdrop-blur-sm">
                <IqubLogo variant="primary" alt="" className="h-6 w-auto" />
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-emerald-900">
                  {t('app.brandTagline')}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/55 to-transparent"
              />
              <p className="absolute bottom-2.5 left-3 right-3 text-xs font-semibold text-white drop-shadow sm:text-sm">
                {t('home.communityImageLabel')}
              </p>
            </div>

            <figcaption className="space-y-3 border-t border-slate-200/80 bg-white p-4 sm:p-5">
              <h2 className="text-base font-bold text-emerald-900">
                {t('home.communityCaptionTitle')}
              </h2>
              <p className="text-justify text-sm leading-relaxed text-black">
                {t('home.communityCaptionBody')}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-brand-soft px-3 py-1 text-xs font-semibold text-emerald-900">
                  {t('home.communityTagSavings')}
                </span>
                <span className="inline-flex items-center rounded-full border border-amber-300 bg-accent-soft px-3 py-1 text-xs font-semibold text-amber-900">
                  {t('home.communityTagLedger')}
                </span>
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-brand-soft px-3 py-1 text-xs font-semibold text-emerald-900">
                  {t('home.communityTagDraws')}
                </span>
              </div>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
