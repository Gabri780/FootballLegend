import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { displayName } from '@/content/contentProvider';
import {
  useCareerStore,
  readCareerSeasons,
  readCareerSeason,
  readCareerLifeBeats,
} from '@/stores/careerStore';
import type { ReadSeasonResult, ClosedSeasonLifeBeat } from '@/persistence/historyStore';
import type { MatchResultV1T } from '@/persistence/schema';
import { SeasonGroupHeader } from './SeasonGroupHeader';
import { SeasonSummaryCard, type SeasonSummaryStats } from './SeasonSummaryCard';

/**
 * How many season GROUPS to read on mount + per "load more" page. The timeline
 * NEVER reads the whole career into memory (Pitfall 5 / T-04-06-01 / SC2) — it
 * pages `readCareerSeason`/`readCareerLifeBeats` per-season-group as groups scroll
 * into the viewport. `listSeasons` is the cheap index read (one call) that drives
 * BOTH the jump-by-season affordance and lazy group loading.
 */
const PAGE_SIZE = 3;

/** A loaded season group's render payload (summary + a few highlight rows). */
interface SeasonGroup {
  season: number;
  summary: SeasonSummaryStats;
  trophies: string[];
  lifeBeatKeys: string[];
  /** Match-highlight rows (light — only notable matches surface in the top list). */
  highlights: HighlightRow[];
}

interface HighlightRow {
  id: string;
  kind: 'match' | 'transfer' | 'life-beat';
  /** Pre-resolved primary line text fragments (entity names already via displayName). */
  primary: string;
  /** Optional secondary line (the player's stat line for a match). */
  secondary?: string;
  /** Optional category label key. */
  categoryKey: string;
}

/** A flat FlashList row, discriminated by `type` (sticky headers + content). */
type TimelineRow =
  | { type: 'header'; key: string; season: number }
  | { type: 'summary'; key: string; season: number; group: SeasonGroup }
  | { type: 'highlight'; key: string; season: number; row: HighlightRow };

/** A match is a timeline "highlight" only when notable (a goal/assist or a big rating). */
function isHighlight(line: MatchResultV1T['playerLine']): boolean {
  if (!line) return false;
  return line.goals > 0 || line.assists > 0 || line.rating >= 8;
}

/** Build the light highlight rows for one season group from its read result. */
function buildHighlights(
  season: ReadSeasonResult,
  lifeBeats: ClosedSeasonLifeBeat[],
): HighlightRow[] {
  const rows: HighlightRow[] = [];

  for (const m of season.playerMatches) {
    const line = (m.line as MatchResultV1T).playerLine;
    if (!isHighlight(line)) continue;
    const match = m.line as MatchResultV1T;
    rows.push({
      id: `match:${m.fixtureId}`,
      kind: 'match',
      categoryKey: 'ui:history.category.match',
      primary: `${displayName(match.homeId)} ${match.homeGoals}-${match.awayGoals} ${displayName(match.awayId)}`,
      secondary: line
        ? `${line.minutes}′ · ${line.goals}G ${line.assists}A · ${line.rating.toFixed(1)}`
        : undefined,
    });
  }

  for (const t of season.transfers) {
    rows.push({
      id: `transfer:${season.season}:${t.clubFrom}:${t.clubTo}`,
      kind: 'transfer',
      categoryKey: 'ui:history.category.transfer',
      primary: `${displayName(t.clubFrom)} → ${displayName(t.clubTo)}`,
    });
  }

  for (const b of lifeBeats) {
    rows.push({
      id: `life:${season.season}:${b.beat}`,
      kind: 'life-beat',
      categoryKey: 'ui:history.category.life',
      primary: b.payload.bodyKey,
    });
  }

  return rows;
}

/** Flatten loaded season groups (newest-first) into the FlashList row array. */
function flattenGroups(groups: SeasonGroup[]): TimelineRow[] {
  const rows: TimelineRow[] = [];
  for (const g of groups) {
    rows.push({ type: 'header', key: `h:${g.season}`, season: g.season });
    rows.push({ type: 'summary', key: `s:${g.season}`, season: g.season, group: g });
    for (const r of g.highlights) {
      rows.push({ type: 'highlight', key: `r:${g.season}:${r.id}`, season: g.season, row: r });
    }
  }
  return rows;
}

