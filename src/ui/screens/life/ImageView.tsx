import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { Bar } from '@/ui/primitives/Bar';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { formatEuro } from '@/domain/economy/scales';

/**
 * 03-06 (UI-SPEC Surface 2 — Image). A single reputation `Bar` (0–100, D-11) +
 * sponsor-tier `Pill`s and the active-deals list (reputation-gated, D-20). The
 * sponsors live on the money slice (SponsorshipV3); image only owns reputation.
 * Composes Card / Bar / Pill / Text only. All strings via t() (INFRA-03).
 */
export function ImageView() {
  const { t } = useTranslation(['ui']);
  const life = useCareerStore((s) => s.life);
  const reputation = life?.image.reputation ?? 0;
  const sponsors = life?.money.sponsors ?? [];

  return (
    <Screen>
      <Text variant="heading">{t('ui:life.image.title')}</Text>

      <Card elevated style={styles.card}>
        <Bar value={reputation} max={100} label={t('ui:life.image.reputation')} />
      </Card>

      <Card style={styles.card}>
        <Text variant="label" color="textMuted">
          {t('ui:life.image.sponsorsTitle')}
        </Text>
        {sponsors.length > 0 ? (
          sponsors.map((sp, i) => (
            <View key={`${sp.tier}-${i}`} style={styles.row}>
              <Pill label={t('ui:life.image.sponsorTier', { tier: sp.tier })} />
              <Text variant="label" tabular>
                {formatEuro(sp.payPerMonth)}
              </Text>
            </View>
          ))
        ) : (
          <Text variant="body" color="textMuted" style={styles.body}>
            {t('ui:life.image.sponsorsEmpty.body')}
          </Text>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.md },
  body: { marginTop: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
});
