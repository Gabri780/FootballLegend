import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { formatEuro } from '@/domain/economy/scales';
import { settleMonth } from '@/domain/life/money/ledger';

/** Below this net worth the headline reads as the risk-of-ruin (destructive) state. */
const AT_RISK_THRESHOLD = 0;

/**
 * 03-06 (UI-SPEC Surface 2 — Money). A net-worth `display` headline (rendered
 * destructive when at-or-below the at-risk threshold), a lean ledger of the
 * current month's settle lines, then the assets + investments lists. The ledger
 * is derived read-only via settleMonth (the same deterministic command-layer
 * function) — render never samples RNG. Composes Card / Pill / Text only.
 */
export function MoneyView() {
  const { t } = useTranslation(['ui']);
  const life = useCareerStore((s) => s.life);
  const money = life?.money ?? null;

  if (!money) {
    return (
      <Screen>
        <Text variant="heading">{t('ui:life.money.title')}</Text>
      </Screen>
    );
  }

  const atRisk = money.netWorth <= AT_RISK_THRESHOLD;
  // Read-only ledger preview (deterministic; no RNG) — a 'normal' lifestyle and
  // the NL default tax are a faithful no-op preview of the next settle beat.
  const ledger = settleMonth(money, 'country.NL', { lifestyle: 'normal' });

  return (
    <Screen>
      <Text variant="heading">{t('ui:life.money.title')}</Text>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Card elevated style={styles.card}>
          <Text variant="label" color="textMuted">
            {t('ui:life.money.netWorth')}
          </Text>
          <Text variant="display" tabular color={atRisk ? 'destructive' : 'textPrimary'}>
            {formatEuro(money.netWorth)}
          </Text>
          {atRisk ? (
            <View style={styles.tagRow}>
              <Pill label={t('ui:life.money.atRisk')} />
            </View>
          ) : null}
        </Card>

        <Card style={styles.card}>
          <Text variant="label" color="textMuted">
            {t('ui:life.money.ledgerTitle')}
          </Text>
          {ledger.lines.map((line) => (
            <View key={line.labelKey} style={styles.row}>
              <Text variant="body" color="textMuted">
                {t(`ui:life.${line.labelKey}`)}
              </Text>
              <Text variant="label" tabular color={line.amount < 0 ? 'destructive' : 'textPrimary'}>
                {formatEuro(line.amount)}
              </Text>
            </View>
          ))}
        </Card>

        <Card style={styles.card}>
          <Text variant="label" color="textMuted">
            {t('ui:life.money.assetsTitle')}
          </Text>
          {money.assets.length > 0 ? (
            money.assets.map((asset, i) => (
              <View key={`${asset.kind}-${i}`} style={styles.row}>
                <Text variant="body">{t(`ui:life.money.assetKind.${asset.kind}`)}</Text>
                <Text variant="label" tabular>
                  {formatEuro(asset.resaleValue)}
                </Text>
              </View>
            ))
          ) : (
            <Text variant="body" color="textMuted" style={styles.body}>
              {t('ui:life.money.assetsEmpty.body')}
            </Text>
          )}
        </Card>

        <Card style={styles.card}>
          <Text variant="label" color="textMuted">
            {t('ui:life.money.investmentsTitle')}
          </Text>
          {money.investments.map((inv, i) => (
            <View key={`${inv.kind}-${i}`} style={styles.row}>
              <Text variant="body">{t(`ui:life.money.investmentKind.${inv.kind}`)}</Text>
              <Text variant="label" tabular>
                {formatEuro(inv.principal)}
              </Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.lg },
  card: { marginTop: spacing.md },
  body: { marginTop: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  tagRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
});
