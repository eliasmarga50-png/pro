export function LoadingState({ message = 'Loading...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[140px] items-center justify-center rounded-card border border-slate-200 bg-white p-6 text-sm text-slate-600"
    >
      {message}
    </div>
  );
}
