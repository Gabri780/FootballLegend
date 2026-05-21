import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { spacing, colors } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { displayName } from '@/content/contentProvider';
import { acceptCallup, declineCallup } from '@/stores/commands/intlWindow';
import { routeAfterIntl } from '@/stores/commands/advanceMatchday';

/**
 * Call-up decision event (CAR-09 / D-20). The international window raised a
 * call-up to the player's national team (derived from their origin, D-21). The
 * player accepts (→ qualifiers + the summer tournament, routed to the summary)
 * or declines (→ routes onward to ContractRenewal/Hub). All randomness lives in
 * the command layer — this screen never touches the Rng. All strings via t().
 */
export function CallUpScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const pending = useCareerStore((s) => s.pendingCallup);

  if (!pending) {
    // Defensive: no decision pending (e.g. resumed past it) — route onward.
    routeAfterIntl();
    return null;
  }

  const onAccept = () => {
    acceptCallup();
  };
  const onDecline = () => {
    declineCallup();
    routeAfterIntl();
  };

  const hasTournament = pending.tournaments.length > 0;

  return (
    <Screen>
      <Text variant="heading">{t('ui:career.callup.title')}</Text>
      <Text variant="body" color="textMuted" style={styles.body}>
        {t('ui:career.callup.body', { nation: displayName(pending.nationId) })}
      </Text>

      <Card style={styles.card}>
        <View style={styles.row}>
          <Text variant="body">{t('ui:career.callup.nation')}</Text>
          <Text variant="label" tabular>
            {displayName(pending.nationId)}
          </Text>
        </View>
        <View style={styles.row}>
          <Text variant="body" color="textMuted">
            {t('ui:career.callup.managersCall')}
          </Text>
          <Text variant="label" color="textMuted">
            {t(`ui:${pending.reasonKey}`)}
          </Text>
        </View>
        {hasTournament ? (
          <View style={styles.tournamentRow}>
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

      <View style={styles.actions}>
        <View style={styles.actionBtn}>
          <Button label={t('ui:career.callup.accept')} variant="accent" onPress={onAccept} />
        </View>
        <View style={styles.actionBtn}>
          <Button label={t('ui:career.callup.decline')} variant="outline" onPress={onDecline} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { marginTop: spacing.xs },
  card: { marginTop: spacing.lg },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  tournamentRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  actionBtn: { flex: 1 },
});
