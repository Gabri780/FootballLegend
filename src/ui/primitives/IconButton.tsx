import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { TOUCH_TARGET_MIN } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

type IconButtonVariant = 'neutral' | 'accent';
type IconSize = 20 | 24 | 32;

interface IconButtonProps {
  icon: LucideIcon;
  onPress: () => void;
  /** Mandatory — icon-only controls have no visible label (UI-SPEC accessibility floor). */
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  size?: IconSize;
  disabled?: boolean;
}

/**
 * Icon-only control primitive wrapping lucide-react-native icons (stroke 1.75,
 * default size 24 — UI-SPEC §Design System). Padded to the 44pt touch floor
 * (UI-SPEC L48) regardless of icon size.
 */
export function IconButton({
  icon: Icon,
  onPress,
  accessibilityLabel,
  variant = 'neutral',
  size = 24,
  disabled = false,
}: IconButtonProps) {
  const { colors } = useTheme();
  const color = variant === 'accent' ? colors.accent : colors.textPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      disabled={disabled}
      onPress={() => {
        if (!disabled) onPress();
      }}
      style={[styles.base, disabled ? styles.disabled : null]}
    >
      <Icon size={size} strokeWidth={1.75} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
});
