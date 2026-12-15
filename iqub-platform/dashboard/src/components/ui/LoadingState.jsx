export default function LoadingState({ label = 'Loading data...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center py-12 px-4 text-center"
    >
      <div
        className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"
        aria-hidden="true"
      />
      <p className="mt-3 text-sm text-slate-600">{label}</p>
    </div>
  );
}
