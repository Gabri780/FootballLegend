import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { displayName } from '@/content/contentProvider';
import { useCareerStore } from '@/stores/careerStore';
import {
  selectLiveSoFarScorers,
  selectLastGoldenBoot,
} from '@/stores/worldStore';
import { playerLeagueId } from './worldReadModel';
import type { LeagueTableRowV1T } from '@/persistence/schema';

/** How many bottom rows of a league table are relegation-marked (destructive). */
const RELEGATION_SLOTS = 3;

/** A flat FlashList row for the league table (a header label or a club row). */
type TableRow =
  | { type: 'tableHeader'; key: string }
  | { type: 'club'; key: string; pos: number; clubId: string; row: LeagueTableRowV1T; isSelf: boolean; isRelegation: boolean };

/**
 * 04-07 (D-05 / CD-06, UI-01) — the Liga sub-section of Equipo-Mundo. Renders the
 * selected league's full table (the player's own row accent-highlighted, relegation
 * rows destructive-marked — the windowed-table idiom from hub.tsx generalized to a
 * full FlashList), a league selector across the other modeled leagues (D-05), a
 * top-scorers / top-assists block, and a star / Ballon d'Or ranking row.
 *
 * CD-06 hybrid (no new cross-league engine): the player's OWN league shows a cheap
 * live-so-far scorer line aggregated over the already-stored `matchHistory`; other
 * leagues show the last-completed-season Golden Boot from the season awards. EVERY
 * club / player name routes through `displayName()` (INFRA-04 — never a raw id).
 */
