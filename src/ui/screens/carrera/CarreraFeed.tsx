import { useCallback, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { advanceMatchday, goToMatchday } from '@/stores/commands/advanceMatchday';
import { matchdaysFor } from '@/domain/time/calendar';
import { FeedEntry, type FeedEntryModel } from './FeedEntry';
import type { MatchResultV1T } from '@/persistence/schema';
import type { LifeEventView } from '@/stores/careerStore';

/**
 * Build the reverse-chronological feed model from the live career slice (D-03/D-04).
 * Sources:
 *  - the player's own matches from `world.matchHistory` (the current live season;
 *    closed seasons are offloaded to SQLite and surface in the History tab, 04-06);
 *  - the recent life beats from `lifeBadgeQueue` (minor events now in-feed, D-04).
 * Sorted newest-first by (season, week, then a stable per-source ordinal). Pure —
 * no RNG, no per-frame work (the flavor key was resolved in the command layer).
 *
 * Big decisions are NOT feed entries — they route to the InterruptLayer (D-08).
 */
export function buildCarreraFeed(args: {
  playerId: string;
  matchHistory: MatchResultV1T[];
  lifeLog: LifeEventView[];
  currentSeason: number;
}): FeedEntryModel[] {
  const { playerId, matchHistory, lifeLog, currentSeason } = args;
  const entries: FeedEntryModel[] = [];

  for (const m of matchHistory) {
    if (m.playerLine?.playerId !== playerId) continue;
    const isHome = m.playerLine.clubId === m.homeId;
    const teamGoals = isHome ? m.homeGoals : m.awayGoals;
    const oppGoals = isHome ? m.awayGoals : m.homeGoals;
    const result: 'win' | 'draw' | 'loss' =
      teamGoals > oppGoals ? 'win' : teamGoals === oppGoals ? 'draw' : 'loss';
    entries.push({
      kind: 'match',
      id: `match:${m.fixtureId}`,
      season: m.season,
      week: m.week,
      homeId: m.homeId,
      awayId: m.awayId,
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      line: {
        minutes: m.playerLine.minutes,
        goals: m.playerLine.goals,
        assists: m.playerLine.assists,
        rating: m.playerLine.rating,
      },
      result,
    });
  }

  // Life beats carry no week of their own; place them at the current season, after
  // the matches of the same week (a small ordinal keeps them stable & newest-first).
  lifeLog.forEach((e, i) => {
    entries.push({
      kind: 'life-beat',
      id: `life:${e.eventId}:${i}`,
      season: currentSeason,
      week: 0,
      systemId: e.systemId,
      bodyKey: e.bodyKey,
    });
  });

  // Reverse-chronological: newest season, then newest week. Life beats (week 0)
  // for the current season sort to the top of that season (most recent activity).
  return entries.sort((a, b) => {
    if (a.season !== b.season) return b.season - a.season;
    if (a.week !== b.week) return b.week - a.week;
    return a.id < b.id ? 1 : -1;
  });
}

/**
 * 04-05 (D-03/D-04/D-07, UI-01) — the Carrera home feed: the BitLife heart of the
 * shell. A `FlashList` of memoized `FeedEntry` cards in reverse-chronological order
 * (the player's matches + life beats), with the AVANZAR `accent` Button pinned in a
 * footer beneath the feed (D-03 — only here, never global). AVANZAR dispatches the
 * existing `advanceMatchday()` and routes the result onward (Matchday / EosSummary
 * on the Carrera stack); its caption switches to "Advance (end of season)" when the
 * next tap closes the season.
 *
 * D-07 (motion moments 2 & 3): the freshly-inserted TOP entries after Advance
 * animate in via the `FeedEntry` `FadeInDown` entering animation (native driver);
 * existing rows do NOT re-animate (FlashList recycling + `React.memo` + the
 * previous-top-id diff keep them stable). A cascade entry reveals with the same
 * slide/fade. Perf-critical (D-18): virtualized list, memoized rows, no per-frame
 * render work. All strings via `t()`.
 */
export function CarreraFeed() {
  const { t } = useTranslation(['ui', 'common']);
  const player = useCareerStore((s) => s.player);
  const world = useCareerStore((s) => s.world);
  const currentDate = useCareerStore((s) => s.currentDate);
  const lifeBadgeQueue = useCareerStore((s) => s.lifeBadgeQueue);

  // The id of the top entry as of the last render — entries newer than it (i.e.
  // every id NOT seen on the previous render) animate in (D-07 — new entries only).
  const seenIds = useRef<Set<string>>(new Set());

  const feed = useMemo<FeedEntryModel[]>(() => {
    if (!player || !world) return [];
    return buildCarreraFeed({
      playerId: player.id,
      matchHistory: world.matchHistory,
      lifeLog: lifeBadgeQueue,
      currentSeason: currentDate.season,
    });
  }, [player, world, lifeBadgeQueue, currentDate.season]);

  const onAdvance = useCallback(() => {
    const result = advanceMatchday();
    if (result) goToMatchday(result);
  }, []);

  // Determine which entries are NEW (not seen on a prior render) for the entering
  // animation, then record the current id set for the next diff. New entries are
  // at the top (reverse-chron), so only those slide in.
  const prevSeen = seenIds.current;
  const newIds = new Set(feed.filter((e) => !prevSeen.has(e.id)).map((e) => e.id));
  seenIds.current = new Set(feed.map((e) => e.id));
  // On the very first mount every entry is "new" — do NOT animate the whole list;
  // only animate when there was a prior set (i.e. an Advance added entries).
  const hadPrior = prevSeen.size > 0;

  // Matchdays per season follows the player's league size (38 for a 20-club, 34
  // for 18) — mirror the hub's derivation so the AVANZAR caption is correct.
  const playerLeague = world
    ? Object.values(world.leagues).find((l) => l.clubs.includes(player?.contract.clubId ?? ''))
    : undefined;
  const matchdaysPerSeason = playerLeague ? matchdaysFor(playerLeague.clubs.length) : 34;
  // The next tap closes the season when the resolved week reaches the last matchday.
  const nextWeek = currentDate.week < 1 ? 1 : currentDate.week;
  const seasonBoundaryNext = nextWeek >= matchdaysPerSeason;
  const advanceLabel = seasonBoundaryNext
    ? t('ui:feed.advanceSeasonEnd')
    : t('ui:feed.advance');

  return (
    <Screen>
      {feed.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="heading">{t('ui:feed.empty.heading')}</Text>
          <Text variant="body" color="textMuted" style={styles.emptyBody}>
            {t('ui:feed.empty.body')}
          </Text>
        </View>
      ) : (
        <View style={styles.listWrap}>
          <FlashList
            data={feed}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <FeedEntry entry={item} animateIn={hadPrior && newIds.has(item.id)} />
            )}
            contentContainerStyle={styles.listContent}
          />
        </View>
      )}

      <View style={styles.footer}>
        <Button label={advanceLabel} variant="accent" onPress={onAdvance} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  listWrap: {
    flex: 1,
  },
  listContent: {
    paddingBottom: spacing.lg,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyBody: {
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  footer: {
    paddingVertical: spacing.md,
  },
});
