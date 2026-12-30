import { Link } from 'react-router-dom';
import { KYC_STATUSES, ROUTES } from '../../config/constants';
import { EmptyState } from '../../components/common/EmptyState';
import { IqubLogo } from '../../components/common/IqubLogo';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../auth/AuthContext';

export function MemberDashboardPage({ t }) {
  const { user } = useAuth();
  const kycStatus = (user && user.kycStatus) || KYC_STATUSES.NONE;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-card border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <IqubLogo variant="primary" alt="" className="mt-0.5 h-16 w-auto shrink-0" />
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{t('member.title')}</h1>
            <p className="mt-1 text-sm text-slate-600">{t('member.subtitle')}</p>
          </div>
        </div>
        <StatusBadge status={kycStatus} label={t(`kyc.statuses.${kycStatus}.badge`, kycStatus)} />
      </div>

      {kycStatus !== KYC_STATUSES.VERIFIED ? (
        <div
          role="status"
          className="rounded-card border border-amber-200 bg-amber-50 p-5 text-amber-900"
        >
          <h2 className="text-sm font-semibold">{t('member.kycRequiredTitle')}</h2>
          <p className="mt-1 text-sm">{t('member.kycRequiredDescription')}</p>
          <Link
            to={ROUTES.KYC}
            className="mt-3 inline-flex min-h-[38px] items-center rounded-control border border-amber-400 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            {t('member.kycAction')}
          </Link>
        </div>
      ) : null}

      <EmptyState
        title={t('member.placeholderTitle')}
        description={t('member.placeholderDescription')}
      />
    </section>
  );
}
