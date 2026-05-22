import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Modal, StyleSheet, View } from 'react-native';
import { CommonActions } from '@react-navigation/native';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { Card } from '@/ui/primitives/Card';
import { spacing } from '@/ui/theme/tokens';
import { navigationRef } from '@/platform/navigationRef';
import { isInterruptActiveSnapshot } from '@/ui/shell/interruptState';

/** The Carrera tab is the shell's "home" — back at any other tab root focuses it. */
const HOME_TAB = 'Carrera';

/**
 * The current top-level tab name + whether the focused tab's own stack can pop.
 * Read from the navigation container's state (the tab navigator is the root in the
 * shell). Returns null when navigation is not ready yet.
 */
function readNavState(): { tab: string; canPopTab: boolean } | null {
  if (!navigationRef.isReady()) return null;
  const root = navigationRef.getRootState();
  // The shell root is the Tab.Navigator; its focused route is the active tab.
  const tabRoute = root.routes[root.index];
  const tab = tabRoute?.name ?? HOME_TAB;
  // The focused tab's nested stack: index>0 means there are screens to pop.
  const nested = tabRoute?.state as { index?: number } | undefined;
  const canPopTab = (nested?.index ?? 0) > 0;
  return { tab, canPopTab };
}

/**
 * Android hardware-back rules (CD-01). Mounted once as a sibling of the tab
 * navigator at the shell root. The handler returns:
 *   - `true` UNCONDITIONALLY whenever a blocking interrupt is active (D-08 load-
 *     bearing rule — no big decision can be silently back-dismissed).
 *   - else pops the focused tab's stack when it can (within-tab goBack unwinds).
 *   - else (at a tab root that is NOT Carrera) focuses the Carrera tab.
 *   - else (at the Carrera root) shows a confirm-exit modal ("Leave the game? Your
 *     career is saved." → Stay / Leave); `true` so the OS does not exit yet.
 * The `BackHandler.handleBack` export is the pure decision function so the test can
 * assert the rules without an Android device.
 */
export function handleBack(showExitConfirm: () => void): boolean {
  // Rule 1 (load-bearing): a blocking interrupt consumes back — no-op.
  if (isInterruptActiveSnapshot()) return true;

  const nav = readNavState();
  if (!nav) return false;

  // Rule 2: within-tab goBack unwinds the focused tab's stack.
  if (nav.canPopTab) {
    navigationRef.dispatch(CommonActions.goBack());
    return true;
  }

  // Rule 3: at a non-Carrera tab root, focus the Carrera tab.
  if (nav.tab !== HOME_TAB) {
    navigationRef.dispatch(CommonActions.navigate({ name: HOME_TAB }));
    return true;
  }

  // Rule 4: at the Carrera root, confirm exit (do not let the OS exit yet).
  showExitConfirm();
  return true;
}

/**
 * Wires the hardware-back handler for its subtree and renders the confirm-exit
 * modal. Mirrors the App.tsx AppState subscribe/cleanup shape.
 */
export function BackHandlerProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation(['ui']);
  const [confirmingExit, setConfirmingExit] = useState(false);

  useEffect(() => {
    const onBack = () => handleBack(() => setConfirmingExit(true));
    const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => sub.remove();
  }, []);

  const onLeave = () => {
    setConfirmingExit(false);
    BackHandler.exitApp();
  };

  return (
    <View style={styles.root}>
      {children}
      <Modal visible={confirmingExit} transparent animationType="fade">
        <View style={styles.backdrop}>
          <Card elevated style={styles.modal}>
            <Text variant="heading">{t('ui:shell.exit.heading')}</Text>
            <Text variant="body" color="textMuted" style={styles.modalBody}>
              {t('ui:shell.exit.body')}
            </Text>
            <View style={styles.actions}>
              <View style={styles.actionBtn}>
                <Button
                  label={t('ui:shell.exit.leave')}
                  variant="destructive-outline"
                  onPress={onLeave}
                />
              </View>
              <View style={styles.actionBtn}>
                <Button
                  label={t('ui:shell.exit.stay')}
                  variant="neutral"
                  onPress={() => setConfirmingExit(false)}
                />
              </View>
            </View>
          </Card>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,20,25,0.85)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  modal: { borderRadius: 16 },
  modalBody: { marginTop: spacing.xs },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  actionBtn: { flex: 1 },
});
