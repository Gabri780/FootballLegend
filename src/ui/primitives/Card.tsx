import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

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
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.base,
        { backgroundColor: elevated ? colors.surfaceElevated : colors.surface },
        accent ? { borderLeftWidth: 1, borderLeftColor: colors.accent } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 12,
    padding: spacing.md,
  },
});