/**
 * 04-06 (D-14/D-15/D-16, PERS-02 / UI-03) — the Historial tab home: a single
 * reverse-chronological virtualized timeline grouped by season with sticky
 * `SeasonGroupHeader`s, each group LED by a memoized `SeasonSummaryCard`, with a
 * jump-by-season affordance to reach an early year without infinite scroll, and the
 * full match-by-match detail behind a per-season drill-down (D-15 — opened from the
 * summary card / a season tap).
 *
 * PERF (D-18, the single most perf-critical screen, SC2): `listSeasons` is the only
 * eager read (the cheap index); season GROUPS are read lazily via `readCareerSeason`
 * + `readCareerLifeBeats` PER GROUP as they scroll into view (PAGE_SIZE at a time) —
 * the whole career is NEVER loaded into one array. FlashList virtualizes; the season
 * cards + headers are `React.memo`'d; no scroll-driven animation.
 */
export function HistoryTimeline() {
  const { t } = useTranslation(['ui']);
  const { colors } = useTheme();
  const nav = useNavigation();
  const careerId = useCareerStore((s) => s.rngSeed);
  const listRef = useRef<FlashListRef<TimelineRow>>(null);

  // The season INDEX (descending = newest-first), read once via listSeasons.
  const [seasonsDesc, setSeasonsDesc] = useState<number[] | null>(null);
  // The loaded groups, in the same newest-first order as seasonsDesc.
  const [groups, setGroups] = useState<SeasonGroup[]>([]);
  // How many groups (from the top) we've loaded so far (the viewport window).
  const [loadedCount, setLoadedCount] = useState(0);
  // In-flight guard (CR-02): serializes overlapping loadGroupsUpTo passes so the
  // initial-load effect and a fast jump can't both start from the same stale
  // `loadedCount` and double-append the same season groups (duplicate React keys).
  const loadingRef = useRef(false);
  // The season the user asked to jump to (D-16) — scrolled to in an effect once
  // its group has loaded into the flattened rows.
  const [pendingJump, setPendingJump] = useState<number | null>(null);

  // Index read (one call). Drives the jump affordance + lazy group loading.
  useEffect(() => {
    let cancelled = false;
    if (!careerId) {
      setSeasonsDesc([]);
      return;
    }
    void (async () => {
      const asc = await readCareerSeasons(careerId);
      if (cancelled) return;
      setSeasonsDesc([...asc].sort((a, b) => b - a));
    })();
    return () => {
      cancelled = true;
    };
  }, [careerId]);

  // Read ONE more page of season groups (per-group reads — never the whole career).
  const loadGroupsUpTo = useCallback(
    async (targetCount: number) => {
      if (!careerId || !seasonsDesc) return;
      const next = Math.min(targetCount, seasonsDesc.length);
      if (next <= loadedCount) return;
      // In-flight guard (CR-02): if a pass is already running, bail — its `next`
      // already covers (or will be re-driven for) this target. Serializing here is
      // what stops two overlapping passes from reading the same stale `loadedCount`.
      if (loadingRef.current) return;
      loadingRef.current = true;
      try {
        const newGroups: SeasonGroup[] = [];
        for (let i = loadedCount; i < next; i++) {
          const season = seasonsDesc[i];
          const read = await readCareerSeason(careerId, season);
          if (!read) continue;
          const beats = await readCareerLifeBeats(careerId, season);
          newGroups.push({
            season,
            summary: {
              appearances: read.summary.playerStats.appearances,
              goals: read.summary.playerStats.goals,
              assists: read.summary.playerStats.assists,
              avgRating: read.summary.playerStats.avgRating,
            },
            trophies: Object.values(read.summary.championPerLeague),
            lifeBeatKeys: beats.map((b) => b.payload.bodyKey),
            highlights: buildHighlights(read, beats),
          });
        }
        // Belt-and-suspenders de-dupe (CR-02): append only seasons not already
        // present so no group is ever appended twice — guaranteeing no duplicate
        // `header`/`summary` React keys even if a future caller races the guard.
        setGroups((prev) => {
          const have = new Set(prev.map((g) => g.season));
          return [...prev, ...newGroups.filter((g) => !have.has(g.season))];
        });
        setLoadedCount(next);
      } finally {
        loadingRef.current = false;
      }
    },
    [careerId, seasonsDesc, loadedCount],
  );

  // Load the initial viewport window once the index is known (NOT the whole career).
  useEffect(() => {
    if (seasonsDesc && seasonsDesc.length > 0 && loadedCount === 0) {
      void loadGroupsUpTo(PAGE_SIZE);
    }
  }, [seasonsDesc, loadedCount, loadGroupsUpTo]);

  const rows = useMemo<TimelineRow[]>(() => flattenGroups(groups), [groups]);

  // Once the pending-jump season's group has loaded into `rows`, scroll to it.
  useEffect(() => {
    if (pendingJump === null) return;
    const headerIndex = rows.findIndex((r) => r.type === 'header' && r.season === pendingJump);
    if (headerIndex >= 0) {
      try {
        // scrollToIndex can throw / no-op when the target row isn't yet measured by
        // FlashList's render window (a long-career jump to an out-of-window early
        // season — exactly the SC5 low-end-Android case). Guard it (CR-02): on
        // success clear the jump; on failure RETAIN pendingJump so this effect
        // re-runs and retries when `rows` next changes (more groups load / the row
        // gets measured) — the [pendingJump, rows] deps give the retry for free.
        listRef.current?.scrollToIndex({ index: headerIndex, animated: false });
        setPendingJump(null);
      } catch {
        // Keep pendingJump set — retry on the next rows change. Never crash the screen.
      }
    }
  }, [pendingJump, rows]);

  // Sticky season headers — the index of every 'header' row in the flat list.
  const stickyHeaderIndices = useMemo(
    () => rows.map((r, i) => (r.type === 'header' ? i : -1)).filter((i) => i >= 0),
    [rows],
  );

  const onEndReached = useCallback(() => {
    void loadGroupsUpTo(loadedCount + PAGE_SIZE);
  }, [loadGroupsUpTo, loadedCount]);

  // Jump-by-season (D-16): loading up to the chosen season happens here; the actual
  // scroll fires in the effect above once that group's header exists in `rows`.
  const jumpToSeason = useCallback(
    (season: number) => {
      if (!seasonsDesc) return;
      const targetIdx = seasonsDesc.indexOf(season);
      if (targetIdx < 0) return;
      void loadGroupsUpTo(targetIdx + 1);
      setPendingJump(season);
    },
    [seasonsDesc, loadGroupsUpTo],
  );

  const onViewMatches = useCallback(
    (season: number) => {
      // The route registry lives in navigation.tsx; cast through a loose nav
      // signature here (the SeasonDrillDown route is registered on HistorialStack).
      (nav.navigate as (n: string, p?: object) => void)('SeasonDrillDown', { season });
    },
    [nav],
  );

  const renderItem = useCallback(
    ({ item }: { item: TimelineRow }) => {
      if (item.type === 'header') return <SeasonGroupHeader season={item.season} />;
      if (item.type === 'summary') {
        return (
          <SeasonSummaryCard
            season={item.group.season}
            stats={item.group.summary}
            trophies={item.group.trophies}
            lifeBeatKeys={item.group.lifeBeatKeys}
            onViewMatches={() => onViewMatches(item.group.season)}
          />
        );
      }
      return <HighlightRowView row={item.row} />;
    },
    [onViewMatches],
  );

  // Empty state: index resolved and there are no stored seasons yet.
  if (seasonsDesc !== null && seasonsDesc.length === 0) {
    return (
      <Screen>
        <View style={styles.empty}>
          <Text variant="heading">{t('ui:history.empty.heading')}</Text>
          <Text variant="body" color="textMuted" style={styles.emptyBody}>
            {t('ui:history.empty.body')}
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      {seasonsDesc && seasonsDesc.length > 0 ? (
        <View
          style={styles.jumpRail}
          accessibilityRole="adjustable"
          accessibilityLabel={t('ui:history.jumpA11y')}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.jumpContent}>
            {seasonsDesc.map((season) => (
              <Pressable
                key={season}
                onPress={() => void jumpToSeason(season)}
                accessibilityRole="button"
                accessibilityLabel={t('ui:history.jumpToA11y', { season })}
                style={[styles.jumpChip, { backgroundColor: colors.surfaceElevated }]}
              >
                <Text variant="label" tabular color="accent">
                  {String(season)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.listWrap}>
        <FlashList
          ref={listRef}
          data={rows}
          keyExtractor={(item) => item.key}
          renderItem={renderItem}
          stickyHeaderIndices={stickyHeaderIndices}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          contentContainerStyle={styles.listContent}
        />
      </View>
    </Screen>
  );
}

/** A single light highlight row (match highlight / transfer / life beat). */
function HighlightRowView({ row }: { row: HighlightRow }) {
  const { t } = useTranslation(['ui']);
  return (
    <Card style={styles.highlight}>
      <View style={styles.highlightHeader}>
        <Pill label={t(row.categoryKey)} />
      </View>
      <Text variant="body" numberOfLines={2}>
        {row.kind === 'life-beat' ? t(`ui:${row.primary}`) : row.primary}
      </Text>
      {row.secondary ? (
        <Text variant="label" color="textMuted" tabular>
          {row.secondary}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  listWrap: { flex: 1 },
  listContent: { paddingBottom: spacing.lg },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyBody: { textAlign: 'center', marginTop: spacing.sm },
  jumpRail: { paddingVertical: spacing.sm },
  jumpContent: { gap: spacing.xs, paddingHorizontal: spacing.md },
  jumpChip: {
    minWidth: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  highlight: {
    gap: spacing.xs,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  highlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
