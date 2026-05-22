import { Linter } from 'eslint';
// The plugin ships no type declarations; it is a CommonJS ESLint plugin object.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const rnA11y = require('eslint-plugin-react-native-a11y') as NonNullable<
  Linter.Config['plugins']
>[string];

/**
 * 04-02 Task 3 — the CD-04 accessibility lint gate must have TEETH (the Phase-1
 * "teeth confirmed" discipline). This runs ESLint programmatically with the SAME
 * rule wired into eslint.config.js (`react-native-a11y/has-valid-accessibility-
 * descriptors` at error level) against two inline fixtures:
 *   - an UNLABELED interactive control (Pressable) → MUST report an error,
 *   - a LABELED control (accessibilityRole + accessibilityLabel) → MUST report none.
 * If the gate ever loses teeth (rule removed/downgraded), the first case fails.
 */
const RULE = 'react-native-a11y/has-valid-accessibility-descriptors';

function lintJsx(source: string): Linter.LintMessage[] {
  const linter = new Linter({ configType: 'flat' });
  return linter.verify(source, [
    {
      plugins: { 'react-native-a11y': rnA11y },
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      rules: { [RULE]: 'error' },
    },
  ]);
}

describe('a11y lint gate (CD-04)', () => {
  it('reports an error on an unlabeled interactive Pressable', () => {
    const messages = lintJsx('const x = <Pressable onPress={f} />;');
    const a11yErrors = messages.filter((m) => m.ruleId === RULE);
    expect(a11yErrors.length).toBeGreaterThan(0);
    expect(a11yErrors[0].severity).toBe(2); // error level — fails --max-warnings 0
  });

  it('reports no error on a labeled Pressable (role + label)', () => {
    const messages = lintJsx(
      'const x = <Pressable onPress={f} accessibilityRole="button" accessibilityLabel="Go" />;',
    );
    expect(messages.filter((m) => m.ruleId === RULE)).toHaveLength(0);
  });

  it('also enforces an accessibility descriptor on a TextInput', () => {
    const unlabeled = lintJsx('const x = <TextInput value={v} />;');
    const labeled = lintJsx('const x = <TextInput value={v} accessibilityLabel="Name" />;');
    expect(unlabeled.filter((m) => m.ruleId === RULE).length).toBeGreaterThan(0);
    expect(labeled.filter((m) => m.ruleId === RULE)).toHaveLength(0);
  });
});
