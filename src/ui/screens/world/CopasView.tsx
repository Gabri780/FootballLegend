import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { displayName } from '@/content/contentProvider';
import { useCareerStore } from '@/stores/careerStore';
import { playerLeagueId } from './worldReadModel';
import type { TournamentV2T, BracketRoundV2T } from '@/persistence/schema';

/** Narrow an unknown competition value to a resolved TournamentV2-shaped record. */
function asTournament(value: unknown): TournamentV2T | null {
  if (value == null || typeof value !== 'object') return null;
  const t = value as Partial<TournamentV2T>;
  if (typeof t.kind !== 'string' || typeof t.season !== 'number' || typeof t.champion !== 'string') {
    return null;
  }
  return t as TournamentV2T;
}

interface CupView {
  id: string;
  kind: TournamentV2T['kind'];
  season: number;
  leagueId?: string;
  knockout: BracketRoundV2T[];
  champion: string;
}

/**
 * 04-07 (D-05, UI-01) — the Copas sub-section of Equipo-Mundo. Renders the stored
 * domestic-cup + continental bracket trees (kept on `world.competitions` since Phase
 * 2) as collapsible round columns. Each tie marks the ELIMINATED side destructive and
 * the player's club path accent-highlighted (UI-SPEC §4). EVERY club name routes
 * through `displayName()` (INFRA-04). No new game state — a pure read over the
 * already-validated competition trees.
 */
export function CopasView() {
  const { t } = useTranslation(['ui']);
  const { colors } = useTheme();
  const world = useCareerStore((s) => s.world);
  const player = useCareerStore((s) => s.player);

  const ownClubId = player?.contract.clubId;
  const ownLeagueId = useMemo(
    () => (world && player ? playerLeagueId(world, player.contract.clubId) : null),
    [world, player],
  );

  // The cups, newest-first, that carry a knockout bracket tree (cup + continental).
  const cups = useMemo<CupView[]>(() => {
    if (!world) return [];
    const out: CupView[] = [];
    for (const [id, raw] of Object.entries(world.competitions)) {
      const tr = asTournament(raw);
      if (!tr) continue;
      if (tr.kind !== 'domesticCup' && tr.kind !== 'continental') continue;
      if (tr.knockout.length === 0) continue;
      out.push({ id, kind: tr.kind, season: tr.season, leagueId: tr.leagueId, knockout: tr.knockout, champion: tr.champion });
    }
    return out.sort((a, b) => b.season - a.season);
  }, [world]);

  const [expanded, setExpanded] = useState<string | null>(cups[0]?.id ?? null);

  if (!world || cups.length === 0) {
    return (
      <View style={styles.empty}>
        <Text variant="body" color="textMuted">
          {t('ui:world.copas.empty')}
        </Text>
      </View>
    );
  }

  const cupTitle = (cup: CupView): string =>
    cup.kind === 'continental'
      ? t('ui:world.copas.continental')
      : cup.leagueId
        ? t('ui:world.copas.domesticOf', { league: displayName(`league.${cup.leagueId}`) })
        : t('ui:world.copas.domestic');

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {cups.map((cup) => {
        const open = expanded === cup.id;
        const ownInThisCup = cup.kind === 'continental' || cup.leagueId === ownLeagueId;
        return (
          <Card key={cup.id} style={styles.cupCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={t('ui:world.copas.toggleA11y', { cup: cupTitle(cup), season: cup.season })}
              onPress={() => setExpanded(open ? null : cup.id)}
              style={styles.cupHeader}
            >
              <View style={styles.cupHeaderText}>
                <Text variant="heading">{cupTitle(cup)}</Text>
                <Text variant="label" tabular color="textMuted">
                  {t('ui:world.liga.seasonTag', { season: cup.season })}
                </Text>
              </View>
              <Pill label={t('ui:world.copas.champion', { name: displayName(cup.champion) })} />
            </Pressable>

            {open ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roundsRow}>
                {cup.knockout.map((round) => (
                  <View key={round.round} style={styles.roundCol}>
                    <Text variant="label" color="textMuted" style={styles.roundLabel}>
                      {t(`ui:world.copas.round.${round.round}`, { defaultValue: round.round })}
                    </Text>
                    {round.ties.map((tie, i) => {
                      const homeOut = tie.advancerId !== tie.homeId;
                      const awayOut = tie.advancerId !== tie.awayId;
                      const homeOwn = ownInThisCup && tie.homeId === ownClubId;
                      const awayOwn = ownInThisCup && tie.awayId === ownClubId;
                      return (
                        <View
                          key={`${round.round}:${i}`}
                          style={[styles.tie, { borderColor: colors.surface }]}
                        >
                          <Text
                            variant="label"
                            numberOfLines={1}
                            color={homeOwn ? 'accent' : homeOut ? 'destructive' : 'textPrimary'}
                          >
                            {`${displayName(tie.homeId)} ${tie.homeGoals}`}
                          </Text>
                          <Text
                            variant="label"
                            numberOfLines={1}
                            color={awayOwn ? 'accent' : awayOut ? 'destructive' : 'textPrimary'}
                          >
                            {`${displayName(tie.awayId)} ${tie.awayGoals}`}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ))}
              </ScrollView>
            ) : null}
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingVertical: spacing.sm, gap: spacing.md },
  empty: { paddingVertical: spacing.lg },
  cupCard: { gap: spacing.sm },
  cupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  cupHeaderText: { gap: spacing.xs },
  roundsRow: { gap: spacing.md, paddingTop: spacing.sm },
  roundCol: { gap: spacing.xs, minWidth: 140 },
  roundLabel: { marginBottom: spacing.xs },
  tie: {
    borderWidth: 1,
    borderRadius: 8,
    padding: spacing.sm,
    gap: spacing.xs,
  },
});
