import { fireEvent, render, act, waitFor } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { useCareerStore } from '@/stores/careerStore';
import { TabShell } from '@/ui/navigation';
import type { PlayerV1T } from '@/persistence/schema';

// The hub dispatches into the command layer on Advance; mock it so the shell test
// is about navigation structure, not the sim (the command is tested elsewhere).
jest.mock('@/stores/commands/advanceMatchday', () => ({
  advanceMatchday: jest.fn(() => null),
  goToMatchday: jest.fn(),
}));

/** A minimal committed player so the Carrera hub renders (not its empty splash). */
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
          <NavigationContainer>
            <TabShell />
          </NavigationContainer>
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>,
  );
}

beforeEach(() => {
  act(() => {
    useCareerStore.getState().clearAll();
    useCareerStore.setState({ player: seededPlayer() });
  });
});

afterEach(() => {
  act(() => useCareerStore.getState().clearAll());
});

describe('Tab shell (D-01/D-02, UI-01)', () => {
  it('renders the 5 bottom tabs with their captions', () => {
    // The active hub also surfaces a "Life" entry card, so each caption is
    // asserted as present at least once (the captions live inside the role="tab"
    // items, which the next test pins uniquely).
    const { getAllByText } = renderShell();
    expect(getAllByText('Career').length).toBeGreaterThanOrEqual(1);
    expect(getAllByText('Life').length).toBeGreaterThanOrEqual(1);
    expect(getAllByText('World').length).toBeGreaterThanOrEqual(1);
    expect(getAllByText('History').length).toBeGreaterThanOrEqual(1);
    expect(getAllByText('Settings').length).toBeGreaterThanOrEqual(1);
  });

  it('exposes each tab with accessibilityRole="tab" and an a11y label', () => {
    const { getByLabelText } = renderShell();
    expect(getByLabelText('Career feed tab')).toBeTruthy();
    expect(getByLabelText('Life tab')).toBeTruthy();
    expect(getByLabelText('Team and world tab')).toBeTruthy();
    expect(getByLabelText('Career history tab')).toBeTruthy();
    expect(getByLabelText('Settings tab')).toBeTruthy();
  });

  it('roots the Carrera tab on the BitLife feed with the pinned AVANZAR (≤1 tap to play)', async () => {
    // 04-05 — the Carrera tab now roots on the feed (CarreraFeed) rather than the
    // legacy hub; the pinned AVANZAR is the most-repeated gesture, reachable with no
    // navigation (UI-01 ≤3-tap). With no log, the feed shows its empty state copy.
    const { getByText, getAllByText } = renderShell();
    expect(getByText(i18n.t('ui:feed.empty.heading'))).toBeTruthy();
    // The pinned AVANZAR footer is present on the Carrera home.
    expect(getAllByText(i18n.t('ui:feed.advance')).length).toBeGreaterThanOrEqual(1);
  });
});
