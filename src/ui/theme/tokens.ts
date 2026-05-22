import { Platform } from 'react-native';

// UI-SPEC §"Spacing Scale" L36-44
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64,
} as const;

// UI-SPEC §"Typography" L57-62 (4 roles).
// `display`/`label` default to tabular-nums for numeric values (UI-SPEC L73);
// consumed by 01-01b's Text primitive.
export const typography = {
  body: { size: 16, weight: '400' as const, lineHeight: 24 },
  label: { size: 14, weight: '600' as const, lineHeight: 20, fontVariant: ['tabular-nums'] as const },
  heading: { size: 20, weight: '600' as const, lineHeight: 24 },
  display: { size: 28, weight: '600' as const, lineHeight: 32, fontVariant: ['tabular-nums'] as const },
} as const;

// UI-SPEC L29
export const fontFamily = {
  default: Platform.select({ ios: 'System', android: 'Roboto', default: 'System' }),
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
};

// UI-SPEC §"Color" L97-117 — 60/30/10 palette, now a DUAL-theme token set (D-10).
// `dark` is the original Phase-1/3 palette (unchanged values); `light` is the new
// mirror with IDENTICAL role keys (UI-SPEC §Color light-theme table). The 60/30/10
// split is preserved in both — only a second value per role is introduced, no new
// roles. Primitives MUST read these through `useTheme()` (ThemeContext), never the
// static export, so a theme switch re-colors the whole UI.

/** The structural shape both theme sets share. `ColorTheme` is the role contract. */
export type ColorTheme = {
  bgInk: string;
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  destructive: string;
  bar: {
    legend: string;
    high: string;
    mid: string;
    low: string;
    muted: string;
  };
};

// Dark theme — the existing values (UI-SPEC §Color "Dark theme" L97-106), unchanged.
const dark: ColorTheme = {
  // 60% dominant
  bgInk: '#0F1419',
  // 30% secondary
  surface: '#1B2330',
  surfaceElevated: '#262F3D',
  textPrimary: '#FFFFFF',
  textMuted: '#A0AAB4',
  // 10% accent — UI-SPEC L91-95
  accent: '#22C55E',
  // Destructive — UI-SPEC L88
  destructive: '#EF4444',
  // Attribute-bar data colors — UI-SPEC L97-105
  bar: {
    legend: '#22C55E', // 80-99
    high: '#84CC16', // 70-79
    mid: '#EAB308', // 60-69
    low: '#F97316', // 50-59
    muted: '#A0AAB4', // <50
  },
};

// Light theme — new mirror (UI-SPEC §Color "Light theme" L108-117). Same role
// keys; darker accent/destructive/bar bands for AA contrast on light surfaces.
const light: ColorTheme = {
  // 60% dominant
  bgInk: '#F7F8FA',
  // 30% secondary
  surface: '#FFFFFF',
  surfaceElevated: '#EDEFF3',
  textPrimary: '#0F1419',
  textMuted: '#5B6573',
  // 10% accent
  accent: '#16A34A',
  // Destructive
  destructive: '#DC2626',
  // Attribute-bar data colors (darkened one step for contrast on light)
  bar: {
    legend: '#16A34A', // 80-99
    high: '#65A30D', // 70-79
    mid: '#CA8A04', // 60-69
    low: '#EA580C', // 50-59
    muted: '#5B6573', // <50
  },
};

/** Both theme sets, keyed by scheme. Identical role-key structure (asserted in test). */
export const themes = { light, dark } as const;

/** Return the active `colors` object for a resolved color scheme. */
export function getTheme(scheme: 'light' | 'dark'): ColorTheme {
  return themes[scheme];
}

// Back-compat static export — `colors` defaults to the DARK set so any not-yet-
// migrated static reference (and the no-provider `useTheme()` fallback) keeps the
// original Phase-1/3 appearance. Runtime color MUST come from `useTheme()`.
export const colors: ColorTheme = dark;

// Hard floor — UI-SPEC L48
export const TOUCH_TARGET_MIN = 44;
