import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { colors, spacing } from '@/ui/theme/tokens';

interface BarProps {
  value: number;
  max?: number;
  /** Already-resolved string — caller does t() (no raw literals reach here). */
  label: string;
}

/**
 * Value-banded attribute bar (UI-SPEC L97-105) — label left, numeric value right
 * (tabular), middle fill width = value/max with a band-keyed color:
 *   80-99 legend · 70-79 high · 60-69 mid · 50-59 low · <50 muted.
 * Used by the Confirm screen's FIFA-card face preview.
 */
export function Bar({ value, max = 99, label }: BarProps) {
  const ratio = Math.max(0, Math.min(1, value / max));
  const fillColor = colorForValue(value);
  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text variant="label" color="textMuted">
          {label}
        </Text>
        <Text variant="label" tabular>
          {String(value)}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: fillColor }]} />
      </View>
    </View>
  );
}

/** Map a 1-99 attribute value to its UI-SPEC band color. */
function colorForValue(value: number): string {
  if (value >= 80) return colors.bar.legend;
  if (value >= 70) return colors.bar.high;
  if (value >= 60) return colors.bar.mid;
  if (value >= 50) return colors.bar.low;
  return colors.bar.muted;
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceElevated,
    overflow: 'hidden',
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
});
