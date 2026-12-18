const v = (n) => `var(--${n})`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        surface2: v('surface-2'),
        ink: v('text'),
        muted: v('muted'),
        accent: v('accent'),
        accent2: v('accent-2'),
        mint: v('mint'),
        onaccent: v('on-accent'),
        line: v('line'),
        danger: v('danger'),
        success: v('success'),
        warn: v('warn'),
      },
      boxShadow: {
        soft: '0 1px 2px rgba(37,43,43,0.04), 0 6px 16px rgba(37,43,43,0.04)',
      },
      borderRadius: {
        card: '20px',
      },
    },
  },
};
