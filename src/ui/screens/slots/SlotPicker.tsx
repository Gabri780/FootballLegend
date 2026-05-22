import { useCallback, useMemo, useReducer, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { ListRow } from '@/ui/primitives/ListRow';
import { Card } from '@/ui/primitives/Card';
import { spacing } from '@/ui/theme/tokens';
import { SlotCard } from './SlotCard';
import { readSlotIndex, writeSlotIndex, type SlotCardT } from '@/persistence/slotIndex';
import { hydrateSlot } from '@/persistence/hydrate';
import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';
import { useCareerStore, deleteCareerHistory, setActiveSlot } from '@/stores/careerStore';
import { displayName } from '@/content/contentProvider';

/** The maximum number of concurrent careers (D-11/D-12). */
const MAX_SLOTS = 3;

interface SlotPickerProps {
  /** "New career" → enter the character-creation funnel (App.tsx swaps the root). */
  onNewCareer: () => void;
  /**
   * After a slot is hydrated + the careerStore rehydrated, route into the tab shell.
   * App.tsx subscribes to `player`, so committing it flips the root; this callback
   * lets the picker also notify a non-player-driven boot host if needed.
   */
  onSlotPicked?: (slotId: number) => void;
}

interface DeleteTarget {
  slotId: number;
  card: SlotCardT;
}

/**
 * 04-05 (D-11/D-12, PERS-01) — the boot-entry save-slot picker. Replaces the
 * direct hydrate-on-boot: the app now lands HERE, lists up to three rich
 * `SlotCard`s read from the lightweight `slotIndex` (NOT a full hydrate per slot),
 * plus a "New career" cell (hidden once three slots are occupied). Picking an
 * occupied slot runs `hydrateSlot(n)` through the verbatim D-16 hydrate path then
 * `rehydrateFromPayload` — which sets `player`, flipping App.tsx into the tab
 * shell. Picking "New career" enters the funnel.
 *
 * Slot delete (CD-03) is a DEDICATED destructive-confirmation step (never an inline
 * swipe — too easy to fire on a precious save): the trailing menu glyph on a card
 * opens a confirm modal naming the exact career; confirming purges the slot's save
 * + backup (`MmkvSaveStore(n).clear()`), its full history (`deleteCareer(seed)`),
 * and removes its slot-index entry — slot-scoped, so no other slot is touched
 * (T-04-05-02). All strings via `t()`; every control carries an a11y label (CD-04).
 */
export function SlotPicker({ onNewCareer, onSlotPicked }: SlotPickerProps) {
  const { t } = useTranslation(['ui', 'common']);
  // A delete bumps `refreshTick` to re-read the index (a cheap synchronous get).
  const [refreshTick, refresh] = useReducer((n: number) => n + 1, 0);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const entries = useMemo(() => {
    const index = readSlotIndex();
    return Object.entries(index.slots)
      .map(([id, card]) => ({ slotId: Number(id), card }))
      .sort((a, b) => a.slotId - b.slotId);
    // refreshTick is the explicit re-read trigger after a delete.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTick]);

  const occupied = entries.length;
  const canCreate = occupied < MAX_SLOTS;

  const onPickSlot = useCallback(
    async (slotId: number) => {
      // Route the live save writer + slot-index refresh to the picked slot before
      // hydrating, so subsequent persists keep THIS slot's card current.
      setActiveSlot(slotId);
      const result = await hydrateSlot(slotId);
      if (result.fresh === false) {
        useCareerStore.getState().rehydrateFromPayload(result.payload);
      }
      onSlotPicked?.(slotId);
    },
    [onSlotPicked],
  );

  const onConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    const { slotId, card } = deleteTarget;
    // Purge the slot's save + backup (slot-scoped clear — T-04-05-02), the career's
    // full SQLite history (career_id = the slot's seed), then drop the index entry.
    await new MmkvSaveStore(slotId).clear();
    await deleteCareerHistory(card.seed);
    const next = readSlotIndex();
    delete next.slots[slotId];
    if (next.lastActive === slotId) next.lastActive = null;
    writeSlotIndex(next);
    setDeleteTarget(null);
    refresh();
  }, [deleteTarget]);

  return (
    <Screen>
      <Text variant="heading">{t('ui:slots.title')}</Text>

      {occupied === 0 ? (
        <View style={styles.empty}>
          <Text variant="heading">{t('ui:slots.empty.heading')}</Text>
          <Text variant="body" color="textMuted" style={styles.emptyBody}>
            {t('ui:slots.empty.body')}
          </Text>
          <View style={styles.emptyCta}>
            <Button label={t('ui:slots.newCareer')} variant="accent" onPress={onNewCareer} />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {entries.map(({ slotId, card }) => (
            <SlotCard
              key={slotId}
              card={card}
              onPress={() => void onPickSlot(slotId)}
              onDelete={() => setDeleteTarget({ slotId, card })}
              accessibilityLabel={t('ui:slots.cardA11y', {
                name: card.rawName,
                club: displayName(card.clubId),
                age: card.age,
                season: card.season,
                ovr: card.ovr,
              })}
              deleteAccessibilityLabel={t('ui:slots.deleteA11y', { name: card.rawName })}
            />
          ))}

          {canCreate ? (
            <ListRow
              icon={{ family: 'Ionicons', name: 'add' }}
              accessibilityLabel={t('ui:slots.newCareer')}
              onPress={onNewCareer}
            >
              <Text variant="body">{t('ui:slots.newCareer')}</Text>
            </ListRow>
          ) : null}
        </ScrollView>
      )}

      <Modal visible={deleteTarget != null} transparent animationType="fade">
        <View style={styles.backdrop}>
          <Card elevated style={styles.modal}>
            <Text variant="heading">{t('ui:slots.delete.heading')}</Text>
            {deleteTarget ? (
              <Text variant="body" color="textMuted" style={styles.modalBody}>
                {t('ui:slots.delete.body', {
                  playerName: deleteTarget.card.rawName,
                  club: displayName(deleteTarget.card.clubId),
                  age: deleteTarget.card.age,
                  season: deleteTarget.card.season,
                })}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <View style={styles.actionBtn}>
                <Button
                  label={t('ui:slots.delete.confirm')}
                  variant="destructive-outline"
                  onPress={() => void onConfirmDelete()}
                />
              </View>
              <View style={styles.actionBtn}>
                <Button
                  label={t('ui:slots.delete.keep')}
                  variant="outline"
                  onPress={() => setDeleteTarget(null)}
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
  scroll: {
    paddingBottom: spacing.lg,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyBody: {
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  emptyCta: {
    marginTop: spacing.lg,
    alignSelf: 'stretch',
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
