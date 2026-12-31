import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KYC_STATUSES, ROUTES } from '../../config/constants';
import { IqubLogo } from '../../components/common/IqubLogo';
import { useAuth } from '../auth/AuthContext';
import communityImage from '../../assets/home-iqub-community.jpg';

const INITIAL_TILT = { rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, isHovered: false };

export function HomeFoundationPage({ t }) {
  const { user, isAuthenticated } = useAuth();
  const [tilt, setTilt] = useState(INITIAL_TILT);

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

  const handlePointerMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }
    const relX = (event.clientX - rect.left) / rect.width;
    const relY = (event.clientY - rect.top) / rect.height;
    const normX = Math.max(-1, Math.min(1, (relX - 0.5) * 2));
    const normY = Math.max(-1, Math.min(1, (relY - 0.5) * 2));

    setTilt({
      rotateX: Number((-normY * 8).toFixed(2)),
      rotateY: Number((normX * 8).toFixed(2)),
      glareX: Math.round(relX * 100),
      glareY: Math.round(relY * 100),
      isHovered: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt(INITIAL_TILT);
  };

  const cardTransform = tilt.isHovered
    ? `perspective(1100px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) scale3d(1.02, 1.02, 1.02)`
    : 'perspective(1100px) rotateX(1.5deg) rotateY(-3deg) scale3d(1, 1, 1)';

  const backplateTransform = tilt.isHovered
    ? `translate3d(${(-tilt.rotateY * 1.4).toFixed(1)}px, ${(tilt.rotateX * 1.4 + 10).toFixed(1)}px, 0)`
    : 'translate3d(10px, 12px, 0)';

  return (
    <section className="mx-auto w-full max-w-5xl py-4 sm:py-8">
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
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
          <div
            onPointerMove={handlePointerMove}
            onPointerEnter={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="animate-float-slow relative mx-auto max-w-lg pb-3 pr-3 motion-reduce:animate-none hover:[animation-play-state:paused]"
          >
            {/* Layered 3D golden parallax backing plate */}
            <div
              aria-hidden="true"
              style={{
                transform: backplateTransform,
                transition: tilt.isHovered
                  ? 'transform 120ms ease-out'
                  : 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="pointer-events-none absolute inset-0 rounded-bl-2xl rounded-br-[3rem] rounded-tl-[3rem] rounded-tr-2xl bg-gradient-to-br from-[#fde047] via-[#eab308] to-[#b45309] opacity-85 shadow-xl"
            />

            <figure
              style={{
                transform: cardTransform,
                transformStyle: 'preserve-3d',
                transition: tilt.isHovered
                  ? 'transform 110ms ease-out, box-shadow 200ms ease-out'
                  : 'transform 550ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 300ms ease-out',
              }}
              className="relative overflow-hidden rounded-bl-2xl rounded-br-[3rem] rounded-tl-[3rem] rounded-tr-2xl border-2 border-[#eab308] bg-white shadow-[0_24px_48px_-14px_rgba(0,0,0,0.45)] will-change-transform"
            >
              <div className="relative overflow-hidden p-2.5 pb-0">
                <div className="relative overflow-hidden rounded-bl-xl rounded-br-[2.35rem] rounded-tl-[2.35rem] rounded-tr-xl bg-[#064e3b]">
                  <img
                    src={communityImage}
                    alt={t('home.communityImageAlt')}
                    className={`aspect-[4/3] w-full object-cover object-center transition-transform duration-300 ease-out ${
                      tilt.isHovered ? 'scale-105' : 'scale-100'
                    }`}
                  />

                  {/* Subtle interactive 3D glare sheen */}
                  <div
                    aria-hidden="true"
                    style={{
                      background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.28), rgba(255,255,255,0) 60%)`,
                    }}
                    className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
                      tilt.isHovered ? 'opacity-100' : 'opacity-0'
                    }`}
                  />

                  <div
                    style={{ transform: 'translateZ(26px)' }}
                    className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border border-[#eab308]/90 bg-white/95 px-3 py-1.5 shadow-md backdrop-blur-sm"
                  >
                    <IqubLogo variant="primary" alt="" className="h-6 w-auto" />
                    <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-emerald-900">
                      {t('app.brandTagline')}
                    </span>
                  </div>

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent"
                  />
                  <p
                    style={{ transform: 'translateZ(18px)' }}
                    className="absolute bottom-2.5 left-3 right-3 text-xs font-semibold text-white drop-shadow sm:text-sm"
                  >
                    {t('home.communityImageLabel')}
                  </p>
                </div>
              </div>

              <figcaption className="space-y-3 bg-white p-4 sm:p-5">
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
      </div>
    </section>
  );
}
