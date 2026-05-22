import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { spacing } from '@/ui/theme/tokens';
import { useTheme } from '@/ui/theme/ThemeContext';
import { displayName } from '@/content/contentProvider';
import { useCareerStore } from '@/stores/careerStore';

/**
 * 04-07 (D-05, UI-01) — the Selección sub-section of Equipo-Mundo. Re-homes the
 * inherited Phase-2 national-team surfaces as a READ view: the pending call-up (if
 * the international window raised one), the player's most-recent qualifier / summer
 * tournament run, and the continental cup result. The decision FLOW itself stays in
 * the interrupt layer (call-up.tsx) — this is the persistent "where do I stand with
 * the national team" view. EVERY nation / club name routes through `displayName()`
 * (INFRA-04). Shows the inherited "No call-up yet." empty state when nothing exists.
 */
export function SeleccionView() {
  const { t } = useTranslation(['ui']);
  const { colors } = useTheme();
  const pending = useCareerStore((s) => s.pendingCallup);
  const summary = useCareerStore((s) => s.lastTournamentSummary);

  if (!pending && !summary) {
    return (
      <View style={styles.empty}>
        <Text variant="heading">{t('ui:world.seleccion.empty.heading')}</Text>
        <Text variant="body" color="textMuted" style={styles.emptyBody}>
          {t('ui:world.seleccion.empty.body')}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {pending ? (
        <Card accent style={styles.card}>
          <Text variant="label" color="textMuted">
            {t('ui:world.seleccion.pendingTitle')}
          </Text>
          <View style={styles.row}>
            <Text variant="body">{t('ui:career.callup.nation')}</Text>
            <Text variant="label" tabular>
              {displayName(pending.nationId)}
            </Text>
          </View>
          {pending.tournaments.length > 0 ? (
            <View style={styles.tags}>
              {pending.tournaments.map((kind) => (
                <Pill key={kind} label={t(`ui:career.callup.competition.${kind}`)} color={colors.accent} />
              ))}
            </View>
          ) : (
            <Text variant="label" color="textMuted">
              {t('ui:career.callup.qualifiersOnly')}
            </Text>
          )}
        </Card>
      ) : null}

      {summary ? (
        <>
          <Card style={styles.card}>
            <Text variant="label" color="textMuted">
              {t('ui:world.seleccion.nationTitle')}
            </Text>
            <Text variant="body">{displayName(summary.nationId)}</Text>
          </Card>

          {summary.qualifier ? (
            <Card style={styles.card}>
              <Text variant="label" color="textMuted">
                {t('ui:career.tournament.qualifiersTitle')}
              </Text>
              <View style={styles.statsRow}>
                <Stat label={t('ui:career.tournament.statApps')} value={String(summary.qualifier.appearances)} />
                <Stat label={t('ui:career.tournament.statGoals')} value={String(summary.qualifier.goals)} />
                <Stat label={t('ui:career.tournament.statAssists')} value={String(summary.qualifier.assists)} />
                <Stat label={t('ui:career.tournament.statRating')} value={summary.qualifier.avgRating.toFixed(2)} />
              </View>
            </Card>
          ) : null}

          {summary.tournament ? (
            <Card style={styles.card}>
              <Text variant="label" color="textMuted">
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
        </>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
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
  root: { flex: 1 },
  content: { paddingVertical: spacing.sm, gap: spacing.md },
  empty: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyBody: { textAlign: 'center', marginTop: spacing.sm },
  card: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  tags: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { alignItems: 'center' },
});
