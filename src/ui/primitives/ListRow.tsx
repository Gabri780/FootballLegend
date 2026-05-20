import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, spacing } from '@/ui/theme/tokens';

interface ListRowProps {
  children: ReactNode;
  onPress: () => void;
  /** Selected rows carry a 4px accent left border (UI-SPEC L93). */
  selected?: boolean;
  icon?: LucideIcon;
  iconColor?: string;
  /** Mandatory — rows are the funnel's primary control (accessibility floor). */
  accessibilityLabel: string;
}

/**
 * Tappable list-row primitive (UI-SPEC L240 — 48pt row height). Used for the
 * country / position / club pickers. The selected state paints a 4px accent
 * left border + elevated background; an optional leading icon sits left.
 */
export function ListRow({
  children,
  onPress,
  selected = false,
  icon: Icon,
  iconColor = colors.textMuted,
  accessibilityLabel,
}: ListRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.row, selected ? styles.selected : null]}
    >
      {Icon ? <Icon size={20} strokeWidth={1.75} color={iconColor} /> : null}
      <View style={styles.content}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
  },
  selected: {
    borderLeftColor: colors.accent,
    backgroundColor: colors.surfaceElevated,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: spacing.sm,
  },
});
