/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0f766e',
          hover: '#115e59',
          soft: '#f0fdfa',
        },
        accent: {
          DEFAULT: '#b45309',
          soft: '#fef3c7',
        },
        surface: {
          DEFAULT: '#ffffff',
          muted: '#065f46',
        },
      },
      borderRadius: {
        control: '0.5rem',
        card: '0.75rem',
        panel: '1rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 12px 32px -12px rgba(15, 23, 42, 0.12)',
      },
      keyframes: {
        'fade-in-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translate3d(0px, 0px, 0px) scale(1)' },
          '25%': { transform: 'translate3d(6px, -10px, 0px) scale(1.01)' },
          '50%': { transform: 'translate3d(0px, -14px, 0px) scale(1.015)' },
          '75%': { transform: 'translate3d(-6px, -8px, 0px) scale(1.008)' },
        },
      },
      animation: {
        'fade-in-up': 'fade-in-up 0.35s ease-out both',
        'float-slow': 'float-slow 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
