const STATUS_STYLES = {
  APPROVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  VERIFIED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  SUCCESS: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  DELIVERED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  RESOLVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  RETRY_PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  OPEN: 'bg-amber-100 text-amber-800 border-amber-200',
  UNDER_REVIEW: 'bg-sky-100 text-sky-800 border-sky-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
  FAILED: 'bg-rose-100 text-rose-800 border-rose-200',
  ESCALATED: 'bg-rose-100 text-rose-800 border-rose-200',
};

export default function StatusBadge({ status }) {
  const normalized = String(status || 'UNKNOWN').toUpperCase();
  const style =
    STATUS_STYLES[normalized] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}
    >
      {normalized}
    </span>
  );
}
