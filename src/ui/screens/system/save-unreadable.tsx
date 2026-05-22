import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Glyph } from '@/ui/primitives/Glyph';
import { colors, spacing } from '@/ui/theme/tokens';
import { useCareerStore } from '@/stores/careerStore';
import { useUiStore } from '@/stores/uiStore';
import { hydrateFromSave, defaultSaveStore } from '@/persistence/hydrate';

interface SaveUnreadableScreenProps {
  /**
   * Called when a retry succeeds or "Start new career" completes, so the boot
   * host (App.tsx) can flip hydration back to 'ok' and route to the funnel.
   * Optional — when rendered as a stack screen there is no host callback.
   */
  onRecovered?: () => void;
}

/**
 * D-16 friendly load-failure surface (UI-SPEC Surface #13, L210/L233-236).
 * Never blames the user, never says "corrupted". Try again retries the same
 * load path (some IO failures are transient) and disables after 3 attempts;
 * Start new career routes through a destructive confirmation before wiping the
 * active save pointer and both backups.
 */
export function SaveUnreadableScreen({ onRecovered }: SaveUnreadableScreenProps = {}) {
  const { t } = useTranslation(['common', 'ui']);
  const retryCount = useUiStore((s) => s.retryCount);
  const incrementRetry = useUiStore((s) => s.incrementRetry);
  const resetRetry = useUiStore((s) => s.resetRetry);
  const clearAll = useCareerStore((s) => s.clearAll);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const retryDisabled = retryCount >= 3; // UI-SPEC L235

  const onRetry = () => {
    if (retryDisabled) return;
    hydrateFromSave()
      .then(() => {
        resetRetry();
        onRecovered?.();
      })
      .catch(() => {
        incrementRetry();
      });
  };

  const onConfirmStartNew = async () => {
    await defaultSaveStore.clear();
    clearAll();
    resetRetry();
    setConfirmOpen(false);
    onRecovered?.();
  };

  return (
    <Screen>
      <View style={styles.iconWrap}>
        <Glyph icon={{ family: 'Ionicons', name: 'warning-outline' }} size={32} color={colors.textMuted} />
      </View>
      <Text variant="heading">{t('ui:error.saveUnreadable.heading')}</Text>
      <Text variant="body" color="textMuted" style={styles.body}>
        {t('ui:error.saveUnreadable.body')}
      </Text>
      <View style={styles.actions}>
        <Button
          label={t('common:cta.startNewCareer')}
          variant="destructive-outline"
          onPress={() => setConfirmOpen(true)}
        />
        <View style={styles.gap} />
        <Button
          label={t('common:cta.tryAgain')}
          variant="neutral"
          onPress={onRetry}
          disabled={retryDisabled}
        />
      </View>

      <Modal visible={confirmOpen} transparent animationType="fade" onRequestClose={() => setConfirmOpen(false)}>
        <View style={styles.scrim}>
          <View style={styles.dialog}>
            <Text variant="heading">{t('ui:confirm.startNewCareer.heading')}</Text>
            <Text variant="body" color="textMuted" style={styles.body}>
              {t('ui:confirm.startNewCareer.body')}
            </Text>
            <View style={styles.actions}>
              <Button
                label={t('common:cta.startNewCareer')}
                variant="destructive-outline"
                onPress={onConfirmStartNew}
              />
              <View style={styles.gap} />
              <Button
                label={t('common:cta.cancel')}
                variant="neutral"
                onPress={() => setConfirmOpen(false)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  body: {
    marginTop: spacing.sm,
  },
  actions: {
    marginTop: spacing['2xl'],
  },
  gap: {
    height: spacing.sm,
  },
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(15,20,25,0.7)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  dialog: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
  },
});
