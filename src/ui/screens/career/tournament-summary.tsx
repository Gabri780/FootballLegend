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
import { routeAfterIntl } from '@/stores/commands/advanceMatchday';

/**
 * Tournament summary (WORLD-03 / D-13 / D-23). After an accepted call-up, shows
 * the player's qualifier run + stat line, the summer tournament champion (if one
 * fired), the continental club champion, and the player's-league domestic-cup
 * champion as a title line (D-13). The bracket trees are stored on
 * world.competitions; this is the aggregate summary now — Phase 5 attaches live
 * KO presentation to the same stored trees. All strings via t().
 */
export function TournamentSummaryScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const summary = useCareerStore((s) => s.lastTournamentSummary);

  if (!summary) {
    routeAfterIntl();
    return null;
  }

  return (
    <Screen>
      <View style={styles.headline}>
        <Glyph icon={{ family: 'Ionicons', name: 'trophy-outline' }} size={28} color={colors.accent} />
        <Text variant="heading">{t('ui:career.tournament.title')}</Text>
      </View>
      <Text variant="body" color="textMuted">
        {t('ui:career.tournament.nation', { nation: displayName(summary.nationId) })}
      </Text>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {summary.qualifier ? (
          <Card style={styles.card}>
            <Text variant="label">{t('ui:career.tournament.qualifiersTitle')}</Text>
            <View style={styles.statsRow}>
              <Stat label={t('ui:career.tournament.statApps')} value={summary.qualifier.appearances} />
              <Stat label={t('ui:career.tournament.statGoals')} value={summary.qualifier.goals} />
              <Stat label={t('ui:career.tournament.statAssists')} value={summary.qualifier.assists} />
              <Stat label={t('ui:career.tournament.statRating')} value={summary.qualifier.avgRating} />
            </View>
          </Card>
        ) : null}

        {summary.tournament ? (
          <Card style={styles.card}>
            <Text variant="label">
              {t(`ui:career.tournament.kind.${summary.tournament.kind}`)}
            </Text>
            <View style={styles.row}>
              <Text variant="body" color="textMuted">
                {t('ui:career.tournament.champion')}
              </Text>
              <Text variant="label" tabular>
                {displayName(summary.tournament.champion)}
              </Text>
            </View>
          </Card>
        ) : null}

        {summary.continentalChampion ? (
          <Card style={styles.card}>
            <Text variant="label">{t('ui:career.tournament.continentalTitle')}</Text>
            <View style={styles.row}>
              <Text variant="body" color="textMuted">
                {t('ui:career.tournament.champion')}
              </Text>
              <Text variant="label" tabular>
                {displayName(summary.continentalChampion)}
              </Text>
            </View>
          </Card>
        ) : null}

        {summary.domesticCupChampion ? (
          <Card style={styles.card}>
            <Text variant="label">{t('ui:career.tournament.domesticCupTitle')}</Text>
            <View style={styles.row}>
              <Text variant="body" color="textMuted">
                {summary.domesticCupLeagueId
                  ? displayName(`league.${summary.domesticCupLeagueId}`)
                  : t('ui:career.tournament.domesticCupTitle')}
              </Text>
              <Text variant="label" tabular>
                {displayName(summary.domesticCupChampion)}
              </Text>
            </View>
          </Card>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Button label={t('ui:career.tournament.continue')} variant="accent" onPress={routeAfterIntl} />
      </View>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text variant="label" tabular>
        {value}
      </Text>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scroll: { flex: 1, marginTop: spacing.md },
  scrollContent: { paddingBottom: spacing.lg },
  card: { marginTop: spacing.md },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  stat: { alignItems: 'center' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    marginTop: spacing.xs,
  },
  footer: {
    paddingVertical: spacing.md,
  },
});
