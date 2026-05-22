import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nextProvider } from 'react-i18next';
import { i18n } from './src/i18n';
import { ThemeProvider } from './src/ui/theme/ThemeContext';
import { hydrateFromSave } from './src/persistence/hydrate';
import { flushCareerSave } from './src/persistence/careerSaveWriter';
import { useCareerStore, mmkvZustandStorage } from './src/stores/careerStore';
import { FunnelStack, TabShell, type FunnelRoute } from './src/ui/navigation';
import { SaveUnreadableScreen } from './src/ui/screens/system/save-unreadable';
import { navigationRef } from './src/platform/navigationRef';

type Hydration = 'pending' | 'ok' | 'failed';

/**
 * Walking Skeleton boot path (PATTERNS.md L181-197, RESEARCH.md L484-503).
 * pending → splash holds (render null); ok → NavigationContainer + Stack;
 * failed → SaveUnreadableScreen (D-16 — never the hub, never stale data).
 * On hydrate success with an existing save, rehydrate the careerStore from the
 * migrated, Zod-validated SaveEnvelope payload (INFRA-01 — this is the path the
 * live app now actually exercises, because the career save is written through the
 * same envelope). Flush BOTH the durable career envelope and the in-funnel draft
 * when the app backgrounds (D-13/D-14 natural-breakpoint hook).
 */
export default function App() {
  const [hydration, setHydration] = useState<Hydration>('pending');

  const runHydration = () => {
    hydrateFromSave()
      .then((result) => {
        if (result.fresh === false) {
          useCareerStore.getState().rehydrateFromPayload(result.payload);
        }
        setHydration('ok');
      })
      .catch(() => setHydration('failed'));
  };

  useEffect(() => {
    runHydration();
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next === 'background' || next === 'inactive') {
        // Durable career save (validated SaveEnvelope) + the in-funnel draft.
        void flushCareerSave();
        mmkvZustandStorage.flush();
      }
    });
    return () => sub.remove();
  }, []);

  if (hydration === 'pending') return null; // expo splash holds

  if (hydration === 'failed') {
    return (
      <I18nextProvider i18n={i18n}>
        <ThemeProvider>
          <SafeAreaProvider>
            <StatusBar style="light" />
            <SaveUnreadableScreen onRecovered={() => setHydration('ok')} />
          </SafeAreaProvider>
        </ThemeProvider>
      </I18nextProvider>
    );
  }

  // The shell vs. funnel split (D-01): once a committed player exists the app
  // mounts the 5-tab shell; otherwise it resumes the character-creation funnel at
  // the first incomplete step. Subscribing to `player` flips the root from funnel
  // → shell on commit (createCareer sets player then resets into the shell).
  const player = useCareerStore((s) => s.player);

  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <NavigationContainer ref={navigationRef}>
            {player != null ? <TabShell /> : <FunnelStack initialRouteName={resumeFunnelRoute()} />}
          </NavigationContainer>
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
