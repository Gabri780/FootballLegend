import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { spacing, colors } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { displayName } from '@/content/contentProvider';
import { formatEuro } from '@/domain/economy/scales';
import {
  acceptOffer,
  rejectOffer,
  counterOffer,
  requestTransfer,
} from '@/stores/commands/transferWindow';
import { routeAfterWindow } from '@/stores/commands/advanceMatchday';
import type { TransferOfferV2T } from '@/persistence/schema';

/**
 * Transfer inbox (CAR-06 / D-01). The summer window's offer batch, reviewed
 * together: each offer card shows the club, league, kind (transfer/loan), fee,
 * wage, length, release clause, and an unblocked-clause tag (D-08). Per offer the
 * player can Accept / Reject / Counter ONCE (D-05). "Request a transfer" (D-03)
 * sets the next-window flag. All randomness lives in the command layer — this
 * screen never touches the Rng. All strings via t().
 */
export function TransferInboxScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const inbox = useCareerStore((s) => s.transferInbox);
  const requested = useCareerStore((s) => s.requestedTransfer);
  const [counterFor, setCounterFor] = useState<string | null>(null);
  const [counterWage, setCounterWage] = useState('');
  const [counterMsg, setCounterMsg] = useState<string | null>(null);

  const onAccept = (offer: TransferOfferV2T) => {
    acceptOffer(offer);
    routeAfterWindow();
  };

  const onReject = (offer: TransferOfferV2T) => {
    rejectOffer(offer.id);
  };

  const onSubmitCounter = (offer: TransferOfferV2T) => {
    const wage = Math.max(0, Math.round(Number(counterWage) || 0));
    const accepted = counterOffer(offer, { wage, length: offer.length });
    if (accepted) {
      setCounterMsg(t('ui:career.transfer.counterAccepted'));
      routeAfterWindow();
    } else {
      setCounterMsg(t('ui:career.transfer.counterRejected'));
      setCounterFor(null);
    }
  };

  return (
    <Screen>
      <Text variant="heading">{t('ui:career.transfer.title')}</Text>

      {inbox.length === 0 ? (
        <View style={styles.emptyBlock}>
          <Text variant="body" color="textMuted">
            {t('ui:career.transfer.empty')}
          </Text>
        </View>
      ) : (
        <Text variant="body" color="textMuted">
          {t('ui:career.transfer.body')}
        </Text>
      )}

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {inbox.map((offer) => (
          <Card key={offer.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text variant="body">{displayName(offer.clubId)}</Text>
              <Pill
                label={
                  offer.kind === 'loan'
                    ? t('ui:career.transfer.loanTag')
                    : t('ui:career.transfer.transferTag')
                }
                color={offer.kind === 'loan' ? colors.textMuted : colors.accent}
              />
            </View>
            <Text variant="label" color="textMuted">
              {displayName(`league.${offer.leagueId}`)}
            </Text>
            <View style={styles.termsRow}>
              <Text variant="label" color="textMuted">
                {t('ui:career.transfer.fee', { fee: formatEuro(offer.fee) })}
              </Text>
              <Text variant="label" color="textMuted">
                {t('ui:career.transfer.wage', { wage: formatEuro(offer.wage) })}
              </Text>
              <Text variant="label" color="textMuted">
                {t('ui:career.transfer.length', { years: offer.length })}
              </Text>
            </View>
            <Text variant="label" color="textMuted">
              {offer.releaseClause !== null
                ? t('ui:career.transfer.releaseClause', { clause: formatEuro(offer.releaseClause) })
                : t('ui:career.transfer.noClause')}
            </Text>
            {offer.clauseTriggered ? (
              <Pill label={t('ui:career.transfer.clauseTag')} color={colors.accent} />
            ) : null}

            {counterFor === offer.id ? (
              <View style={styles.counterBlock}>
                <Text variant="label" color="textMuted">
                  {t('ui:career.transfer.counterBody')}
                </Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={counterWage}
                  onChangeText={setCounterWage}
                  accessibilityLabel={t('ui:career.transfer.counterWageLabel')}
                  placeholder={t('ui:career.transfer.counterWageLabel')}
                  placeholderTextColor={colors.textMuted}
                />
                <Button
                  label={t('ui:career.transfer.submitCounter')}
                  variant="accent"
                  onPress={() => onSubmitCounter(offer)}
                />
              </View>
            ) : (
              <View style={styles.actions}>
                <Button
                  label={t('ui:career.transfer.accept')}
                  variant="accent"
                  onPress={() => onAccept(offer)}
                />
                <Button
                  label={t('ui:career.transfer.counter')}
                  variant="outline"
                  onPress={() => {
                    setCounterWage(String(offer.wage));
                    setCounterFor(offer.id);
                    setCounterMsg(null);
                  }}
                />
                <Button
                  label={t('ui:career.transfer.reject')}
                  variant="destructive-outline"
                  onPress={() => onReject(offer)}
                />
              </View>
            )}
          </Card>
        ))}
      </ScrollView>

      {counterMsg ? (
        <Text variant="label" color="textMuted" style={styles.msg}>
          {counterMsg}
        </Text>
      ) : null}

      <View style={styles.footer}>
        <Button
          label={
            requested
              ? t('ui:career.transfer.requested')
              : t('ui:career.transfer.requestTransfer')
          }
          variant="neutral"
          disabled={requested}
          onPress={requestTransfer}
        />
        <Button
          label={t('ui:career.transfer.done')}
          variant="outline"
          onPress={routeAfterWindow}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyBlock: { marginTop: spacing.lg },
  list: { flex: 1, marginTop: spacing.md },
  listContent: { paddingBottom: spacing.lg },
  card: { marginTop: spacing.md },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  termsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  counterBlock: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.surfaceElevated,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.textPrimary,
  },
  msg: { textAlign: 'center', marginVertical: spacing.sm },
  footer: {
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
});
