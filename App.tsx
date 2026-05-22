import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nextProvider } from 'react-i18next';
import { i18n } from './src/i18n';
import { ThemeProvider } from './src/ui/theme/ThemeContext';
import { flushCareerSave } from './src/persistence/careerSaveWriter';
import { useCareerStore, mmkvZustandStorage } from './src/stores/careerStore';
import { FunnelStack, Shell, type FunnelRoute } from './src/ui/navigation';
import { SlotPicker } from './src/ui/screens/slots/SlotPicker';
import { navigationRef } from './src/platform/navigationRef';

/**
 * Boot mode (04-05, D-11). The app no longer hydrates a single save directly on
 * boot; it lands on the SLOT PICKER. From there:
 *   - picking an occupied slot runs `hydrateSlot(n)` → `rehydrateFromPayload`,
 *     which sets `player` and flips the root into the tab shell (the `player`
 *     subscription drives the shell, exactly as the funnel commit does);
 *   - picking "New career" enters the character-creation funnel.
 *
 * `'picker'` is the boot entry; `'funnel'` is set when the user chose New career
 * but has not yet committed a player. Once `player != null` the shell mounts
 * regardless of `mode` (a committed career always shows the shell).
 */
type BootMode = 'picker' | 'funnel';

/**
 * App root (04-05 boot reshape). Splash holds (render null) until the providers
 * mount, then the root tree is one of three states:
 *   - a committed player exists → the 5-tab shell (Shell);
 *   - the user chose New career (no player yet) → the funnel (FunnelStack);
 *   - otherwise → the boot slot picker (SlotPicker, D-11).
 * Flushes BOTH the durable career envelope and the in-funnel draft when the app
 * backgrounds (D-13/D-14 natural-breakpoint hook).
 */
export default function App() {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<BootMode>('picker');

  useEffect(() => {
    // No direct hydrate-on-boot anymore (D-11): the slot picker drives per-slot
    // hydration. Mount immediately past the splash; the picker reads the
    // lightweight slot index synchronously.
    setReady(true);
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next === 'background' || next === 'inactive') {
        // Durable career save (validated SaveEnvelope) + the in-funnel draft.
        void flushCareerSave();
        mmkvZustandStorage.flush();
      }
    });
    return () => sub.remove();
  }, []);

  // Subscribe to `player`: a slot pick (rehydrate) or a funnel commit sets it,
  // flipping the root into the tab shell.
  const player = useCareerStore((s) => s.player);

  if (!ready) return null; // expo splash holds

  let root: React.ReactNode;
  if (player != null) {
    root = <Shell />;
  } else if (mode === 'funnel') {
    root = <FunnelStack initialRouteName={resumeFunnelRoute()} />;
  } else {
    root = <SlotPicker onNewCareer={() => setMode('funnel')} />;
  }

  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <NavigationContainer ref={navigationRef}>{root}</NavigationContainer>
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>
  );
}

/** Resume the character-creation funnel at the first incomplete draft step. */
function resumeFunnelRoute(): FunnelRoute {
  const { playerDraft } = useCareerStore.getState();
  if (playerDraft.countryId == null) return 'Origin';
  if (playerDraft.positionId == null) return 'Position';
  if (playerDraft.specialty == null) return 'Attributes';
  if (playerDraft.clubId == null) return 'StartingClub';
  return 'Confirm';
}
