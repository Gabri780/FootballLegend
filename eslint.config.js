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
      // src/content/internal/** (real-name packs) are gitignored (legal release
      // blocker) and ABSENT on a clean checkout / CI. The Metro resolver
      // (metro.config.js) redirects these imports to an empty stub at build time
      // when EXPO_PUBLIC_USE_REAL_NAMES !== 'true', so the static path never
      // resolves on disk in CI. Tell the import resolver to skip them — otherwise
      // lint is green locally (files present) but RED in CI (files absent). #INFRA-04
      'import/no-unresolved': ['error', { ignore: ['internal/.*\\.json$'] }],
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
  // The headless balance harness (tools/balance-sim/**) lives OUTSIDE src/, so the
  // boundaries plugin (scoped to src/) doesn't cover it. It MUST import only from
  // src/domain/ — pulling src/ui, src/stores, the MMKV save store, or any React
  // Native module would break the pure-Node CLI. Guard it explicitly so a stray
  // import fails lint, not just at runtime in CI. (Plan 05 — flat-config equivalent
  // of the planned .eslintrc.js override; this repo migrated to eslint.config.js.)
  {
    files: ['tools/balance-sim/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            '**/src/ui/**',
            '**/src/stores/**',
            '**/src/persistence/mmkv*',
            'react',
            'react-native',
            'react-native-mmkv',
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
