import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { Bar } from '@/ui/primitives/Bar';
import { ListRow } from '@/ui/primitives/ListRow';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { formatEuro } from '@/domain/economy/scales';
import { runLifeBeatCommand, type LifeAction } from '@/stores/commands/lifeBeat';

/** Net worth at or below this renders the Money summary figure as at-risk (destructive). */
const AT_RISK_THRESHOLD = 0;

/** The proactive Life-tab actions (D-02) and the per-system view route each card opens. */
const ACTIONS: LifeAction[] = ['party', 'train', 'invest', 'buy', 'date'];

/**
 * 03-06 (UI-SPEC Surface 1, D-26) — the Life tab. Sibling to the Hub. Renders:
 *  - the minor-event badge queue (a Card of ListRows + an accent badge count),
 *  - four system summary Cards (Relationships / Money / Image / Health), each a
 *    glyph + heading title + a Bar/display figure + a status Pill, tappable to
 *    the per-system view,
 *  - the proactive actions as ≥44px ListRows (party/train/invest/buy/date),
 *  - the single accent CTA "Live a month" dispatching runLifeBeatCommand (D-01).
 *
 * The UI dispatches INTO the command layer (lifeBeat owns all RNG) and never
 * samples RNG itself (threat T-03-18). Composes ONLY the four existing primitives
 * (Card / ListRow / Pill / Bar) + Button / Screen / Text. All strings via t().
 */
export function LifeTab() {
  const { t } = useTranslation(['ui']);
  const nav = useNavigation();
  const life = useCareerStore((s) => s.life);
  const badgeQueue = useCareerStore((s) => s.lifeBadgeQueue);

  if (!life) {
    return (
      <Screen>
        <Text variant="heading">{t('ui:life.title')}</Text>
      </Screen>
    );
  }

  const partner = life.relationships.partner;
  const atRisk = life.money.netWorth <= AT_RISK_THRESHOLD;
  const injury = life.health.injury;

  const onLiveAMonth = () => {
    runLifeBeatCommand();
  };
  const onAction = (action: LifeAction) => {
    runLifeBeatCommand(action);
  };

  return (
    <Screen>
      <Text variant="heading">{t('ui:life.title')}</Text>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Minor-event badge queue (D-06) */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Text variant="label" color="textMuted">
              {t('ui:life.queue.title')}
            </Text>
            {badgeQueue.length > 0 ? (
              <Pill label={t('ui:life.queue.badge', { count: badgeQueue.length })} />
            ) : null}
          </View>
          {badgeQueue.length === 0 ? (
            <Text variant="body" color="textMuted">
              {t('ui:life.queue.empty')}
            </Text>
          ) : null}
        </Card>

        {/* Relationships summary */}
        <Card
          style={styles.card}
        >
          <View style={styles.headerRow}>
            <Text variant="heading">{t('ui:life.systems.relationships')}</Text>
            <Pill
              label={
                partner ? partner.rawName : t('ui:life.relationships.single')
              }
            />
          </View>
          {partner ? (
            <Bar
              value={partner.affection}
              max={100}
              label={t('ui:life.relationships.affection')}
            />
          ) : null}
          <ListRow
            onPress={() => nav.navigate('Relationships' as never)}
            accessibilityLabel={t('ui:life.systems.relationships')}
          >
            <Text variant="body">{t('ui:life.relationships.title')}</Text>
          </ListRow>
        </Card>

        {/* Money summary */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Text variant="heading">{t('ui:life.systems.money')}</Text>
            {atRisk ? <Pill label={t('ui:life.money.atRisk')} /> : null}
          </View>
          <Text variant="display" tabular color={atRisk ? 'destructive' : 'textPrimary'}>
            {formatEuro(life.money.netWorth)}
          </Text>
          <ListRow
            onPress={() => nav.navigate('MoneyView' as never)}
            accessibilityLabel={t('ui:life.systems.money')}
          >
            <Text variant="body">{t('ui:life.money.title')}</Text>
          </ListRow>
        </Card>

        {/* Image summary */}
        <Card style={styles.card}>
          <Text variant="heading">{t('ui:life.systems.image')}</Text>
          <Bar value={life.image.reputation} max={100} label={t('ui:life.image.reputation')} />
          <ListRow
            onPress={() => nav.navigate('ImageView' as never)}
            accessibilityLabel={t('ui:life.systems.image')}
          >
            <Text variant="body">{t('ui:life.image.title')}</Text>
          </ListRow>
        </Card>

        {/* Health summary */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Text variant="heading">{t('ui:life.systems.health')}</Text>
            <Pill
              label={
                injury
                  ? t(`ui:life.health.severity.${injury.severity}`)
                  : t('ui:life.health.fullyFit')
              }
            />
          </View>
          <Bar value={life.health.mental} max={100} label={t('ui:life.health.mental')} />
          <ListRow
            onPress={() => nav.navigate('HealthView' as never)}
            accessibilityLabel={t('ui:life.systems.health')}
          >
            <Text variant="body">{t('ui:life.health.title')}</Text>
          </ListRow>
        </Card>

        {/* Proactive actions (D-02) */}
        <Card style={styles.card}>
          <Text variant="label" color="textMuted">
            {t('ui:life.actions.title')}
          </Text>
          {ACTIONS.map((action) => (
            <ListRow
              key={action}
              onPress={() => onAction(action)}
              accessibilityLabel={t(`ui:life.actions.${action}`)}
            >
              <Text variant="body">{t(`ui:life.actions.${action}`)}</Text>
            </ListRow>
          ))}
        </Card>
      </ScrollView>

      <View style={styles.footer}>
        <Button label={t('ui:life.liveAMonth')} variant="accent" onPress={onLiveAMonth} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.lg },
  card: { marginTop: spacing.md },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  footer: { paddingVertical: spacing.md },
});
