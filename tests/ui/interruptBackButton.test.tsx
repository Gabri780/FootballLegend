import { act, render, waitFor } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer, CommonActions } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { useCareerStore } from '@/stores/careerStore';
import { useUiStore } from '@/stores/uiStore';
import { navigationRef } from '@/platform/navigationRef';
import { TabShell } from '@/ui/navigation';
import { InterruptLayer } from '@/ui/shell/InterruptLayer';
import { handleBack } from '@/ui/shell/BackHandler';
import type { PlayerV1T } from '@/persistence/schema';

// CallUp dispatches into the intl-window command on resolve; mock so the test is
// about the blocking layer, not the sim.
jest.mock('@/stores/commands/intlWindow', () => ({
  acceptCallup: jest.fn(),
  declineCallup: jest.fn(),
}));
jest.mock('@/stores/commands/advanceMatchday', () => ({
  advanceMatchday: jest.fn(() => null),
  goToMatchday: jest.fn(),
  routeAfterIntl: jest.fn(),
}));

function seededPlayer(): PlayerV1T {
  return {
    id: 'p1',
    nameKey: null,
    rawName: 'Sam Carter',
    age: 17,
    countryId: 'eng',
    positionId: 'ST',
    attributes: {
      pace: 70,
      shooting: 72,
      passing: 60,
      dribbling: 68,
      defending: 40,
      physical: 65,
      subStats: {} as PlayerV1T['attributes']['subStats'],
    },
    ovr: 68,
    specialty: 'Finisher',
    contract: {
      clubId: 'club_a',
      yearsRemaining: 3,
      weeklyWage: 10_000,
      signingBonus: 0,
      releaseClause: null,
      performanceClauses: [],
    },
    agentQuality: 0.5,
  } as unknown as PlayerV1T;
}

const pendingCallup = { nationId: 'eng', reasonKey: 'career.callup.reason.form', tournaments: [] };

function renderShell(): ReturnType<typeof render> {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 360, height: 640 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <NavigationContainer ref={navigationRef}>
            <TabShell />
            <InterruptLayer />
          </NavigationContainer>
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>,
  );
}

beforeEach(() => {
  act(() => {
    useCareerStore.getState().clearAll();
    useUiStore.setState({ isContractModalOpen: false });
    useCareerStore.setState({ player: seededPlayer() });
  });
});

afterEach(() => {
  act(() => {
    useCareerStore.getState().clearAll();
    useUiStore.setState({ isContractModalOpen: false });
  });
});

describe('InterruptLayer + BackHandler (D-08 / CD-01)', () => {
  it('consumes the hardware back unconditionally while an interrupt is active, and the interrupt stays mounted', async () => {
    const { getByText } = renderShell();
    act(() => {
      useCareerStore.setState({ pendingCallup: pendingCallup as never });
    });
    // The call-up decision surface is mounted over the tabs.
    await waitFor(() => {
      expect(getByText(i18n.t('ui:career.callup.title'))).toBeTruthy();
    });

    // hardwareBackPress returns true (consumed, no-op) — the load-bearing CD-01 rule.
    const showExitConfirm = jest.fn();
    let consumed = false;
    act(() => {
      consumed = handleBack(showExitConfirm);
    });
    expect(consumed).toBe(true);
    expect(showExitConfirm).not.toHaveBeenCalled();
    // The interrupt is STILL mounted (back did not dismiss it).
    expect(getByText(i18n.t('ui:career.callup.title'))).toBeTruthy();
  });

  it('also consumes back while the contract-renewal modal is open (interrupt)', () => {
    renderShell();
    act(() => {
      useUiStore.setState({ isContractModalOpen: true });
    });
    const showExitConfirm = jest.fn();
    expect(handleBack(showExitConfirm)).toBe(true);
    expect(showExitConfirm).not.toHaveBeenCalled();
  });

  it('focuses the Carrera tab when back is pressed at a non-Carrera tab root', async () => {
    renderShell();
    // Navigate to the Ajustes tab root (no nested push — a tab root).
    await act(async () => {
      navigationRef.dispatch(CommonActions.navigate({ name: 'Ajustes' }));
    });
    await waitFor(() => {
      expect(navigationRef.getRootState().routes[navigationRef.getRootState().index].name).toBe(
        'Ajustes',
      );
    });

    const showExitConfirm = jest.fn();
    let consumed = false;
    await act(async () => {
      consumed = handleBack(showExitConfirm);
    });
    expect(consumed).toBe(true);
    expect(showExitConfirm).not.toHaveBeenCalled();
    // Back at a non-Carrera tab root focuses Carrera (the shell home).
    await waitFor(() => {
      const root = navigationRef.getRootState();
      expect(root.routes[root.index].name).toBe('Carrera');
    });
  });

  it('shows the confirm-exit modal at the Carrera root (no interrupt, nothing to pop)', () => {
    renderShell();
    // Fresh render roots on Carrera with no nested push.
    const showExitConfirm = jest.fn();
    const consumed = handleBack(showExitConfirm);
    expect(consumed).toBe(true);
    expect(showExitConfirm).toHaveBeenCalledTimes(1);
  });
});
