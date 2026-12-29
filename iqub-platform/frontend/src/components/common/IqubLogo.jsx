import primaryLogo from '../../assets/brand/iqub-logo.png';
import horizontalLogo from '../../assets/brand/iqub-logo-horizontal.png';
import iconLogo from '../../assets/brand/iqub-icon.png';
import darkLogo from '../../assets/brand/iqub-logo-dark.png';

const VARIANT_SOURCES = {
  primary: primaryLogo,
  horizontal: horizontalLogo,
  icon: iconLogo,
  dark: darkLogo,
};

const VARIANT_DEFAULT_CLASSES = {
  primary: 'h-24 w-auto object-contain',
  horizontal: 'h-10 w-auto object-contain',
  icon: 'h-10 w-10 object-contain',
  dark: 'h-12 w-auto object-contain',
};

/**
 * Displays the official Digital Ethiopian Iqub brand logo variations.
 * Sources are imported statically from src/assets/brand/ so Vite bundles them cleanly.
 */
export function IqubLogo({ variant = 'primary', alt = 'Digital Ethiopian Iqub', className = '' }) {
  const src = VARIANT_SOURCES[variant] || VARIANT_SOURCES.primary;
  const defaultClass = VARIANT_DEFAULT_CLASSES[variant] || VARIANT_DEFAULT_CLASSES.primary;

  return <img src={src} alt={alt} className={`${defaultClass} ${className}`.trim()} />;
}
