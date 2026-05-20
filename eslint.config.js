// ESLint flat config (ESLint 10 dropped legacy .eslintrc support).
// Enforces the two Phase-1 architectural lint rules from the FIRST commit:
//   - i18next/no-literal-string (jsx-text-only) — INFRA-03, no raw JSX text
//   - boundaries/element-types — domain isolation (src/domain must stay pure)
// Rule content mirrors 01-PATTERNS.md L944-967; migrated to flat config because
// the locked eslint@^10 has no eslintrc support.
const expoFlat = require('eslint-config-expo/flat');
const i18next = require('eslint-plugin-i18next');
const boundaries = require('eslint-plugin-boundaries');

module.exports = [
  {
    ignores: [
      'node_modules/**',
      'android/**',
      'ios/**',
      'coverage/**',
      'dist/**',
      '.expo/**',
    ],
  },
  ...expoFlat,
  {
    files: ['src/**/*.{ts,tsx}', 'App.tsx'],
    plugins: {
      i18next,
      boundaries,
    },
    settings: {
      'boundaries/elements': [
        { type: 'domain', pattern: 'src/domain/*' },
        { type: 'ui', pattern: 'src/ui/*' },
        { type: 'stores', pattern: 'src/stores/*' },
        { type: 'persistence', pattern: 'src/persistence/*' },
        { type: 'platform', pattern: 'src/platform/*' },
      ],
    },
    rules: {
      'i18next/no-literal-string': ['error', { mode: 'jsx-text-only' }],
      'boundaries/element-types': [
        'error',
        {
          default: 'allow',
          rules: [
            { from: 'domain', disallow: ['ui', 'stores', 'persistence', 'platform'] },
            { from: 'persistence', disallow: ['ui'] },
            { from: 'stores', disallow: ['ui'] },
          ],
        },
      ],
    },
  },
  // src/domain must never use Math.random — the seeded Rng is the only randomness source.
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded Rng (src/domain/rng) — Math.random breaks determinism.' },
      ],
    },
  },
];
