import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { Modal, StyleSheet, View } from 'react-native';
import appConfig from '../../../../app.json';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { IconButton } from '@/ui/primitives/IconButton';
import { ListRow } from '@/ui/primitives/ListRow';
import { Card } from '@/ui/primitives/Card';
import { spacing } from '@/ui/theme/tokens';
import { useCareerStore, deleteCareerHistory, getActiveSlot } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';
import { readSlotIndex, writeSlotIndex } from '@/persistence/slotIndex';
import { displayName } from '@/content/contentProvider';

/**
 * Minimal settings (UI-SPEC Surface #14). A ListRow list: Locale (display-only),
 * App version (from expo-constants), and a destructive "Delete this career" row
 * (CD-03 slot manager) that opens a confirm modal naming the exact career, then
 * purges the ACTIVE slot's save + backup (`MmkvSaveStore(n).clear()`), its full
 * SQLite history (`deleteCareerHistory(seed)`), and removes its slot-index entry
 * — slot-scoped, leaving other careers intact (T-04-05-02). On confirm the career
 * + world stores clear, which drops `player` and returns the app to the boot slot
 * picker (App.tsx renders the picker when no committed player exists).
 */
export function SettingsScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const nav = useNavigation();
  const [confirming, setConfirming] = useState(false);

  const version = (appConfig as { expo?: { version?: string } }).expo?.version ?? '0.0.0';

  const player = useCareerStore((s) => s.player);
  const rngSeed = useCareerStore((s) => s.rngSeed);
  const currentDate = useCareerStore((s) => s.currentDate);

  const onDeleteCareer = async () => {
    const slotId = getActiveSlot();
    // Purge the active slot's save + backup + SQLite history + index entry (CD-03).
    await new MmkvSaveStore(slotId).clear();
    if (rngSeed) await deleteCareerHistory(rngSeed);
    const index = readSlotIndex();
    delete index.slots[slotId];
    if (index.lastActive === slotId) index.lastActive = null;
    writeSlotIndex(index);
    // Drop the live career → App.tsx returns to the boot slot picker.
    useCareerStore.getState().clearAll();
    useWorldStore.getState().clear();
    setConfirming(false);
  };

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          icon={{ family: 'Ionicons', name: 'arrow-back' }}
          onPress={() => nav.goBack()}
          accessibilityLabel={t('common:a11y.back')}
        />
      </View>
      <Text variant="heading">{t('ui:settings.title')}</Text>

      <View style={styles.list}>
        <ListRow accessibilityLabel={t('ui:settings.locale')} onPress={() => undefined}>
          <Text variant="body">{t('ui:settings.locale')}</Text>
          <Text variant="label" color="textMuted">
            {t('ui:settings.localeValue')}
          </Text>
        </ListRow>
        <ListRow accessibilityLabel={t('ui:settings.version')} onPress={() => undefined}>
          <Text variant="body">{t('ui:settings.version')}</Text>
          <Text variant="label" color="textMuted" tabular>
            {t('common:app.versionLabel', { version })}
          </Text>
        </ListRow>
        <ListRow
          accessibilityLabel={t('ui:settings.deleteCareer')}
          onPress={() => setConfirming(true)}
        >
          <Text variant="body" color="destructive">
            {t('ui:settings.deleteCareer')}
          </Text>
        </ListRow>
      </View>

      <Modal visible={confirming} transparent animationType="fade">
        <View style={styles.backdrop}>
          <Card elevated style={styles.modal}>
            <Text variant="heading">{t('ui:slots.delete.heading')}</Text>
            <Text variant="body" color="textMuted" style={styles.modalBody}>
              {t('ui:slots.delete.body', {
                playerName: player?.rawName ?? '',
                club: displayName(player?.contract.clubId ?? ''),
                age: 17 + Math.max(0, currentDate.season - 1),
                season: currentDate.season,
              })}
            </Text>
            <View style={styles.actions}>
              <View style={styles.actionBtn}>
                <Button
                  label={t('ui:slots.delete.confirm')}
                  variant="destructive-outline"
                  onPress={() => void onDeleteCareer()}
                />
              </View>
              <View style={styles.actionBtn}>
                <Button
                  label={t('ui:slots.delete.keep')}
                  variant="outline"
                  onPress={() => setConfirming(false)}
                />
              </View>
            </View>
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  list: {
    marginTop: spacing.lg,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,20,25,0.85)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  modal: {
    borderRadius: 16,
  },
  modalBody: {
    marginTop: spacing.xs,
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
