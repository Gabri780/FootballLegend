import { render, act, waitFor, fireEvent } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { HistoryTimeline } from '@/ui/screens/history/HistoryTimeline';
import { SeasonDrillDown } from '@/ui/screens/history/SeasonDrillDown';
import { useCareerStore, setHistoryStore } from '@/stores/careerStore';
import type {
  HistoryStore,
  ReadSeasonResult,
  ClosedSeasonRecord,
  ClosedSeasonLifeBeat,
} from '@/persistence/historyStore';
import type { MatchResultV1T } from '@/persistence/schema';

/**
 * 04-06 (PERS-02 / UI-03) — the History timeline component test:
 *  - an empty career shows the empty state;
 *  - a 3-season career renders 3 sticky season groups in reverse-chronological
 *    order, each LED by a season-summary card;
 *  - the jump-by-season control is present with role="adjustable".
 *
 * Uses the `setHistoryStore` in-memory injection seam (the same one the season-close
 * flush + slot delete use) so no native expo-sqlite is touched.
 */

const CAREER_ID = 'seed-history-test';

function playerMatch(week: number, goals: number): { week: number; fixtureId: string; line: MatchResultV1T } {
  return {
    week,
    fixtureId: `f.1.${week}`,
    line: {
      fixtureId: `f.1.${week}`,
      season: 1,
      week,
      homeId: 'club_a',
      awayId: 'club_b',
      homeGoals: goals,
      awayGoals: 0,
      playerLine: { playerId: 'p1', clubId: 'club_a', minutes: 90, goals, assists: 0, rating: 8.5 },
    },
  };
}

function seasonResult(season: number): ReadSeasonResult {
  return {
    season,
    summary: {
      championPerLeague: { NL1: 'club_a' },
      awards: [],
      playerStats: { appearances: 30 + season, goals: 10 + season, assists: 5, minutes: 2700, avgRating: 7.4 },
    },
    playerMatches: [playerMatch(1, 2), playerMatch(2, 0)],
    transfers: [],
  };
}

/** A spyable in-memory history store over a fixed set of seasons. */
function makeStore(seasons: number[]): { store: HistoryStore; calls: { list: number; read: number; beats: number } } {
  const calls = { list: 0, read: 0, beats: 0 };
  const store: HistoryStore = {
    appendClosedSeason: async (_c: string, _s: number, _r: ClosedSeasonRecord) => undefined,
    readSeason: async (_c: string, season: number) => {
      calls.read += 1;
      return seasons.includes(season) ? seasonResult(season) : null;
    },
    listSeasons: async () => {
      calls.list += 1;
      return [...seasons].sort((a, b) => a - b);
    },
    appendLifeBeats: async () => undefined,
    readLifeBeats: async (): Promise<ClosedSeasonLifeBeat[]> => {
      calls.beats += 1;
      return [];
    },
    deleteCareer: async () => undefined,
  };
  return { store, calls };
}

function provider(node: React.ReactNode) {
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 360, height: 640 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <NavigationContainer>{node}</NavigationContainer>
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>
  );
}

beforeEach(() => {
  act(() => useCareerStore.setState({ rngSeed: CAREER_ID }));
});

afterEach(() => {
  setHistoryStore(null);
  act(() => useCareerStore.getState().clearAll());
});

describe('HistoryTimeline (D-14/D-16, PERS-02)', () => {
  it('shows the empty state for a career with no stored seasons', async () => {
    const { store } = makeStore([]);
    setHistoryStore(store);
    const screen = render(provider(<HistoryTimeline />));
    expect(await screen.findByText(i18n.t('ui:history.empty.heading'))).toBeTruthy();
    expect(screen.getByText(i18n.t('ui:history.empty.body'))).toBeTruthy();
  });

  it('renders 3 season groups newest-first, each led by a summary card', async () => {
    const { store } = makeStore([1, 2, 3]);
    setHistoryStore(store);
    const screen = render(provider(<HistoryTimeline />));

    // Each season group header + summary card title use the season label.
    await waitFor(() => {
      expect(screen.getAllByText(i18n.t('ui:history.seasonLabel', { season: 3 })).length).toBeGreaterThanOrEqual(1);
    });
    // All three season groups load within the initial window (PAGE_SIZE = 3).
    expect(screen.getAllByText(i18n.t('ui:history.seasonLabel', { season: 1 })).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(i18n.t('ui:history.seasonLabel', { season: 2 })).length).toBeGreaterThanOrEqual(1);

    // Each group leads with a summary card carrying the "View all matches" affordance.
    expect(screen.getAllByText(i18n.t('ui:history.viewMatches')).length).toBe(3);
  });

  it('renders the jump-by-season control with role="adjustable"', async () => {
    const { store } = makeStore([1, 2, 3]);
    setHistoryStore(store);
    const screen = render(provider(<HistoryTimeline />));
    await waitFor(() => {
      expect(screen.getByLabelText(i18n.t('ui:history.jumpA11y'))).toBeTruthy();
    });
    const jump = screen.getByLabelText(i18n.t('ui:history.jumpA11y'));
    expect(jump.props.accessibilityRole).toBe('adjustable');
  });
});

const Stack = createNativeStackNavigator();
function historyStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="History" component={HistoryTimeline} />
      <Stack.Screen name="SeasonDrillDown" component={SeasonDrillDown} />
    </Stack.Navigator>
  );
}

describe('SeasonDrillDown (D-15, PERS-02)', () => {
  it('tapping a season opens the drill-down rendering one row per stored match', async () => {
    const { store } = makeStore([1, 2, 3]);
    setHistoryStore(store);
    const screen = render(provider(historyStack()));

    // Open season 2's drill-down via its summary card "View all matches".
    await waitFor(() => {
      expect(screen.getAllByText(i18n.t('ui:history.viewMatches')).length).toBe(3);
    });
    // The summary cards render newest-first (season 3, 2, 1) — the 2nd is season 2.
    fireEvent.press(screen.getAllByText(i18n.t('ui:history.viewMatches'))[1]);

    // The drill-down title for season 2 appears, plus one row per stored match
    // (seasonResult() stores 2 player matches per season).
    expect(await screen.findByText(i18n.t('ui:history.drilldown.title', { season: 2 }))).toBeTruthy();
    await waitFor(() => {
      // Each match row shows the scoreline "club_a 2-0 club_b" / "club_a 0-0 club_b".
      expect(screen.getAllByText(/2-0|0-0/).length).toBeGreaterThanOrEqual(2);
    });
  });
});
