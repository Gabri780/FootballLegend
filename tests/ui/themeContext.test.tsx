import { useEffect } from 'react';
import { Text as RNText } from 'react-native';
import { render } from '@testing-library/react-native';
import { getTheme, themes } from '@/ui/theme/tokens';
import { ThemeProvider, useTheme, useThemeOverride, type ThemeOverride } from '@/ui/theme/ThemeContext';

/**
 * 04-02 Task 1 — dual-theme tokens + ThemeContext (D-10). Proves:
 *   1. light/dark are distinct accent palettes,
 *   2. both expose the IDENTICAL set of role keys (no role drift),
 *   3. useTheme reads the active theme under a provider (and falls back to dark
 *      with no provider — the public-prop contract is unchanged for the ~20 screens).
 */
describe('theme tokens + ThemeContext', () => {
  it('returns distinct accents for light vs dark', () => {
    expect(getTheme('light').accent).toBe('#16A34A');
    expect(getTheme('dark').accent).toBe('#22C55E');
    expect(getTheme('light').accent).not.toBe(getTheme('dark').accent);
  });

  it('exposes the identical set of role keys in both themes (no role drift)', () => {
    const lightKeys = Object.keys(themes.light).sort();
    const darkKeys = Object.keys(themes.dark).sort();
    expect(lightKeys).toEqual(darkKeys);
    expect(Object.keys(themes.light.bar).sort()).toEqual(Object.keys(themes.dark.bar).sort());
  });

  it('useTheme falls back to the dark theme outside a provider', () => {
    function Probe() {
      const { colors } = useTheme();
      return <RNText>{colors.bgInk}</RNText>;
    }
    const { getByText } = render(<Probe />);
    expect(getByText(getTheme('dark').bgInk)).toBeTruthy(); // dark bgInk #0F1419
  });

  it('a component under ThemeProvider reads the OS scheme (light under jest-expo)', () => {
    function Probe() {
      const { colors } = useTheme();
      return <RNText>{colors.bgInk}</RNText>;
    }
    // jest-expo's useColorScheme reports 'light'; the provider follows the OS by
    // default ('system' override), so the probe reads the LIGHT background — proving
    // the provider re-colors relative to the dark no-provider fallback above.
    const { getByText } = render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(getByText(getTheme('light').bgInk)).toBeTruthy(); // light bgInk #F7F8FA
  });

  it('an explicit override re-colors regardless of the OS scheme', () => {
    function Probe() {
      const { colors } = useTheme();
      return <RNText>{colors.bgInk}</RNText>;
    }
    // Persist a 'dark' override, then a fresh provider must resolve to dark even
    // though the OS scheme is light — proving the manual override wins.
    const { getByText } = render(
      <ThemeProvider>
        <OverrideSetter to="dark" />
        <Probe />
      </ThemeProvider>,
    );
    expect(getByText(getTheme('dark').bgInk)).toBeTruthy();
  });
});

/** Test helper: set the theme override on mount. */
function OverrideSetter({ to }: { to: ThemeOverride }) {
  const { setOverride } = useThemeOverride();
  useEffect(() => {
    setOverride(to);
  }, [to, setOverride]);
  return null;
}
