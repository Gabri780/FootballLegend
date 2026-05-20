import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nextProvider } from 'react-i18next';
import { i18n } from './src/i18n';
import { hydrateFromSave } from './src/persistence/hydrate';
import { useCareerStore, mmkvZustandStorage } from './src/stores/careerStore';
import { Stack } from './src/ui/navigation';
import { SaveUnreadableScreen } from './src/ui/screens/system/save-unreadable';

type Hydration = 'pending' | 'ok' | 'failed';

/**
 * Walking Skeleton boot path (PATTERNS.md L181-197, RESEARCH.md L484-503).
 * pending → splash holds (render null); ok → NavigationContainer + Stack;
 * failed → SaveUnreadableScreen (D-16 — never the hub, never stale data).
 * On hydrate success with an existing save, rehydrate the careerStore from the
 * migrated payload. Flush Zustand persistence when the app backgrounds
 * (D-13/D-14 natural-breakpoint hook).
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
        mmkvZustandStorage.flush();
      }
    });
    return () => sub.remove();
  }, []);

  if (hydration === 'pending') return null; // expo splash holds

  if (hydration === 'failed') {
    return (
      <I18nextProvider i18n={i18n}>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <SaveUnreadableScreen onRecovered={() => setHydration('ok')} />
        </SafeAreaProvider>
      </I18nextProvider>
    );
  }

  const { player } = useCareerStore.getState();
  const initialRoute = player == null ? 'Origin' : 'HubStub';

  return (
    <I18nextProvider i18n={i18n}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <NavigationContainer>
          <Stack initialRouteName={initialRoute} />
        </NavigationContainer>
      </SafeAreaProvider>
    </I18nextProvider>
  );
}
