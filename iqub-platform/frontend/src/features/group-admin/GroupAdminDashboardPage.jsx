import { EmptyState } from '../../components/common/EmptyState';

export function GroupAdminDashboardPage({ t }) {
  return (
    <section className="space-y-6">
      <div className="rounded-card border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{t('groupAdmin.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('groupAdmin.subtitle')}</p>
      </div>

      <EmptyState
        title={t('groupAdmin.placeholderTitle')}
        description={t('groupAdmin.placeholderDescription')}
      />
    </section>
  );
}
