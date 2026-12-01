/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          950: '#05070d',
          900: '#080d16',
          850: '#0a1220',
          800: '#0d1726',
          700: '#122137',
          600: '#1a2d49',
          500: '#243c5f',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        glow: '0 0 42px rgba(59, 130, 246, 0.35)',
        'glow-sm': '0 8px 26px rgba(37, 99, 235, 0.38)',
        panel: '0 24px 60px -20px rgba(0, 0, 0, 0.85)',
      },
      backgroundImage: {
        brand: 'linear-gradient(120deg, #1d4ed8 0%, #2563eb 45%, #06b6d4 100%)',
        'brand-soft':
          'radial-gradient(120% 120% at 0% 0%, rgba(37, 99, 235, 0.35) 0%, rgba(8, 13, 22, 0) 55%)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          from: { opacity: '0', transform: 'translateX(-16px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'toast-in': {
          from: { opacity: '0', transform: 'translateY(-8px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.25s ease-out both',
        'slide-up': 'slide-up 0.3s cubic-bezier(0.16, 1, 0.3, 1) both',
        'slide-in': 'slide-in 0.28s cubic-bezier(0.16, 1, 0.3, 1) both',
        'scale-in': 'scale-in 0.18s ease-out both',
        'toast-in': 'toast-in 0.22s ease-out both',
      },
    },
  },
  plugins: [],
};
