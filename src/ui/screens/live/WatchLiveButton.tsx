import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Glyph } from '@/ui/primitives/Glyph';
import { spacing, TOUCH_TARGET_MIN } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';

/**
 * 05-02 (D-02 / CD-05 / UI-SPEC Surface 7) — the opt-in "Watch live" entry point on
 * the matchday surface. An `outline`-accent ListRow-class control: a `play-circle`
 * Glyph + an accent caption "Watch live" + a one-line textMuted framing
 * ("See this match play out beat by beat."). On press it routes the player's
 * already-resolved match through the live presentation WITHOUT altering the outcome.
 *
 * Shown ONLY for the player's own match that defaults to aggregate (a league match);
 * the matchday surface hides it for an auto-live late-KO (D-01, which fires live
 * automatically). a11y: ONE composite label "Watch this match live", role button.
 * ≥44px tap target (UI-SPEC L48).
 */
export function WatchLiveButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation(['live']);
  const { colors } = useTheme();

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={t('live:a11y.watchLive')}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={[styles.row, { borderColor: colors.accent }]}
    >
      <Glyph icon={{ family: 'Ionicons', name: 'play-circle' }} size={24} color={colors.accent} />
      <View style={styles.textBlock}>
        <Text variant="label" style={{ color: colors.accent }}>
          {t('live:chrome.watchLive')}
        </Text>
        <Text variant="body" color="textMuted">
          {t('live:chrome.watchLiveBody')}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  textBlock: {
    flexShrink: 1,
  },
});
