import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

interface PillProps {
  /** Already-resolved string — caller does t() (no raw literals reach here). */
  label: string;
  /** Optional text color override (defaults to textMuted). */
  color?: string;
}

/**
 * Compact tag primitive (UI-SPEC §Design System) — used for league tiers and the
 * specialty sub-stat boost previews. Elevated surface chip with a label-variant
 * Text child.
 */
export function Pill({ label, color }: PillProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: colors.surfaceElevated }]}>
      <Text variant="label" style={{ color: color ?? colors.textMuted }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
});
