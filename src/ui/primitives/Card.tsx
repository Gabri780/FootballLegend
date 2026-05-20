import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, spacing } from '@/ui/theme/tokens';

interface CardProps {
  children: ReactNode;
  /** Raise to the elevated surface tone (UI-SPEC L84). */
  elevated?: boolean;
  /** Add a 1px accent left border (UI-SPEC L92). */
  accent?: boolean;
  style?: ViewStyle;
}

/**
 * Container primitive (UI-SPEC §Design System) — rounded surface block used for
 * the funnel summary, specialty options, and the FIFA-card preview. Pure layout;
 * never renders raw text (callers compose Text inside).
 */
export function Card({ children, elevated = false, accent = false, style }: CardProps) {
  return (
    <View
      style={[
        styles.base,
        elevated ? styles.elevated : null,
        accent ? styles.accent : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
  },
  elevated: {
    backgroundColor: colors.surfaceElevated,
  },
  accent: {
    borderLeftWidth: 1,
    borderLeftColor: colors.accent,
  },
});
