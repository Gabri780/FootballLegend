import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Glyph, type GlyphDescriptor } from '@/ui/primitives/Glyph';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { displayName } from '@/content/contentProvider';
import type { BeatKind, LiveBeat } from '@/domain/match/liveBeat';

/** D-07 — the beat slide-in stays within the motion budget (≤300ms, native). */
const ENTER_MS = 280;
const STANDARD_GLYPH = 20;
const BIG_GLYPH = 32;

/**
 * 05-01 (D-08 / D-17 / D-18 / CD-06) — one dramatized live beat. Mirrors
 * `FeedEntry` VERBATIM: a memoized `Card` row, a Reanimated `FadeInDown` entering
 * animation ONLY on the newest beat (`animateIn`), ONE composite accessibilityLabel,
 * and a discriminated `kind` driving the standard vs big visual tier.
 *
 * The beat is DISPLAY-ONLY (CD-06 guard) — it exposes no input prop of any kind.
 * Only `kind === 'player-penalty'` (handled by the parent screen, 05-03) mounts a
 * chooser; a non-penalty beat structurally cannot render an input surface.
 */

interface BeatRowProps {
  beat: LiveBeat;
  /** ONLY the newest beat animates in (recycled rows pass false — FeedEntry pattern). */
  animateIn?: boolean;
}

/** The big-moment headline key per kind (UI-SPEC Surface 3 — heading-size headline). */
const HEADLINE_KEY: Partial<Record<BeatKind, string>> = {
  'player-goal': 'live:headlines.playerGoal',
  'teammate-goal': 'live:headlines.teammateGoal',
  'goal-conceded': 'live:headlines.goalConceded',
  'red-card': 'live:headlines.redCard',
  injury: 'live:headlines.injury',
  'player-penalty': 'live:headlines.playerPenalty',
  'final-whistle': 'live:headlines.finalWhistle',
};

/** Glyph + tint per beat kind (UI-SPEC Iconography table). */
function glyphFor(kind: BeatKind): { icon: GlyphDescriptor; tint: 'accent' | 'destructive' | 'textMuted' } {
  switch (kind) {
    case 'player-goal':
    case 'teammate-goal':
      return { icon: { family: 'Ionicons', name: 'football' }, tint: 'accent' };
    case 'goal-conceded':
      return { icon: { family: 'Ionicons', name: 'football' }, tint: 'destructive' };
    case 'save':
      return { icon: { family: 'Ionicons', name: 'hand-left' }, tint: 'accent' };
    case 'chance-missed':
      return { icon: { family: 'Ionicons', name: 'football-outline' }, tint: 'textMuted' };
    case 'foul-card':
      return { icon: { family: 'Ionicons', name: 'warning-outline' }, tint: 'textMuted' };
    case 'red-card':
      return { icon: { family: 'MaterialIcons', name: 'crop-square' }, tint: 'destructive' };
    case 'injury':
      return { icon: { family: 'Ionicons', name: 'medkit' }, tint: 'destructive' };
    case 'substitution':
      return { icon: { family: 'Ionicons', name: 'swap-horizontal' }, tint: 'textMuted' };
    case 'tension':
      return { icon: { family: 'Ionicons', name: 'time-outline' }, tint: 'textMuted' };
    case 'final-whistle':
      return { icon: { family: 'Ionicons', name: 'flag' }, tint: 'textMuted' };
    case 'shootout-kick':
      // 05-03 — an NPC shootout kick; tinted by its resolved outcome (set in the
      // headline/tint logic below via the beat's shootout state).
      return { icon: { family: 'Ionicons', name: 'football' }, tint: 'textMuted' };
    case 'player-penalty':
      return { icon: { family: 'Ionicons', name: 'football' }, tint: 'accent' };
  }
}

