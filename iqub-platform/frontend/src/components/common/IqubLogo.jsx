import primaryLogo from '../../assets/brand/primarylogo.png';

const VARIANT_DEFAULT_CLASSES = {
  primary: 'h-24 w-auto object-contain',
  horizontal: 'h-12 w-auto object-contain',
  icon: 'h-10 w-10 object-contain',
  dark: 'h-12 w-auto object-contain',
};

/**
 * Displays the official Digital Ethiopian Iqub primary logo.
 * Imported statically from src/assets/brand/primarylogo.png so Vite bundles it cleanly.
 */
export function IqubLogo({ variant = 'primary', alt = 'Digital Ethiopian Iqub', className = '' }) {
  const defaultClass = VARIANT_DEFAULT_CLASSES[variant] || VARIANT_DEFAULT_CLASSES.primary;

  return <img src={primaryLogo} alt={alt} className={`${defaultClass} ${className}`.trim()} />;
}
