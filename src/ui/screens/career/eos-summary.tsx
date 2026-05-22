import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Card } from '@/ui/primitives/Card';
import { Glyph } from '@/ui/primitives/Glyph';
import { spacing, colors } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { displayName } from '@/content/contentProvider';
import { dismissEosToGala } from '@/stores/commands/advanceMatchday';

/**
 * End-of-season summary (UI-SPEC Surface #11). Display headline (trophy), the
 * user's season-stat totals Card, a mini final league table (all 18 rows), and
 * the off-season delta callouts. `Continue to next season` dismisses to the Hub —
 * or to the Contract Renewal modal when the contract is up (handled by dismissEos).
 *
 * Reads the just-finished season's data from the store (season stats + final
 * table). The headline season is currentDate.season - 1 (currentDate already
 * rolled to the new season when advanceMatchday closed matchday 34).
 */
export function EosSummaryScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const player = useCareerStore((s) => s.player);
  const world = useCareerStore((s) => s.world);
  const stats = useCareerStore((s) => s.playerSeasonStats);
  const currentDate = useCareerStore((s) => s.currentDate);

  const seasonJustEnded = Math.max(1, currentDate.season - 1);
  // 02-01 — per-league table: the user's own league (whose clubs include theirs).
  const playerClubId = player?.contract.clubId;
  const playerLeague =
    world && playerClubId
      ? Object.values(world.leagues).find((l) => l.clubs.includes(playerClubId))
      : undefined;
  const rows = playerLeague?.table?.rows ?? [];
  const avgRating =
    stats.ratings.length > 0
      ? stats.ratings.reduce((a, b) => a + b, 0) / stats.ratings.length
      : 0;

  // endOfSeason delta callouts — the effective per-face deltas computed by
  // applyEosDelta (new face − old face, post-clamp). Only non-zero faces show.
  const eosFaceDeltas = useCareerStore((s) => s.lastEosFaceDeltas);
  const FACES = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const;
  const callouts = eosFaceDeltas
    ? FACES.map((f) => ({ face: f, delta: eosFaceDeltas[f] ?? 0 })).filter((d) => d.delta !== 0)
    : [];

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headlineRow}>
          <Glyph icon={{ family: 'Ionicons', name: 'trophy-outline' }} size={32} color={colors.accent} />
          <Text variant="display">{t('ui:career.eos.headline', { season: seasonJustEnded })}</Text>
        </View>

        <Card elevated style={styles.section}>
          <Text variant="label" color="textMuted">
            {t('ui:career.eos.statsTitle')}
          </Text>
          <StatLine label={t('ui:career.eos.statAppearances')} value={String(stats.appearances)} />
          <StatLine label={t('ui:career.eos.statGoals')} value={String(stats.goals)} />
          <StatLine label={t('ui:career.eos.statAssists')} value={String(stats.assists)} />
          <StatLine label={t('ui:career.eos.statAvgRating')} value={avgRating.toFixed(1)} />
        </Card>

        {rows.length > 0 ? (
          <Card style={styles.section}>
            <View style={styles.tableHead}>
              <Text variant="label" color="textMuted">
                {t('ui:career.eos.tableTitle')}
              </Text>
              <Text variant="label" color="textMuted">
                {t('ui:career.eos.tableHeaderPts')}
              </Text>
            </View>
            {rows.map((r, i) => (
              <View key={r.clubId} style={styles.tableRow}>
                <Text
                  variant="body"
                  color={r.clubId === player?.contract.clubId ? 'accent' : 'textPrimary'}
                >
                  {`${i + 1}. ${displayName(r.clubId)}`}
                </Text>
                <Text variant="label" tabular>
                  {String(r.points)}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        <Card style={styles.section}>
          <Text variant="label" color="textMuted">
            {t('ui:career.eos.deltaTitle')}
          </Text>
          {callouts.length > 0 ? (
            callouts.map(({ face, delta }) => (
              <View key={face} style={styles.deltaRow}>
                <Text variant="body">{t(`ui:career.playerCard.faceNames.${face}`)}</Text>
                <Text variant="label" tabular color={delta > 0 ? 'accent' : 'destructive'}>
                  {`${delta > 0 ? '+' : ''}${delta}`}
                </Text>
              </View>
            ))
          ) : (
            <Text variant="body" color="textMuted">
              {t('ui:career.eos.noChange')}
            </Text>
          )}
        </Card>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label={t('common:cta.continueNextSeason')}
          variant="accent"
          onPress={() => dismissEosToGala()}
        />
      </View>
    </Screen>
  );
}

function StatLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statLine}>
      <Text variant="body" color="textMuted">
        {label}
      </Text>
      <Text variant="label" tabular>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: spacing.lg,
  },
  headlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  section: {
    marginTop: spacing.md,
  },
  statLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  tableHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  deltaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  footer: {
    paddingVertical: spacing.md,
  },
});
