import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { CascadeCard, type CascadeStep } from '@/ui/screens/life/CascadeCard';
import { spacing } from '@/ui/theme/tokens';
import { displayName } from '@/content/contentProvider';

/** D-07 — the feed-entry slide-in stays within the motion budget (≤300ms, native). */
const ENTER_MS = 280;

/** One stat-line cell on a match entry (MIN/G/A/RAT). */
export interface FeedMatchLine {
  minutes: number;
  goals: number;
  assists: number;
  rating: number;
}

/** A reverse-chronological feed entry (D-03/D-04). Discriminated by `kind`. */
export type FeedEntryModel =
  | {
      kind: 'match';
      id: string;
      season: number;
      week: number;
      homeId: string;
      awayId: string;
      homeGoals: number;
      awayGoals: number;
      /** The user-player's line (null when they didn't feature). */
      line: FeedMatchLine | null;
      /** Whether the player's team won/drew/lost (drives the result tint). */
      result: 'win' | 'draw' | 'loss';
      /** Resolved flavor i18n key (computed in the command layer, never in render). */
      flavorKey?: string;
    }
  | {
      kind: 'news';
      id: string;
      season: number;
      week: number;
      /** Resolved headline i18n key. */
      headlineKey: string;
      /** Resolved source label (already a string). */
      source: string;
    }
  | {
      kind: 'life-beat';
      id: string;
      season: number;
      week: number;
      systemId: 'relationships' | 'money' | 'image' | 'health';
      /** Resolved body i18n key. */
      bodyKey: string;
      /** Optional inline ±delta (signed number; raw points). */
      delta?: number;
    }
  | {
      kind: 'cascade';
      id: string;
      season: number;
      week: number;
      titleKey?: string;
      steps: CascadeStep[];
    };

interface FeedEntryProps {
  entry: FeedEntryModel;
  /**
   * D-07 — only the NEW top entries after Advance animate in. FlashList recycling +
   * `React.memo` keep existing rows stable; passing `animateIn={false}` on recycled
   * rows guarantees they never re-trigger the entering animation on scroll.
   */
  animateIn?: boolean;
}

/**
 * 04-05 (D-03/D-04/D-07, UI-01) — one memoized feed-entry card for the Carrera
 * home feed. Renders the four BitLife entry types:
 *  - match result: scoreline + MIN/G/A/RAT + a "Match" category Pill + a result-
 *    tinted accent (win) / destructive (loss) marker + flavor;
 *  - news/world: a `body` headline + a source Pill;
 *  - life beat: a system Pill + `body` + an inline ±delta;
 *  - cascade: the inherited Phase-3 `CascadeCard`, rendered in-feed.
 *
 * Perf-critical (D-18): `React.memo`'d pure component, no per-frame work in render.
 * The top-level node is an `Animated.View` with a Reanimated `FadeInDown` entering
 * animation (native driver) so a freshly-inserted top entry slides+fades in; the
 * cascade reveal layers on top of the CascadeCard. Existing rows do NOT re-animate
 * (the list passes `animateIn={false}` to recycled rows).
 */
