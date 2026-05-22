import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/ui/primitives/Text';
import { Pill } from '@/ui/primitives/Pill';
import { Glyph } from '@/ui/primitives/Glyph';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { displayName } from '@/content/contentProvider';
import type { BracketTieV2T } from '@/persistence/schema';

/**
 * 05-01 (D-10 / UI-SPEC Surface 2) — the persistent live status header. Mirrors
 * `PersistentHeader`'s structure (56px + top safe-area inset, surface bg) so the
 * live route reads as the same shell family. The D-10 value set, ≤5 elements:
 *   (1) competition · round Pill (leading),
 *   (2) scoreline with two crest glyphs (center, the single `display` figure),
 *   (3) minute clock (label, tabular),
 *   (4) live rating placeholder (the LiveRatingIndicator lands in 05-02).
 *
 * Player goals/assists tallies surface in the BEATS, not the header (D-10 — keep it
 * clean). Not tappable during the match. ONE composite accessibilityLabel.
 */

const HEADER_HEIGHT = 56;
const CREST_GLYPH = 20;
const MAX_FONT_SCALE = 1.5;

export interface LiveHeaderProps {
  tie: BracketTieV2T;
  competitionKey: string;
  round: string;
  /** The current minute (advances as beats play). */
  minute: number;
  /** The live player rating (0–10, one decimal). Placeholder until 05-02 wires it. */
  rating: number;
}

export function LiveHeader({ tie, competitionKey, round, minute, rating }: LiveHeaderProps) {
  const { t } = useTranslation(['live']);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const home = displayName(tie.homeId);
  const away = displayName(tie.awayId);
  // The competition label derives from the key prefix (e.g. continental.s4 →
  // "Champions") via displayName — never a raw id (INFRA-04).
  const competition = displayName(competitionKey.split('.')[0] ?? competitionKey);

  const a11yLabel = t('live:a11y.header', {
    competition,
    round,
    home,
    away,
    homeGoals: tie.homeGoals,
    awayGoals: tie.awayGoals,
    minute,
    rating: rating.toFixed(1),
  });

  return (
    <View
      accessible
      accessibilityLabel={a11yLabel}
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
        {/* (1) Competition · round */}
        <Pill label={t('live:chrome.headerContextRound', { competition, round })} />

        {/* (2) Scoreline with both crest glyphs — the single `display` figure */}
        <View style={styles.scoreBlock}>
          <Glyph icon={{ family: 'Ionicons', name: 'shield' }} size={CREST_GLYPH} color={colors.textMuted} />
          <Text variant="display" tabular maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {`${tie.homeGoals} - ${tie.awayGoals}`}
          </Text>
          <Glyph icon={{ family: 'Ionicons', name: 'shield' }} size={CREST_GLYPH} color={colors.textMuted} />
        </View>

        {/* (3) Minute clock */}
        <Text variant="label" color="textMuted" tabular maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {`${minute}'`}
        </Text>

        {/* (4) Live rating placeholder (band dot + value lands in 05-02) */}
        <View style={styles.ratingBlock}>
          <View style={[styles.ratingDot, { backgroundColor: ratingColor(rating, colors) }]} />
          <Text variant="label" tabular maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {rating.toFixed(1)}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** Map a 0–10 rating to a band color (UI-SPEC flag 4 — repColor remapped to 10). */
function ratingColor(value: number, colors: ReturnType<typeof useTheme>['colors']): string {
  if (value >= 8) return colors.bar.legend;
  if (value >= 7) return colors.bar.high;
  if (value >= 6) return colors.bar.mid;
  if (value >= 5) return colors.bar.low;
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
  scoreBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  ratingBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  ratingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
