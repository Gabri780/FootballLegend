import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { spacing } from '@/ui/theme/tokens';
import { displayName } from '@/content/contentProvider';
import { BeatRow } from './BeatRow';
import type { LiveBeat, LiveTimeline } from '@/domain/match/liveBeat';

/**
 * 05-02 (D-07 / UI-SPEC Surface 5) — the Skip-to-result key-moments recap.
 *
 * Given the resolved timeline, render ONLY the key moments — the goal beats + the
 * final-whistle (climax) — as a fast scrollable Card list (reusing the BeatRow
 * big tier), ending on the final-result scoreline `display` (tinted accent on a win,
 * destructive on a loss, textPrimary on a draw-into-shootout, resolved in 05-03), an
 * `accent` Continue Button that applies consequences and returns to the Carrera feed.
 *
 * D-07: both the watch-to-end path and the Skip path converge on THIS surface, so
 * consequences apply identically whether watched in full or skipped. Consequences
 * were already persisted by watchLive at mount; Continue is the single return point.
 *
 * a11y: ONE composite "Match finished. {home} {h} {away} {a}. {result}." label on
 * the result block; each key-moment BeatRow keeps its own composite label.
 */

const FOOTER_MIN = 56;

/** A goal/final-whistle beat is a "key moment" (UI-SPEC Surface 5 — no tension/chance). */
const KEY_KINDS = new Set<LiveBeat['kind']>([
  'player-goal',
  'teammate-goal',
  'goal-conceded',
  'final-whistle',
]);

export function keyMoments(beats: LiveBeat[]): LiveBeat[] {
  return beats.filter((b) => KEY_KINDS.has(b.kind));
}

export interface KeyMomentsRecapProps {
  timeline: LiveTimeline;
  /** Applies consequences (already persisted) and returns to the Carrera feed. */
  onContinue: () => void;
}

export function KeyMomentsRecap({ timeline, onContinue }: KeyMomentsRecapProps) {
  const { t } = useTranslation(['live']);
  const insets = useSafeAreaInsets();

  const { tie, teamId } = { tie: timeline.tie, teamId: timeline.line.clubId };
  const home = displayName(tie.homeId);
  const away = displayName(tie.awayId);

  const playerIsHome = tie.homeId === teamId;
  const teamGoals = playerIsHome ? tie.homeGoals : tie.awayGoals;
  const oppGoals = playerIsHome ? tie.awayGoals : tie.homeGoals;

  // Final-result tint: accent on a win, destructive on a loss, textPrimary on a
  // draw (a draw-into-shootout stays neutral until 05-03 resolves the shootout).
  const resultColor: 'accent' | 'destructive' | 'textPrimary' =
    teamGoals > oppGoals ? 'accent' : teamGoals < oppGoals ? 'destructive' : 'textPrimary';
  const resultKey =
    teamGoals > oppGoals
      ? 'live:recap.resultWin'
      : teamGoals < oppGoals
        ? 'live:recap.resultLoss'
        : 'live:recap.resultDraw';

  const moments = keyMoments(timeline.beats);
  const scoreline = t('live:recap.scoreline', {
    home,
    homeGoals: tie.homeGoals,
    away,
    awayGoals: tie.awayGoals,
  });
  const a11yResult = t('live:recap.a11y', {
    home,
    homeGoals: tie.homeGoals,
    away,
    awayGoals: tie.awayGoals,
    result: t(resultKey),
  });

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text variant="heading">{t('live:chrome.recapTitle')}</Text>

        {moments.map((beat) => (
          <BeatRow key={beat.id} beat={beat} />
        ))}

        {/* Final-result scoreline — the single recap `display`, tinted by result. */}
        <View accessible accessibilityLabel={a11yResult} style={styles.resultBlock}>
          <Text variant="label" color="textMuted">
            {t('live:chrome.recapFullTime')}
          </Text>
          <Text variant="display" tabular color={resultColor}>
            {scoreline}
          </Text>
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: insets.bottom + spacing.md, minHeight: FOOTER_MIN + insets.bottom },
        ]}
      >
        <Button label={t('live:chrome.recapContinue')} variant="accent" onPress={onContinue} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  resultBlock: {
    marginTop: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
  },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    justifyContent: 'center',
  },
});
