/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  /** Day / Night is one attribute on <html> (see src/lib/theme.ts), so `dark:` follows data-theme. */
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      /** glass-gradient alpha stops (from/via/to-[#hex]/62 · /72) used by the v12.1 scrolled navbar */
      opacity: { 62: '0.62', 72: '0.72' },
      /**
       * Every colour is a CSS variable holding an "r g b" triple, so Day and Night are one switch
       * (`data-theme` on <html>) and opacity modifiers (`bg-accent/20`) still work.
       */
      colors: {
        canvas: 'rgb(var(--c-canvas) / <alpha-value>)',
        card: 'rgb(var(--c-card) / <alpha-value>)',
        inset: 'rgb(var(--c-inset) / <alpha-value>)',
        hairline: 'rgb(var(--c-hairline) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
        ink2: 'rgb(var(--c-ink2) / <alpha-value>)',
        ink3: 'rgb(var(--c-ink3) / <alpha-value>)',
        accent: 'rgb(var(--c-accent) / <alpha-value>)',
        accentSoft: 'rgb(var(--c-accent-soft) / <alpha-value>)',
        accentEdge: 'rgb(var(--c-accent-edge) / <alpha-value>)',
        good: 'rgb(var(--c-good) / <alpha-value>)',
        goodSoft: 'rgb(var(--c-good-soft) / <alpha-value>)',
        bad: 'rgb(var(--c-bad) / <alpha-value>)',
        badSoft: 'rgb(var(--c-bad-soft) / <alpha-value>)',
        warn: 'rgb(var(--c-warn) / <alpha-value>)',
        /** pressed row, progress track, inactive dots, sheet grabber */
        active: 'rgb(var(--c-active) / <alpha-value>)',
        track: 'rgb(var(--c-track) / <alpha-value>)',
        dot: 'rgb(var(--c-dot) / <alpha-value>)',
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
        hero: 'var(--shadow-hero)',
        pill: 'var(--shadow-pill)',
        lift: 'var(--shadow-lift)',
      },
    },
  },
  plugins: [],
}
