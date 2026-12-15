/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F5F5F7',
        card: '#FFFFFF',
        inset: '#F2F2F7',
        hairline: '#E5E5EA',
        ink: '#0A0A0B',
        ink2: '#6E6E73',
        ink3: '#A1A1A6',
        accent: '#007AFF',
        accentSoft: '#EBF3FF',
        accentEdge: '#D6E4FF',
        good: '#1DB954',
        goodSoft: '#EAF8F0',
        badSoft: '#FDEDED',
        warn: '#C77700',
        bad: '#D93A3A',
      },
      fontFamily: {
        sans: [
          'Inter Variable',
          'Inter',
          'Noto Sans KR',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      borderRadius: {
        card: '22px',
        btn: '16px',
        chip: '12px',
      },
      boxShadow: {
        hero: '0 1px 2px rgba(16,24,40,.04), 0 12px 32px -12px rgba(0,90,200,.14)',
        pill: '0 10px 30px -8px rgba(0,0,0,.18), 0 1px 2px rgba(0,0,0,.06)',
        lift: '0 18px 42px -18px rgba(10,20,40,.28)',
      },
    },
  },
  plugins: [],
}
