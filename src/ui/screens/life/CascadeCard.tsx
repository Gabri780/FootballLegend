import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/ui/primitives/Text';
import { Card } from '@/ui/primitives/Card';
import { Pill } from '@/ui/primitives/Pill';
import { Button } from '@/ui/primitives/Button';
import { spacing } from '@/ui/theme/tokens';
import { formatEuro } from '@/domain/economy/scales';

/** One narrated cascade step — a system tag, a cause string key, and a signed delta. */
export interface CascadeStep {
  /** The life system this step touched (drives the leading Pill). */
  systemId: 'relationships' | 'money' | 'image' | 'health';
  /** The signed magnitude — money steps render as €, others as a raw ±N. */
  delta: number;
  /** i18n key for the cause line ("Affair discovered", "Sponsor terminated"). */
  narrateKey?: string;
  /** True when `delta` is a € amount (money cascade step) rather than a stat point. */
  money?: boolean;
}

interface CascadeCardProps {
  /** i18n key for the trigger title (what kicked off the cascade). */
  titleKey?: string;
  steps: CascadeStep[];
  onContinue: () => void;
}

/**
 * 03-06 (UI-SPEC Surface 4, D-03 — the SIGNATURE element). A Card titled by the
 * trigger, then an ordered stack of step rows read TOP-TO-BOTTOM. Each row is a
 * system `Pill` + the `body` cause string + a COLORED ±delta — accent green for
 * gains, destructive red for losses (tabular). One step per row, `sm` gap. A
 * single accent "Continue" closes it. This is the centerpiece that makes
 * cross-system consequences legible (SC1). Composes Card / Pill / Text / Button.
 */
export function CascadeCard({ titleKey, steps, onContinue }: CascadeCardProps) {
  const { t } = useTranslation(['ui']);

  return (
    <Card elevated style={styles.card}>
      <Text variant="heading">{titleKey ? t(`ui:${titleKey}`) : t('ui:life.cascade.title')}</Text>

      <View style={styles.steps}>
        {steps.map((step, i) => {
          const positive = step.delta >= 0;
          const sign = positive ? '+' : '-';
          const magnitude = Math.abs(step.delta);
          const deltaText = step.money
            ? `${sign}${formatEuro(magnitude)}`
            : `${sign}${magnitude}`;
          return (
            <View key={`${step.systemId}-${i}`} style={styles.stepRow}>
              <Pill label={t(`ui:life.systems.${step.systemId}`)} />
              {step.narrateKey ? (
                <Text variant="body" style={styles.cause}>
                  {t(`ui:${step.narrateKey}`)}
                </Text>
              ) : (
                <View style={styles.cause} />
              )}
              <Text variant="label" tabular color={positive ? 'accent' : 'destructive'}>
                {deltaText}
              </Text>
            </View>
          );
        })}
      </View>

      <Button label={t('ui:life.cascade.continue')} variant="accent" onPress={onContinue} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.md },
  steps: {
    gap: spacing.sm,
    marginVertical: spacing.md,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cause: {
    flex: 1,
  },
});
