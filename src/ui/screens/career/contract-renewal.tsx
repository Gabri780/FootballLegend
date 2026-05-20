import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Card } from '@/ui/primitives/Card';
import { spacing, colors } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { dispatch } from '@/stores/commands';

const RENEW_LENGTH = 2;
const RENEW_WAGE_MULTIPLIER = 1.5;

/**
 * Contract renewal (UI-SPEC Surface #12) — a Modal that fires after the EOS
 * summary when `player.contract.yearsRemaining === 0` (D-09: the single Phase-1
 * fork). Shows the offered terms (2-year deal at 1.5x the current weekly wage,
 * zero signing bonus in Phase 1) and the Renew (accent) / Wait (outline) choice.
 *
 * Always visible=true: this screen is only ever mounted as the modal-group route
 * the EOS Continue navigates to. The choice routes back to the Hub via
 * renewContract.
 */
export function ContractRenewalScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const player = useCareerStore((s) => s.player);

  const currentWage = player?.contract.weeklyWage ?? 0;
  // yearsRemaining is 0 here (the gate that opened this modal); the offered deal
  // resets it to RENEW_LENGTH on accept.
  const offeredWage = Math.round(currentWage * RENEW_WAGE_MULTIPLIER);

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.backdrop}>
        <Card elevated style={styles.modal}>
          <Text variant="heading">{t('ui:career.contract.title')}</Text>
          <Text variant="body" color="textMuted" style={styles.body}>
            {t('ui:career.contract.body')}
          </Text>

          <Card style={styles.terms}>
            <TermRow
              label={t('ui:career.contract.termLength')}
              value={t('ui:career.contract.termLengthValue', { years: RENEW_LENGTH })}
            />
            <TermRow
              label={t('ui:career.contract.termSalary')}
              value={t('ui:career.contract.termSalaryValue', { wage: offeredWage })}
            />
            <TermRow
              label={t('ui:career.contract.termBonus')}
              value={t('ui:career.contract.termBonusValue', { bonus: 0 })}
            />
          </Card>

          <View style={styles.actions}>
            <View style={styles.actionBtn}>
              <Button
                label={t('common:cta.renew')}
                variant="accent"
                onPress={() => dispatch('renewContract', { accept: true })}
              />
            </View>
            <View style={styles.actionBtn}>
              <Button
                label={t('common:cta.wait')}
                variant="outline"
                onPress={() => dispatch('renewContract', { accept: false })}
              />
            </View>
          </View>
        </Card>
      </View>
    </Modal>
  );
}

function TermRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.termRow}>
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
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,20,25,0.85)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  modal: {
    borderRadius: 16,
  },
  body: {
    marginTop: spacing.xs,
  },
  terms: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
  },
  termRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  actionBtn: {
    flex: 1,
  },
});
