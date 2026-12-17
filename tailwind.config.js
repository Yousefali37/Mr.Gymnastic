const v = (n) => `var(--${n})`;
export default { content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: { colors: { bg: v('bg'), surface: v('surface'), ink: v('text'), accent: v('accent'), onaccent: v('on-accent') } } } };
