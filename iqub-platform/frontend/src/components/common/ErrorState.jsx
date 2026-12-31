import { Button } from '../ui/Button';

export function ErrorState({
  title = 'Something went wrong',
  description = 'Please check your connection and try again.',
  onRetry = null,
  retryLabel = 'Retry',
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-card border border-red-200 bg-red-50 p-6 text-center"
    >
      <h2 className="text-base font-semibold text-red-900">{title}</h2>
      <p className="max-w-md text-sm text-red-800">{description}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