function FeedEntryBase({ entry, animateIn = false }: FeedEntryProps) {
  const { t } = useTranslation(['ui', 'common']);
  const entering = animateIn ? FadeInDown.duration(ENTER_MS) : undefined;

  // UI-02 / CD-04 — every feed entry exposes ONE coherent screen-reader label
  // summarizing its content, never a fragment per inner glyph/Pill/Text. The top
  // `Animated.View` carries `accessible` + this composite label so the inner Card
  // body is read as a single announcement.
  const a11yLabel = composeFeedA11yLabel(entry, t);

  if (entry.kind === 'cascade') {
    // The cascade reveal IS the CascadeCard surfacing in the feed (D-07 moment 3);
    // its step rows may stagger ≤300ms total (handled inside the entering anim).
    return (
      <Animated.View
        accessible
        accessibilityLabel={a11yLabel}
        entering={entering}
        style={styles.row}
      >
        <CascadeCard titleKey={entry.titleKey} steps={entry.steps} onContinue={() => undefined} />
      </Animated.View>
    );
  }

  if (entry.kind === 'match') {
    const tint = entry.result === 'win' ? 'accent' : entry.result === 'loss' ? 'destructive' : 'textMuted';
    return (
      <Animated.View accessible accessibilityLabel={a11yLabel} entering={entering} style={styles.row}>
        <Card elevated accent={entry.result === 'win'} style={styles.card}>
          <View style={styles.headerRow}>
            <Pill label={t('ui:feed.category.match')} />
            <Text variant="label" color={tint} tabular>
              {`${entry.homeGoals}-${entry.awayGoals}`}
            </Text>
          </View>
          <Text variant="body" numberOfLines={1}>
            {`${displayName(entry.homeId)} ${entry.homeGoals}-${entry.awayGoals} ${displayName(entry.awayId)}`}
          </Text>
          {entry.line ? (
            <Text variant="label" color="textMuted" tabular style={styles.line}>
              {t('ui:feed.matchLine', {
                min: entry.line.minutes,
                g: entry.line.goals,
                a: entry.line.assists,
                rat: entry.line.rating.toFixed(1),
              })}
            </Text>
          ) : null}
          {entry.flavorKey ? (
            <Text variant="body" color="textMuted" style={styles.flavor}>
              {t(entry.flavorKey)}
            </Text>
          ) : null}
        </Card>
      </Animated.View>
    );
  }

  if (entry.kind === 'news') {
    return (
      <Animated.View accessible accessibilityLabel={a11yLabel} entering={entering} style={styles.row}>
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Pill label={entry.source} />
          </View>
          <Text variant="body">{t(entry.headlineKey, { season: entry.season })}</Text>
        </Card>
      </Animated.View>
    );
  }

  // life-beat
  const hasDelta = typeof entry.delta === 'number' && entry.delta !== 0;
  const positive = (entry.delta ?? 0) >= 0;
  return (
    <Animated.View accessible accessibilityLabel={a11yLabel} entering={entering} style={styles.row}>
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <Pill label={t(`ui:life.systems.${entry.systemId}`)} />
          {hasDelta ? (
            <Text variant="label" tabular color={positive ? 'accent' : 'destructive'}>
              {`${positive ? '+' : '-'}${Math.abs(entry.delta as number)}`}
            </Text>
          ) : null}
        </View>
        <Text variant="body">{t(`ui:${entry.bodyKey}`)}</Text>
      </Card>
    </Animated.View>
  );
}

/** A minimal i18n translate signature (avoids importing i18next's broad types). */
type TFn = (key: string, opts?: Record<string, unknown>) => string;

/**
 * Build the ONE composite screen-reader label for a feed entry (UI-02 / CD-04).
 * Each kind summarizes its content in a single coherent sentence over the same
 * already-displayed values; all label fragments resolve through `t()` (INFRA-03).
 */
function composeFeedA11yLabel(entry: FeedEntryModel, t: TFn): string {
  switch (entry.kind) {
    case 'match': {
      const result = t(`ui:feed.a11y.result.${entry.result}`);
      const line = entry.line
        ? t('ui:feed.a11y.matchLine', {
            min: entry.line.minutes,
            g: entry.line.goals,
            a: entry.line.assists,
            rat: entry.line.rating.toFixed(1),
          })
        : t('ui:feed.a11y.didNotFeature');
      return t('ui:feed.a11y.match', {
        home: displayName(entry.homeId),
        away: displayName(entry.awayId),
        homeGoals: entry.homeGoals,
        awayGoals: entry.awayGoals,
        result,
        line,
      });
    }
    case 'news':
      return t('ui:feed.a11y.news', {
        source: entry.source,
        headline: t(entry.headlineKey, { season: entry.season }),
      });
    case 'life-beat': {
      const delta =
        typeof entry.delta === 'number' && entry.delta !== 0
          ? t('ui:feed.a11y.delta', {
              sign: entry.delta >= 0 ? '+' : '-',
              value: Math.abs(entry.delta),
            })
          : '';
      return t('ui:feed.a11y.lifeBeat', {
        system: t(`ui:life.systems.${entry.systemId}`),
        body: t(`ui:${entry.bodyKey}`),
        delta,
      }).trim();
    }
    case 'cascade':
      return t('ui:feed.a11y.cascade');
  }
}

/**
 * `React.memo` with a key-stable comparison: re-render only when the entry id or
 * its `animateIn` flag changes (the model is immutable per id), so scroll/recycle
 * never re-runs the entering animation on an existing row.
 */
export const FeedEntry = memo(
  FeedEntryBase,
  (prev, next) => prev.entry.id === next.entry.id && prev.animateIn === next.animateIn,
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
    justifyContent: 'space-between',
  },
  line: {
    marginTop: spacing.xs,
  },
  flavor: {
    marginTop: spacing.xs,
  },
});
