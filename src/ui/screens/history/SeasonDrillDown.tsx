import { memo, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { spacing } from '@/ui/theme/tokens';
import { displayName } from '@/content/contentProvider';
import { useCareerStore, readCareerSeason } from '@/stores/careerStore';
import type { MatchResultV1T } from '@/persistence/schema';

type DrillDownParams = { SeasonDrillDown: { season: number } };

/** One match row's render model (scoreline + the player's MIN/G/A/RAT line). */
interface DrillMatchRow {
  id: string;
  week: number;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
  line: { minutes: number; goals: number; assists: number; rating: number } | null;
}

/**
 * 04-06 (D-15, PERS-02) — the per-season match-by-match drill-down. A SECONDARY
 * `FlashList` of EVERY match summary for one season (`readSeason().playerMatches`),
 * reached from the History timeline's "View all matches" affordance. This is how
 * PERS-02's "every match summary" requirement is satisfied while the top timeline
 * stays light (D-14 highlights only). Each row shows the scoreline + the player's
 * line (MIN/G/A/RAT); opponent club names route through `displayName()` (never a
 * raw id, T-04-06-03). Rows are memoized; the read is for ONE season only.
 */
export function SeasonDrillDown() {
  const { t } = useTranslation(['ui']);
  const route = useRoute<RouteProp<DrillDownParams, 'SeasonDrillDown'>>();
  const season = route.params?.season ?? 1;
  const careerId = useCareerStore((s) => s.rngSeed);

  const [matches, setMatches] = useState<DrillMatchRow[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!careerId) {
      setMatches([]);
      return;
    }
    void (async () => {
      const read = await readCareerSeason(careerId, season);
      if (cancelled) return;
      const rows: DrillMatchRow[] = (read?.playerMatches ?? []).map((m) => {
        const match = m.line as MatchResultV1T;
        return {
          id: `${match.fixtureId}`,
          week: m.week,
          homeId: match.homeId,
          awayId: match.awayId,
          homeGoals: match.homeGoals,
          awayGoals: match.awayGoals,
          line: match.playerLine
            ? {
                minutes: match.playerLine.minutes,
                goals: match.playerLine.goals,
                assists: match.playerLine.assists,
                rating: match.playerLine.rating,
              }
            : null,
        };
      });
      setMatches(rows);
    })();
    return () => {
      cancelled = true;
    };
  }, [careerId, season]);

  const data = useMemo(() => matches ?? [], [matches]);

  return (
    <Screen>
      <Text variant="heading">{t('ui:history.drilldown.title', { season })}</Text>

      {matches !== null && data.length === 0 ? (
        <Text variant="body" color="textMuted" style={styles.empty}>
          {t('ui:history.drilldown.empty')}
        </Text>
      ) : (
        <View style={styles.listWrap}>
          <FlashList
            data={data}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <DrillMatch row={item} />}
            contentContainerStyle={styles.listContent}
          />
        </View>
      )}
    </Screen>
  );
}

/** A single memoized match row in the drill-down. */
function DrillMatchBase({ row }: { row: DrillMatchRow }) {
  const { t } = useTranslation(['ui']);
  return (
    <Card style={styles.card}>
      <Text variant="body" numberOfLines={1}>
        {`${displayName(row.homeId)} ${row.homeGoals}-${row.awayGoals} ${displayName(row.awayId)}`}
      </Text>
      {row.line ? (
        <Text variant="label" color="textMuted" tabular>
          {t('ui:history.drilldown.matchLine', {
            min: row.line.minutes,
            g: row.line.goals,
            a: row.line.assists,
            rat: row.line.rating.toFixed(1),
          })}
        </Text>
      ) : null}
    </Card>
  );
}

const DrillMatch = memo(DrillMatchBase, (prev, next) => prev.row.id === next.row.id);

const styles = StyleSheet.create({
  listWrap: { flex: 1, marginTop: spacing.md },
  listContent: { paddingBottom: spacing.lg },
  empty: { marginTop: spacing.lg },
  card: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
});
