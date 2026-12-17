import Button from './Button';

export default function ErrorState({
  title = 'Unable to load data',
  message = 'An unexpected error occurred. Please try again.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center py-10 px-4 text-center border border-rose-200 rounded-xl bg-rose-50"
    >
      <h3 className="text-sm font-semibold text-rose-900">{title}</h3>
      <p className="mt-1 text-sm text-rose-700 max-w-md">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}
