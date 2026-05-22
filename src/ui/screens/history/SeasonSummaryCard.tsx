import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { ListRow } from '@/ui/primitives/ListRow';
import { spacing } from '@/ui/theme/tokens';
import { displayName } from '@/content/contentProvider';

/** The aggregate season stat line shown on the summary card (from ClosedSeasonSummary). */
export interface SeasonSummaryStats {
  appearances: number;
  goals: number;
  assists: number;
  avgRating: number;
}

interface SeasonSummaryCardProps {
  season: number;
  stats: SeasonSummaryStats;
  /** Champion club ids per league/cup id (D-13 trophy lines) — rendered via displayName. */
  trophies: string[];
  /** Resolved key life-beat body i18n keys (already namespaced, e.g. "life.money.x"). */
  lifeBeatKeys: string[];
  /** Open the per-season match-by-match drill-down (D-15). Wired by the timeline. */
  onViewMatches: () => void;
}

/**
 * 04-06 (D-15, PERS-02) — the memoized season-summary card that LEADS each season
 * group in the history timeline. Renders the player's season aggregate
 * (apps/goals/assists/avg rating), trophy Pills (every champion club routed through
 * `displayName()` — never a raw id, T-04-06-03), a few key life beats, and a
 * "View all matches" ListRow that opens the season drill-down (D-15 — the full
 * match-by-match detail lives behind this, keeping the top timeline light).
 *
 * `React.memo`'d on `season` (the card content is immutable per closed season), so
 * it never re-renders on scroll/recycle — the most perf-critical screen (D-18).
 */
function SeasonSummaryCardBase({
  season,
  stats,
  trophies,
  lifeBeatKeys,
  onViewMatches,
}: SeasonSummaryCardProps) {
  const { t } = useTranslation(['ui']);
  return (
    <Card elevated style={styles.card}>
      <Text variant="heading">{t('ui:history.summary.title', { season })}</Text>

      <View style={styles.statRow}>
        <Stat label={t('ui:history.summary.apps')} value={String(stats.appearances)} />
        <Stat label={t('ui:history.summary.goals')} value={String(stats.goals)} />
        <Stat label={t('ui:history.summary.assists')} value={String(stats.assists)} />
        <Stat label={t('ui:history.summary.rating')} value={stats.avgRating.toFixed(2)} />
      </View>

      {trophies.length > 0 ? (
        <View style={styles.trophyRow}>
          {trophies.map((clubId, i) => (
            <Pill key={`${clubId}:${i}`} label={displayName(clubId)} />
          ))}
        </View>
      ) : null}

      {lifeBeatKeys.length > 0 ? (
        <View style={styles.beats}>
          {lifeBeatKeys.map((key, i) => (
            <Text key={`${key}:${i}`} variant="label" color="textMuted" numberOfLines={1}>
              {t(`ui:${key}`)}
            </Text>
          ))}
        </View>
      ) : null}

      <ListRow onPress={onViewMatches} accessibilityLabel={t('ui:history.viewMatchesA11y', { season })}>
        <Text variant="body">{t('ui:history.viewMatches')}</Text>
      </ListRow>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCol}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <Text variant="display" tabular>
        {value}
      </Text>
    </View>
  );
}

export const SeasonSummaryCard = memo(
  SeasonSummaryCardBase,
  (prev, next) => prev.season === next.season,
);

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    marginHorizontal: spacing.md,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statCol: {
    alignItems: 'center',
  },
  trophyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  beats: {
    gap: spacing.xs,
  },
});
