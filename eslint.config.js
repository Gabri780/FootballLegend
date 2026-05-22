// ESLint flat config (ESLint 10 dropped legacy .eslintrc support).
// Enforces the two Phase-1 architectural lint rules from the FIRST commit:
//   - i18next/no-literal-string (jsx-text-only) — INFRA-03, no raw JSX text
//   - boundaries/element-types — domain isolation (src/domain must stay pure)
// Rule content mirrors 01-PATTERNS.md L944-967; migrated to flat config because
// the locked eslint@^10 has no eslintrc support.
const expoFlat = require('eslint-config-expo/flat');
const i18next = require('eslint-plugin-i18next');
const boundaries = require('eslint-plugin-boundaries');
const rnA11y = require('eslint-plugin-react-native-a11y');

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
      'react-native-a11y': rnA11y,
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
      // INFRA-04: src/content/internal/<x>.json imports now resolve to TRACKED,
      // real-name-free stubs committed at those paths (realNames.json = {},
      // countries.json = {}, leagues/eredivisie.real.json = ID-only). They exist
      // on a clean checkout, so `import/no-unresolved` needs no ignore exception —
      // the real names live only in gitignored *.private.json sidecars that no
      // source file imports statically. Keeping the rule un-suppressed means a
      // genuinely missing internal import would still fail lint.
      'i18next/no-literal-string': ['error', { mode: 'jsx-text-only' }],
      // CD-04 / UI-02 accessibility gate: every interactive control (Pressable /
      // Touchable* + TextInput) MUST carry an a11y descriptor — accessibilityRole,
      // role, accessibilityLabel, accessibilityActions, or accessible. The primitives
      // (IconButton/ListRow/Button) already require accessibilityLabel as a prop; this
      // rule extends the discipline to ALL src/ touchables and fails the build
      // (error level) under the existing `npm run lint --max-warnings 0`. Labels are
      // locale keys via t() (INFRA-03). The lint gate's teeth are proven by
      // tests/ui/a11yLintGate.test.ts.
      'react-native-a11y/has-valid-accessibility-descriptors': 'error',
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
