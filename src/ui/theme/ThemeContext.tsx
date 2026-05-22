import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme, type ColorSchemeName } from 'react-native';
import { createMMKV } from 'react-native-mmkv';
import { getTheme, type ColorTheme } from './tokens';

/**
 * Theme context (D-10). Provides the active `colors` object (dark or light) to
 * every primitive via `useTheme()`, threaded WITHOUT changing any primitive's
 * public props. The active scheme follows the OS (`useColorScheme()`) by default;
 * a manual override (`system | light | dark`) is persisted to MMKV under a
 * DEVICE-GLOBAL key — NOT the SaveEnvelope, which spans all career slots, whereas
 * a theme preference is per-device (UI-SPEC §Color L94).
 *
 * Re-exported `getTheme` keeps the token-module entry point single.
 */
export { getTheme };

export type ThemeOverride = 'system' | 'light' | 'dark';

/** Device-global theme-override preference key (reuses the durable save instance). */
const THEME_OVERRIDE_KEY = 'ui.theme.override';
const mmkv = createMMKV({ id: 'football-legend-save' });

const VALID_OVERRIDES: readonly ThemeOverride[] = ['system', 'light', 'dark'];

/**
 * Read the persisted override, validated against the closed set (T-04-02-01). Any
 * unexpected on-disk value fails safe to `'system'` (follow the OS scheme).
 */
function readOverride(): ThemeOverride {
  const raw = mmkv.getString(THEME_OVERRIDE_KEY);
  return raw != null && (VALID_OVERRIDES as readonly string[]).includes(raw)
    ? (raw as ThemeOverride)
    : 'system';
}

function persistOverride(override: ThemeOverride): void {
  mmkv.set(THEME_OVERRIDE_KEY, override);
}

interface ThemeContextValue {
  /** The active color set — what primitives read. */
  colors: ColorTheme;
  /** The resolved scheme after applying the override over the OS scheme. */
  scheme: 'light' | 'dark';
  /** The current manual override (`system` means "follow the OS"). */
  override: ThemeOverride;
  /** Change + persist the override (Ajustes theme row). */
  setOverride: (next: ThemeOverride) => void;
}

/** Resolve the effective scheme: an explicit override wins; `system` follows the OS. */
function resolveScheme(override: ThemeOverride, os: ColorSchemeName): 'light' | 'dark' {
  if (override === 'light' || override === 'dark') return override;
  return os === 'light' ? 'light' : 'dark'; // default-dark when the OS scheme is unknown/unspecified
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const osScheme = useColorScheme();
  const [override, setOverrideState] = useState<ThemeOverride>(() => readOverride());

  // Keep the in-memory override in sync if it was changed on disk between mounts.
  useEffect(() => {
    setOverrideState(readOverride());
  }, []);

  const setOverride = useCallback((next: ThemeOverride) => {
    persistOverride(next);
    setOverrideState(next);
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const scheme = resolveScheme(override, osScheme);
    return { colors: getTheme(scheme), scheme, override, setOverride };
  }, [override, osScheme, setOverride]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Read the active theme. When rendered OUTSIDE a `ThemeProvider` (e.g. an isolated
 * component test that does not wrap one), fall back to the dark theme so primitives
 * keep their original Phase-1/3 appearance — the public-prop contract is unchanged.
 */
export function useTheme(): { colors: ColorTheme } {
  const ctx = useContext(ThemeContext);
  if (ctx == null) return { colors: getTheme('dark') };
  return { colors: ctx.colors };
}

/**
 * Full theme accessor (override + setter) for the Ajustes theme-override row. Like
 * `useTheme()` it falls back to a no-op `system`/dark default outside a provider.
 */
export function useThemeOverride(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (ctx == null) {
    return { colors: getTheme('dark'), scheme: 'dark', override: 'system', setOverride: () => undefined };
  }
  return ctx;
}