export function LigaView() {
  const { t } = useTranslation(['ui']);
  const { colors } = useTheme();
  const world = useCareerStore((s) => s.world);
  const player = useCareerStore((s) => s.player);
  const currentDate = useCareerStore((s) => s.currentDate);

  const ownLeagueId = useMemo(
    () => (world && player ? playerLeagueId(world, player.contract.clubId) : null),
    [world, player],
  );
  const leagueIds = useMemo(() => (world ? Object.keys(world.leagues) : []), [world]);
  const [selectedLeague, setSelectedLeague] = useState<string | null>(null);
  const activeLeagueId = selectedLeague ?? ownLeagueId ?? leagueIds[0] ?? null;
  const isOwnLeague = activeLeagueId != null && activeLeagueId === ownLeagueId;

  const clubId = player?.contract.clubId;
  const league = activeLeagueId && world ? world.leagues[activeLeagueId] : undefined;

  const tableRows = useMemo<TableRow[]>(() => {
    if (!league) return [];
    const rows = league.table.rows;
    const relegationStart = Math.max(0, rows.length - RELEGATION_SLOTS);
    const out: TableRow[] = [{ type: 'tableHeader', key: 'th' }];
    rows.forEach((row, i) => {
      out.push({
        type: 'club',
        key: row.clubId,
        pos: i + 1,
        clubId: row.clubId,
        row,
        isSelf: row.clubId === clubId,
        isRelegation: i >= relegationStart,
      });
    });
    return out;
  }, [league, clubId]);

  // CD-06 — the player's own running goals/assists for the live season (own league),
  // or the last-completed Golden Boot for any other league.
  const liveScorers = useMemo(
    () =>
      world && isOwnLeague
        ? selectLiveSoFarScorers(world.matchHistory, currentDate.season)
        : [],
    [world, isOwnLeague, currentDate.season],
  );
  const lastGoldenBoot = useMemo(() => (world ? selectLastGoldenBoot(world) : null), [world]);

  // The Ballon d'Or ranking row block — the latest recorded Ballon d'Or winner.
  const lastBallonDor = useMemo(() => {
    if (!world) return null;
    let latest: { winnerId: string; season: number } | null = null;
    for (const a of world.seasonAwards) {
      if (a.kind !== 'ballonDor') continue;
      if (!latest || a.season > latest.season) latest = { winnerId: a.winnerId, season: a.season };
    }
    return latest;
  }, [world]);

  const resolveWinner = (id: string): string =>
    player && id === player.id ? player.rawName : displayName(id);

  if (!world || !league || !activeLeagueId) {
    return (
      <View style={styles.empty}>
        <Text variant="body" color="textMuted">
          {t('ui:world.liga.empty')}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* League selector (D-05) — the modeled leagues; the active one is accent. */}
      <View style={styles.leagueSelector}>
        {leagueIds.map((id) => {
          const active = id === activeLeagueId;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={t('ui:world.liga.selectLeagueA11y', { league: displayName(`league.${id}`) })}
              accessibilityState={{ selected: active }}
              onPress={() => setSelectedLeague(id)}
              style={[
                styles.leagueChip,
                { backgroundColor: active ? colors.accent : colors.surfaceElevated },
              ]}
            >
              <Text variant="label" color={active ? 'textPrimary' : 'textMuted'}>
                {displayName(`league.${id}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.listWrap}>
        <FlashList
          data={tableRows}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) =>
            item.type === 'tableHeader' ? (
              <View style={[styles.tableHead, { borderBottomColor: colors.surface }]}>
                <Text variant="label" color="textMuted" style={styles.posCol}>
                  {t('ui:world.liga.colPos')}
                </Text>
                <Text variant="label" color="textMuted" style={styles.clubCol}>
                  {t('ui:world.liga.colClub')}
                </Text>
                <Text variant="label" color="textMuted">
                  {t('ui:world.liga.colPts')}
                </Text>
              </View>
            ) : (
              <TableClubRow
                pos={item.pos}
                clubId={item.clubId}
                points={item.row.points}
                isSelf={item.isSelf}
                isRelegation={item.isRelegation}
              />
            )
          }
          contentContainerStyle={styles.listContent}
          ListFooterComponent={
            <View style={styles.footerBlocks}>
              {/* Top scorers / assists (CD-06 hybrid). */}
              <Card style={styles.block}>
                <Text variant="label" color="textMuted">
                  {t('ui:world.liga.scorersTitle')}
                </Text>
                {isOwnLeague ? (
                  liveScorers.length > 0 ? (
                    liveScorers.slice(0, 5).map((s) => (
                      <View key={s.playerId} style={styles.statLine}>
                        <Text variant="body">{resolveWinner(s.playerId)}</Text>
                        <Text variant="label" tabular color="textMuted">
                          {t('ui:world.liga.scorerLine', { goals: s.goals, assists: s.assists })}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text variant="body" color="textMuted">
                      {t('ui:world.liga.scorersLiveEmpty')}
                    </Text>
                  )
                ) : lastGoldenBoot ? (
                  <View style={styles.statLine}>
                    <Text variant="body">{resolveWinner(lastGoldenBoot.winnerId)}</Text>
                    <Text variant="label" tabular color="textMuted">
                      {t('ui:world.liga.goldenBootLine', { goals: lastGoldenBoot.value })}
                    </Text>
                  </View>
                ) : (
                  <Text variant="body" color="textMuted">
                    {t('ui:world.liga.scorersOtherEmpty')}
                  </Text>
                )}
                <Pill
                  label={
                    isOwnLeague
                      ? t('ui:world.liga.scorersLiveTag')
                      : t('ui:world.liga.scorersSeasonEndTag')
                  }
                />
              </Card>

              {/* Star / Ballon d'Or ranking row block. */}
              <Card style={styles.block}>
                <Text variant="label" color="textMuted">
                  {t('ui:world.liga.ballonDorTitle')}
                </Text>
                {lastBallonDor ? (
                  <View style={styles.statLine}>
                    <Text variant="body" color="accent">
                      {resolveWinner(lastBallonDor.winnerId)}
                    </Text>
                    <Text variant="label" tabular color="textMuted">
                      {t('ui:world.liga.seasonTag', { season: lastBallonDor.season })}
                    </Text>
                  </View>
                ) : (
                  <Text variant="body" color="textMuted">
                    {t('ui:world.liga.ballonDorEmpty')}
                  </Text>
                )}
              </Card>
            </View>
          }
        />
      </View>
    </View>
  );
}

/** One league-table row — own row accent, relegation destructive (UI-SPEC §4). */
function TableClubRow({
  pos,
  clubId,
  points,
  isSelf,
  isRelegation,
}: {
  pos: number;
  clubId: string;
  points: number;
  isSelf: boolean;
  isRelegation: boolean;
}) {
  const { colors } = useTheme();
  const nameColor = isSelf ? 'accent' : isRelegation ? 'destructive' : 'textPrimary';
  return (
    <View
      style={[
        styles.tableRow,
        { borderBottomColor: colors.surface },
        isSelf ? { borderLeftColor: colors.accent } : isRelegation ? { borderLeftColor: colors.destructive } : null,
      ]}
    >
      <Text variant="label" tabular color={nameColor} style={styles.posCol}>
        {String(pos)}
      </Text>
      <Text variant="body" color={nameColor} numberOfLines={1} style={styles.clubCol}>
        {displayName(clubId)}
      </Text>
      <Text variant="label" tabular color={isSelf ? 'accent' : 'textMuted'}>
        {String(points)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  empty: { paddingVertical: spacing.lg },
  leagueSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  leagueChip: {
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listWrap: { flex: 1 },
  listContent: { paddingBottom: spacing.lg },
  tableHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
    paddingLeft: spacing.sm,
  },
  posCol: { width: 32 },
  clubCol: { flex: 1 },
  footerBlocks: { marginTop: spacing.md, gap: spacing.md },
  block: { gap: spacing.sm },
  statLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
});
