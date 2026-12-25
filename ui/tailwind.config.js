const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** The colour values live in src/index.css, so a re-theme never touches a component. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: { ultrawide: { raw: '(min-aspect-ratio: 2/1)' } }, // 2560x1080, 3440x1440
      colors: {
        canvas: token('canvas'),
        card: token('card'),
        raised: token('raised'),
        line: token('line'),
        edge: token('edge'),
        ink: token('ink'),
        soft: token('soft'),
        mute: token('mute'),
        accent: { DEFAULT: token('accent'), bright: token('accent-bright'), muted: token('accent-muted'), ink: token('accent-ink') },
        good: token('good'),
        warn: token('warn'),
      },
      fontFamily: {
        sans: ['"Inter Variable"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'Consolas', 'monospace'],
      },
      fontSize: {
        label: ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.04em' }],
        body: ['0.8125rem', { lineHeight: '1.25rem' }],
      },
      keyframes: {
        enter: { from: { opacity: '0', transform: 'translateY(0.375rem)' }, to: { opacity: '1', transform: 'none' } },
        pop: { from: { opacity: '0', transform: 'scale(0.97)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: { enter: 'enter 180ms ease-out', pop: 'pop 140ms ease-out' },
    },
  },
};
