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
          muted: '#f8fafc',
        },
      },
      borderRadius: {
        control: '0.5rem',
        card: '0.75rem',
      },
    },
  },
  plugins: [],
};
