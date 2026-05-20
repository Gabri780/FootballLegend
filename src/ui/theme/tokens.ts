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

// UI-SPEC §"Color" L82-105 — 60/30/10 palette.
export const colors = {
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
} as const;

// Hard floor — UI-SPEC L48
export const TOUCH_TARGET_MIN = 44;
