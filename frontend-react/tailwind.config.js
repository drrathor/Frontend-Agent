/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        violet: { DEFAULT: '#4A90E2', 2: '#5BA3F5', light: 'rgba(74,144,226,0.15)' },
        cyan:   { DEFAULT: '#4A90E2', light: 'rgba(74,144,226,0.10)' },
        emerald:{ DEFAULT: '#10b981', light: 'rgba(16,185,129,0.12)' },
        amber:  { DEFAULT: '#f59e0b', light: 'rgba(245,158,11,0.12)' },
        rose:   { DEFAULT: '#f43f5e', light: 'rgba(244,63,94,0.12)' },
        pink:   { DEFAULT: '#6B9FD4', light: 'rgba(107,159,212,0.12)' },
        bg: {
          dark:  '#1A2332',
          dark2: '#1F2A3A',
          dark3: '#243042',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      backdropBlur: { xs: '4px' },
      animation: {
        'drift':        'drift 20s ease-in-out infinite',
        'pulse-dot':    'pulse-dot 2s infinite',
        'float':        'float 4s ease-in-out infinite',
        'shimmer':      'shimmer 2.5s ease infinite',
        'fade-up':      'fade-up 0.5s cubic-bezier(0.23,1,0.32,1) both',
        'spin-slow':    'spin 8s linear infinite',
        'gradient':     'gradient-flow 5s ease infinite',
        'counter':      'counter-up 0.6s ease both',
      },
      keyframes: {
        drift:          { '0%,100%':{ transform:'translate(0,0) scale(1)' }, '50%':{ transform:'translate(40px,30px) scale(1.08)' } },
        'pulse-dot':    { '0%,100%':{ opacity:'1', transform:'scale(1)' }, '50%':{ opacity:'0.5', transform:'scale(0.85)' } },
        float:          { '0%,100%':{ transform:'translateY(0px)' }, '50%':{ transform:'translateY(-8px)' } },
        shimmer:        { '0%':{ backgroundPosition:'-200% center' }, '100%':{ backgroundPosition:'200% center' } },
        'fade-up':      { from:{ opacity:'0', transform:'translateY(24px)' }, to:{ opacity:'1', transform:'translateY(0)' } },
        'gradient-flow':{ '0%,100%':{ backgroundPosition:'0% 50%' }, '50%':{ backgroundPosition:'100% 50%' } },
        'counter-up':   { from:{ opacity:'0', transform:'translateY(12px)' }, to:{ opacity:'1', transform:'translateY(0)' } },
      },
      boxShadow: {
        'glow-violet': '0 0 40px rgba(74,144,226,0.20)',
        'glow-cyan':   '0 0 40px rgba(74,144,226,0.15)',
        'card':        '0 4px 32px rgba(0,0,0,0.4)',
      },
    },
  },
  plugins: [],
}
