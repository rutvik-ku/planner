/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        night: {
          950: '#040a08',
          900: '#07110e',
          850: '#0a1814',
          800: '#0e221c',
        },
        aurora: {
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        glass: '0 20px 50px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(167, 243, 208, 0.14)',
        emeraldGlow: '0 0 28px rgba(52, 211, 153, 0.25), inset 0 1px 0 rgba(110, 231, 183, 0.28)',
        amberGlow: '0 0 20px rgba(245, 158, 11, 0.18), inset 0 1px 0 rgba(251, 191, 36, 0.22)',
      },
      borderRadius: {
        glass: '22px',
      },
    },
  },
  plugins: [],
};
