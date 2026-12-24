const STATUS_STYLES = {
  VERIFIED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  OPEN: 'bg-sky-50 text-sky-800 border-sky-200',
  READY_FOR_DRAW: 'bg-sky-50 text-sky-800 border-sky-200',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  RETRY_PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  REJECTED: 'bg-red-50 text-red-800 border-red-200',
  NONE: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function StatusBadge({ status = 'NONE', label }) {
  const normalized = String(status || 'NONE').toUpperCase();
  const style = STATUS_STYLES[normalized] || STATUS_STYLES.NONE;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      {label || normalized}
    </span>
  );
}