/** Resolve the beat copy, interpolating ID-only vars via displayName (INFRA-04). */
function resolveCopy(
  beat: LiveBeat,
  t: (k: string, opts?: Record<string, unknown>) => string,
): string {
  const vars: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(beat.copyVars)) {
    // Club / scorer / opponent vars are stable ids — resolve to a display name.
    vars[k] = typeof v === 'string' ? displayName(v) : v;
  }
  return t(beat.copyKey, vars);
}

function BeatRowBase({ beat, animateIn = false }: BeatRowProps) {
  const { t } = useTranslation(['live']);
  const { colors } = useTheme();
  const entering = animateIn ? FadeInDown.duration(ENTER_MS) : undefined;

  const copy = resolveCopy(beat, t);
  const a11yLabel = t('live:a11y.beat', { minute: beat.minute, copy });
  const { icon } = glyphFor(beat.kind);
  // 05-03 — a resolved shootout kick (NPC `shootout-kick` or the player's
  // `player-penalty`) tints by its OUTCOME: a scored kick reads accent, a
  // saved/missed kick reads destructive. Other beats keep their kind-based tint.
  const outcome = beat.shootout?.outcome;
  const tint: 'accent' | 'destructive' | 'textMuted' = outcome
    ? outcome === 'scored'
      ? 'accent'
      : 'destructive'
    : glyphFor(beat.kind).tint;
  const tintColor =
    tint === 'accent' ? colors.accent : tint === 'destructive' ? colors.destructive : colors.textMuted;
  const isBig = beat.tier === 'big';
  // The big-moment headline (GOAL!/PENALTY/RED CARD/INJURY/FULL TIME) — heading-size
  // intensity WITHOUT a new type size (D-17). Tinted accent (positive) or destructive
  // (negative) by the glyph tint; a neutral final-whistle stays textPrimary. A
  // resolved shootout kick shows its Scored!/Saved!/Missed. outcome headline.
  const shootoutHeadlineKey = outcome
    ? outcome === 'scored'
      ? 'live:shootout.scored'
      : outcome === 'saved'
        ? 'live:shootout.saved'
        : 'live:shootout.missed'
    : undefined;
  const headlineKey = shootoutHeadlineKey ?? (isBig ? HEADLINE_KEY[beat.kind] : undefined);
  const headlineColor: 'accent' | 'destructive' | 'textPrimary' =
    tint === 'accent' ? 'accent' : tint === 'destructive' ? 'destructive' : 'textPrimary';

  return (
    <Animated.View accessible accessibilityLabel={a11yLabel} entering={entering} style={styles.row}>
      <Card elevated={isBig} accent={beat.kind === 'player-goal' || beat.kind === 'teammate-goal'} style={styles.card}>
        <View style={styles.headerRow}>
          <Glyph icon={icon} size={isBig ? BIG_GLYPH : STANDARD_GLYPH} color={tintColor} />
          <Text variant="label" color="textMuted" tabular>
            {`${beat.minute}'`}
          </Text>
        </View>
        {headlineKey ? (
          <Text variant="heading" color={headlineColor}>
            {t(headlineKey)}
          </Text>
        ) : null}
        <Text variant="body">{copy}</Text>
        {typeof beat.ratingDelta === 'number' && beat.ratingDelta !== 0 ? (
          <Text variant="label" tabular color={beat.ratingDelta > 0 ? 'accent' : 'destructive'}>
            {`${beat.ratingDelta > 0 ? '+' : ''}${beat.ratingDelta.toFixed(1)}`}
          </Text>
        ) : null}
      </Card>
    </Animated.View>
  );
}

/**
 * `React.memo` with a key-stable comparison (FeedEntry pattern) — re-render only
 * when the beat id or `animateIn` changes, so FlashList recycling never re-runs the
 * entering animation on an existing row.
 */
export const BeatRow = memo(
  BeatRowBase,
  (prev, next) => prev.beat.id === next.beat.id && prev.animateIn === next.animateIn,
);

const styles = StyleSheet.create({
  row: {
    marginTop: spacing.md,
  },
  card: {
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
