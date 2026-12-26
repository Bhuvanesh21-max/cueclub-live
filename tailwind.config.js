/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        club: {
          bg: '#0b1120',
          surface: '#111a2e',
          card: '#162036',
          elevated: '#1d2944',
          border: '#253554',
        },
        felt: {
          dark: '#0a3a24',
          DEFAULT: '#0f5132',
          mid: '#0c6b43',
          bright: '#059669',
          glow: '#10b981',
        },
        gold: {
          DEFAULT: '#eab308',
          bright: '#facc15',
          dim: '#a16207',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Barlow Condensed"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        felt: 'inset 0 2px 24px rgba(0, 0, 0, 0.45), 0 8px 30px rgba(0, 0, 0, 0.35)',
        gold: '0 0 0 1px rgba(234, 179, 8, 0.45), 0 8px 24px rgba(234, 179, 8, 0.16)',
        ball: 'inset -3px -5px 8px rgba(0, 0, 0, 0.48), inset 3px 3px 6px rgba(255, 255, 255, 0.32), 0 4px 10px rgba(0, 0, 0, 0.45)',
      },
    },
  },
  plugins: [],
};
