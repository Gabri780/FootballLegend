import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Text } from '@/ui/primitives/Text';
import { Glyph } from '@/ui/primitives/Glyph';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { useCareerStore } from '@/stores/careerStore';
import { displayName } from '@/content/contentProvider';
import { formatEuro } from '@/domain/economy/scales';
import { useInterruptActive } from '@/ui/shell/interruptState';

/** Header content row height (UI-SPEC §Spacing — 56px + the OS top safe-area). */
const HEADER_HEIGHT = 56;
const CREST_GLYPH = 20;
/** D-07 — the value tick-up/flash stays inside the ≤400ms motion budget. */
const TICK_MS = 350;
/** Chrome values clamp at 1.5× the OS font scale (D-17) so the row never overflows. */
const MAX_FONT_SCALE = 1.5;
/** Starting age (D-04 fixed) — displayed age advances one per season played. */
const STARTING_AGE = 17;

/**
 * The persistent status header (CD-05 resolved). A single 56px row (+ top safe
 * area) above the four main tabs showing EXACTLY four values left-to-right:
 *   (1) club crest glyph + club SHORT NAME (via displayName — never a raw id),
 *   (2) age · season (tabular),
 *   (3) net € abbreviated (destructive when negative — the at-risk rule),
 *   (4) reputation 0-100 (tabular, band-colored dot).
 * `form` is intentionally NOT shown (CD-05 drops it to avoid crowding).
 *
 * The whole row is one Pressable → PlayerCard with ONE composite accessibilityLabel
 * (UI-02 — the screen reader reads a single coherent summary, not five fragments).
 * Suppressed during the funnel (it only mounts inside the shell, where a player
 * exists) and whenever a blocking interrupt is active (D-08).
 *
 * D-07 (the first of the three high-value motion moments): net € and reputation
 * each animate a tick on change — a one-shot accent flash on a gain / destructive
 * flash on a loss via Reanimated `useSharedValue` + `withTiming` + `useAnimatedStyle`
 * on the native/UI thread (color/opacity only, ≤400ms — no layout animation).
 * Unrelated state changes do not re-animate; only the value that actually changed
 * flashes. The displayed numbers always reflect the live store value.
 */
export function PersistentHeader() {
  const { t } = useTranslation(['ui']);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation();

  const player = useCareerStore((s) => s.player);
  const life = useCareerStore((s) => s.life);
  const currentDate = useCareerStore((s) => s.currentDate);
  const interruptActive = useInterruptActive();

  const netWorth = life?.money.netWorth ?? 0;
  const reputation = life?.image.reputation ?? 0;

  // D-07 — a one-shot flash driver per value. The shared value rests at 0 and
  // pulses to 1 (then back to 0) when the value changes, tinting accent on a gain
  // / destructive on a loss. Color/opacity only — never layout (motion budget).
  const netFlash = useSharedValue(0);
  const repFlash = useSharedValue(0);
  // Per-instance prev-value refs so the flash effects diff against the LAST seen
  // value (never re-animating on an unrelated state change). Seeded to the current
  // value so the very first render does not flash.
  const prevNet = useRef(netWorth);
  const prevRep = useRef(reputation);

  useEffect(() => {
    if (netWorth !== prevNet.current) {
      netFlash.value = withTiming(1, { duration: TICK_MS / 2 }, () => {
        netFlash.value = withTiming(0, { duration: TICK_MS / 2 });
      });
    }
    prevNet.current = netWorth;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netWorth]);

  useEffect(() => {
    if (reputation !== prevRep.current) {
      repFlash.value = withTiming(1, { duration: TICK_MS / 2 }, () => {
        repFlash.value = withTiming(0, { duration: TICK_MS / 2 });
      });
    }
    prevRep.current = reputation;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reputation]);

  const netFlashStyle = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.65 * (1 - netFlash.value),
  }));
  const repFlashStyle = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.65 * (1 - repFlash.value),
  }));

  if (!player || interruptActive) return null;

  const clubId = player.contract.clubId;
  const club = displayName(clubId);
  const age = STARTING_AGE + Math.max(0, currentDate.season - 1);
  const season = currentDate.season;
  const negative = netWorth < 0;
  const netText = negative
    ? t('ui:shell.header.netNegative', { value: formatEuro(Math.abs(netWorth)) })
    : formatEuro(netWorth);

  const a11yLabel = t('ui:shell.header.a11y', {
    club,
    age,
    season,
    net: netText,
    rep: reputation,
  });

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      onPress={() => nav.navigate('PlayerCard' as never)}
      style={[
        styles.header,
        {
          height: HEADER_HEIGHT + insets.top,
          paddingTop: insets.top,
          backgroundColor: colors.surface,
          borderBottomColor: colors.bgInk,
        },
      ]}
    >
      <View style={styles.row}>
        {/* (1) Club crest + short name */}
        <View style={styles.clubBlock}>
          <Glyph icon={{ family: 'Ionicons', name: 'shield' }} size={CREST_GLYPH} color={colors.textMuted} />
          <Text variant="label" maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={1} style={styles.clubName}>
            {club}
          </Text>
        </View>

        {/* (2) Age · Season */}
        <Text variant="label" color="textMuted" tabular maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {`${age} · ${season}`}
        </Text>

        {/* (3) Net € (destructive when negative) — D-07 flash */}
        <Animated.View style={netFlashStyle}>
          <Text
            variant="label"
            tabular
            color={negative ? 'destructive' : 'textPrimary'}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {netText}
          </Text>
        </Animated.View>

        {/* (4) Reputation 0-100 with a band dot — D-07 flash */}
        <Animated.View style={[styles.repBlock, repFlashStyle]}>
          <View style={[styles.repDot, { backgroundColor: repColor(reputation, colors) }]} />
          <Text variant="label" tabular maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {String(reputation)}
          </Text>
        </Animated.View>
      </View>
    </Pressable>
  );
}

/** Map a 0-100 reputation to a band color (mirrors Bar's banding, theme-aware). */
function repColor(value: number, colors: ReturnType<typeof useTheme>['colors']): string {
  if (value >= 80) return colors.bar.legend;
  if (value >= 70) return colors.bar.high;
  if (value >= 60) return colors.bar.mid;
  if (value >= 50) return colors.bar.low;
  return colors.bar.muted;
}

const styles = StyleSheet.create({
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    justifyContent: 'flex-end',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: HEADER_HEIGHT,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  clubBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
  },
  clubName: {
    flexShrink: 1,
  },
  repBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  repDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
