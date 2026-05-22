import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { spacing, typography, TOUCH_TARGET_MIN, type ColorTheme } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

type ButtonVariant = 'accent' | 'outline' | 'destructive-outline' | 'neutral';

interface ButtonProps {
  /** Already-resolved string — caller does t() (no raw literals reach here). */
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
}

/**
 * Primary action primitive (UI-SPEC §Color — accent reserved for the single
 * primary CTA per screen). Minimum 44pt touch target (UI-SPEC L48).
 */
export function Button({ label, onPress, variant = 'accent', disabled = false }: ButtonProps) {
  const { colors } = useTheme();
  const { container, text } = variantStylesFor(colors)[variant];
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      disabled={disabled}
      onPress={() => {
        if (!disabled) onPress();
      }}
      style={[styles.base, container, disabled ? styles.disabled : null]}
    >
      <Text style={[styles.label, text]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: 8,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: typography.label.size,
    fontWeight: typography.label.weight,
    lineHeight: typography.label.lineHeight,
  },
  disabled: {
    opacity: 0.5,
  },
});

function variantStylesFor(
  colors: ColorTheme,
): Record<ButtonVariant, { container: ViewStyle; text: { color: string } }> {
  return {
    accent: {
      container: { backgroundColor: colors.accent },
      text: { color: colors.textPrimary },
    },
    outline: {
      container: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.textPrimary },
      text: { color: colors.textPrimary },
    },
    'destructive-outline': {
      container: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.destructive },
      text: { color: colors.destructive },
    },
    neutral: {
      container: { backgroundColor: colors.surface },
      text: { color: colors.textPrimary },
    },
  };
}
