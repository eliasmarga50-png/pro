const VARIANT_CLASSES = {
  primary: 'bg-brand text-white border-transparent hover:bg-brand-hover focus-visible:ring-brand',
  secondary:
    'bg-slate-700 text-white border-transparent hover:bg-slate-800 focus-visible:ring-slate-600',
  outline: 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100 focus-visible:ring-brand',
  danger: 'bg-red-700 text-white border-transparent hover:bg-red-800 focus-visible:ring-red-600',
};

const SIZE_CLASSES = {
  sm: 'min-h-[36px] px-3 text-xs',
  md: 'min-h-[44px] px-4 text-sm',
  lg: 'min-h-[48px] px-5 text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  loadingLabel = 'Working...',
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...rest
}) {
  const isDisabled = disabled || isLoading;
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-control border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${variantClass} ${sizeClass} ${className}`.trim()}
      {...rest}
    >
      {isLoading ? loadingLabel : children}
    </button>
  );
}
