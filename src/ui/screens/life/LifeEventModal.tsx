import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { resolveLifeEvent } from '@/stores/commands/lifeBeat';
import { CascadeCard, type CascadeStep } from './CascadeCard';

/**
 * A choice whose label key marks an irreversible/harmful path (divorce, end
 * affair, high-risk invest, sell at a loss, decline surgery). These render with
 * the destructive Button variant + the UI-SPEC destructive-confirmation copy
 * (D-27). The corpus (03-07) names such choices with a `.destructive` segment.
 */
function isDestructiveChoice(labelKey: string): boolean {
  return labelKey.includes('destructive');
}

/**
 * 03-06 (UI-SPEC Surface 3, D-06) — the life-event interrupt modal, in the EXACT
 * call-up modal family: `heading` title, the variant-selected `body` (resolved
 * via t(bodyKey), D-06b), then a 2–4 wide `Button` choice row (the default
 * choice is the single accent button; destructive choices use the destructive
 * variant per the UI-SPEC Color list). A choice tap dispatches
 * resolveLifeEvent(choiceIndex); if the pending event carried a cascade preview,
 * the signature CascadeCard (D-03) renders before returning to the Hub.
 *
 * The UI dispatches INTO the command (which owns all RNG, threat T-03-18); it
 * never samples RNG. Composes Screen / Text / Button + the CascadeCard.
 */
export function LifeEventModal() {
  const { t } = useTranslation(['ui']);
  const nav = useNavigation();
  const pending = useCareerStore((s) => s.pendingLifeEvent);
  const [cascade, setCascade] = useState<CascadeStep[] | null>(null);

  const onContinue = () => {
    setCascade(null);
    nav.navigate('Hub' as never);
  };

  // Render the cascade aftermath (D-03) once a choice has resolved.
  if (cascade) {
    return (
      <Screen>
        <CascadeCard steps={cascade} onContinue={onContinue} />
      </Screen>
    );
  }

  if (!pending) {
    // Defensive: no event pending (resumed past it) — route onward to the Hub.
    nav.navigate('Hub' as never);
    return null;
  }

  const onChoice = (choiceIndex: number) => {
    // Capture any pre-computed cascade BEFORE resolving (resolve clears pending).
    const preview = pending.cascadePreview ?? null;
    resolveLifeEvent(choiceIndex);
    if (preview && preview.length > 0) {
      setCascade(
        preview.map((step) => ({
          systemId: step.systemId as CascadeStep['systemId'],
          delta: step.delta,
          narrateKey: step.narrateKey,
        })),
      );
      return;
    }
    nav.navigate('Hub' as never);
  };

  return (
    <Screen>
      <Text variant="heading">{t('ui:life.event.title')}</Text>
      <Text variant="body" color="textMuted" style={styles.body}>
        {t(`ui:${pending.bodyKey}`)}
      </Text>

      <View style={styles.actions}>
        {pending.choices.map((choice, i) => (
          <View key={choice.choiceIndex} style={styles.actionBtn}>
            <Button
              label={t(`ui:${choice.labelKey}`)}
              variant={
                isDestructiveChoice(choice.labelKey)
                  ? 'destructive-outline'
                  : i === 0
                    ? 'accent'
                    : 'outline'
              }
              onPress={() => onChoice(choice.choiceIndex)}
            />
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { marginTop: spacing.xs },
  actions: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  actionBtn: { width: '100%' },
});
