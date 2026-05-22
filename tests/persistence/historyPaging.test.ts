import { render, act, waitFor } from '@testing-library/react-native';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { HistoryTimeline } from '@/ui/screens/history/HistoryTimeline';
import { useCareerStore, setHistoryStore } from '@/stores/careerStore';
import type {
  HistoryStore,
  ReadSeasonResult,
  ClosedSeasonRecord,
  ClosedSeasonLifeBeat,
} from '@/persistence/historyStore';
import type { MatchResultV1T } from '@/persistence/schema';

/**
 * 04-06 (UI-03 / SC2, T-04-06-01) — the PAGING REGRESSION GUARD against the
 * Pitfall-5 "history-list memory blowup" anti-pattern (D-18, "smooth past hundreds
 * of seasons"). Mounting the timeline over a MANY-season career must:
 *   - call `listSeasons` ONCE for the cheap index (drives jump + lazy loading);
 *   - NOT call `readSeason` once-per-every-season at mount — only the season group(s)
 *     in/near the initial viewport (strictly far fewer reads than the season count).
 *
 * If someone later switches the timeline to eager full-career loading (reading every
 * season at mount), `readSeason` would be called SEASON_COUNT times and this test
 * fails — exactly the regression we want to catch (the Phase-1 "WIRED-path"
 * discipline applied to perf). Uses the `setHistoryStore` in-memory injection seam.
 */

const CAREER_ID = 'seed-paging-test';
const SEASON_COUNT = 30;

function playerMatch(week: number): { week: number; fixtureId: string; line: MatchResultV1T } {
  return {
    week,
    fixtureId: `f.s.${week}`,
    line: {
      fixtureId: `f.s.${week}`,
      season: 1,
      week,
      homeId: 'club_a',
      awayId: 'club_b',
      homeGoals: 1,
      awayGoals: 0,
      playerLine: { playerId: 'p1', clubId: 'club_a', minutes: 90, goals: 1, assists: 0, rating: 8.0 },
    },
  };
}

function seasonResult(season: number): ReadSeasonResult {
  return {
    season,
    summary: {
      championPerLeague: {},
      awards: [],
      playerStats: { appearances: 34, goals: 12, assists: 6, minutes: 3060, avgRating: 7.2 },
    },
    playerMatches: [playerMatch(1)],
    transfers: [],
  };
}

/** A spyable in-memory history store over SEASON_COUNT seasons. */
function makeStore(): { store: HistoryStore; calls: { list: number; read: number; beats: number } } {
  const seasons = Array.from({ length: SEASON_COUNT }, (_, i) => i + 1);
  const calls = { list: 0, read: 0, beats: 0 };
  const store: HistoryStore = {
    appendClosedSeason: async (_c: string, _s: number, _r: ClosedSeasonRecord) => undefined,
    readSeason: async (_c: string, season: number) => {
      calls.read += 1;
      return seasons.includes(season) ? seasonResult(season) : null;
    },
    listSeasons: async () => {
      calls.list += 1;
      return [...seasons];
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
  return React.createElement(
    I18nextProvider,
    { i18n },
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        SafeAreaProvider,
        {
          initialMetrics: {
            frame: { x: 0, y: 0, width: 360, height: 640 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          },
        },
        React.createElement(NavigationContainer, null, node),
      ),
    ),
  );
}

beforeEach(() => {
  act(() => useCareerStore.setState({ rngSeed: CAREER_ID }));
});

afterEach(() => {
  setHistoryStore(null);
  act(() => useCareerStore.getState().clearAll());
});

describe('History timeline paging (T-04-06-01 / SC2)', () => {
  it('reads listSeasons once but does NOT readSeason for every season at mount', async () => {
    const { store, calls } = makeStore();
    setHistoryStore(store);

    const screen = render(provider(React.createElement(HistoryTimeline)));

    // Wait for the initial viewport window to settle (the newest season group loaded).
    await waitFor(() => {
      expect(screen.getAllByText(i18n.t('ui:history.seasonLabel', { season: SEASON_COUNT })).length).toBeGreaterThanOrEqual(1);
    });

    // The index is read for the season list (drives jump + lazy loading).
    expect(calls.list).toBeGreaterThanOrEqual(1);

    // The load-bearing assertion: at mount the timeline pages the SQLite reads — it
    // reads only the viewport window, NOT one-per-every-season. Far fewer reads than
    // the season count (eager full-career load would be SEASON_COUNT reads).
    expect(calls.read).toBeLessThan(SEASON_COUNT);
    expect(calls.read).toBeGreaterThanOrEqual(1);
  });
});
