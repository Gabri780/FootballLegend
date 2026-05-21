import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { Bar } from '@/ui/primitives/Bar';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';

/** A serious-injury baseline recovery span, used to render the recovery Bar ratio. */
const RECOVERY_BASELINE_MATCHDAYS = 12;

/**
 * 03-06 (UI-SPEC Surface 2 — Health). Injury status `Pill` + a recovery `Bar`
 * (D-21) + the mental `Bar` (stress/confidence, D-24). The HIDDEN dynamic
 * `proneness` is NEVER read or rendered (D-22 / threat T-03-17) — the render path
 * never touches it. Composes Card / Bar / Pill / Text only; strings via t().
 */
export function HealthView() {
  const { t } = useTranslation(['ui']);
  const life = useCareerStore((s) => s.life);
  const health = life?.health ?? null;
  const injury = health?.injury ?? null;

  return (
    <Screen>
      <Text variant="heading">{t('ui:life.health.title')}</Text>

      <Card elevated style={styles.card}>
        <View style={styles.tagRow}>
          {injury ? (
            <Pill label={t(`ui:life.health.severity.${injury.severity}`)} />
          ) : (
            <Pill label={t('ui:life.health.fullyFit')} />
          )}
        </View>
        {injury ? (
          <Bar
            value={Math.max(
              0,
              RECOVERY_BASELINE_MATCHDAYS - injury.recoveryMatchdaysRemaining,
            )}
            max={RECOVERY_BASELINE_MATCHDAYS}
            label={t('ui:life.health.recovery')}
          />
        ) : null}
        <Bar value={health?.mental ?? 0} max={100} label={t('ui:life.health.mental')} />
      </Card>

      {!injury ? (
        <Card style={styles.card}>
          <Text variant="body" color="textMuted">
            {t('ui:life.health.empty.body')}
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.md },
  tagRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
    flexWrap: 'wrap',
  },
});
