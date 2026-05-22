import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { typography } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

type Variant = 'body' | 'label' | 'heading' | 'display';
type ColorKey = 'textPrimary' | 'textMuted' | 'accent' | 'destructive';

interface TextProps extends RNTextProps {
  variant?: Variant;
  /** Force tabular-nums (UI-SPEC L73). Variants label/display already include it. */
  tabular?: boolean;
  color?: ColorKey;
}

/**
 * Typography primitive — consumes tokens.typography for all four variants
 * (UI-SPEC §Typography L57-62). Never sets allowFontScaling=false (UI-SPEC L75)
 * so Phase 4's large-text accessibility is not pre-broken.
 */
export function Text({
  variant = 'body',
  tabular = false,
  color = 'textPrimary',
  style,
  ...rest
}: TextProps) {
  const { colors } = useTheme();
  const spec = typography[variant];
  const forceTabular = tabular || 'fontVariant' in spec;
  return (
    <RNText
      style={[
        {
          fontSize: spec.size,
          fontWeight: spec.weight,
          lineHeight: spec.lineHeight,
          color: colors[color],
        },
        forceTabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
      {...rest}
    />
  );
}
