import { act, fireEvent, render } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { KeyMomentsRecap, keyMoments } from '@/ui/screens/live/KeyMomentsRecap';
import { LiveMatchScreen } from '@/ui/screens/live/LiveMatchScreen';
import { resetTo } from '@/platform/navigationRef';
import type { LiveBeat, LiveTimeline } from '@/domain/match/liveBeat';

jest.mock('@/platform/navigationRef', () => ({
  resetTo: jest.fn(),
  navigateTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * 05-02 Task 2 — KeyMomentsRecap (D-07). The Skip path and the watch-to-end path
 * converge on the SAME recap state, which renders ONLY the key moments (goals +
 * final-whistle, no tension/chance beats) and ends on the final-result scoreline
 * tinted by win/loss/draw; Continue applies consequences identically (resetTo Hub).
 */

const S = createNativeStackNavigator();

function makeTimeline(opts: { homeGoals: number; awayGoals: number }): LiveTimeline {
  const tie = {
    homeId: 'club.a',
    awayId: 'club.b',
    homeGoals: opts.homeGoals,
    awayGoals: opts.awayGoals,
    advancerId: 'club.a',
  };
  const beats: LiveBeat[] = [
    { id: 'b0', minute: 10, kind: 'tension', copyKey: 'live:beats.tension.1', copyVars: {}, side: 'neutral', tier: 'standard' },
    { id: 'b1', minute: 23, kind: 'player-goal', copyKey: 'live:beats.playerGoal.1', copyVars: { club: 'club.a' }, side: 'home', ratingDelta: 0.6, tier: 'big' },
    { id: 'b2', minute: 40, kind: 'chance-missed', copyKey: 'live:beats.chanceMissed.1', copyVars: {}, side: 'neutral', tier: 'standard' },
    { id: 'b3', minute: 71, kind: 'goal-conceded', copyKey: 'live:beats.goalConceded.1', copyVars: {}, side: 'away', tier: 'big' },
    { id: 'bfinal', minute: 90, kind: 'final-whistle', copyKey: 'live:beats.finalWhistle.1', copyVars: {}, side: 'home', tier: 'big' },
  ];
  return {
    tie,
    competitionKey: 'continental.s4',
    round: 'R16',
    beats,
    line: { playerId: 'p1', clubId: 'club.a', minutes: 90, goals: 1, assists: 0, rating: 7.2 },
    drawnKO: opts.homeGoals === opts.awayGoals,
  };
}

function wrapRecap(timeline: LiveTimeline, onContinue: () => void): ReturnType<typeof render> {
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 360, height: 640 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <KeyMomentsRecap timeline={timeline} onContinue={onContinue} />
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>,
  );
}

function renderScreen(timeline: LiveTimeline): ReturnType<typeof render> {
  const Sink = () => null;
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
            <S.Navigator screenOptions={{ headerShown: false }}>
              <S.Screen name="LiveMatch" component={LiveMatchScreen} initialParams={{ timeline }} />
              <S.Screen name="Hub" component={Sink} />
            </S.Navigator>
          </NavigationContainer>
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>,
  );
}

beforeEach(() => {
  (resetTo as jest.Mock).mockClear();
});

describe('keyMoments filter (UI-SPEC Surface 5 — goals + final-whistle only)', () => {
  it('keeps goal + final-whistle beats and drops tension/chance beats', () => {
    const tl = makeTimeline({ homeGoals: 1, awayGoals: 1 });
    const moments = keyMoments(tl.beats);
    const kinds = moments.map((b) => b.kind);
    expect(kinds).toContain('player-goal');
    expect(kinds).toContain('goal-conceded');
    expect(kinds).toContain('final-whistle');
    expect(kinds).not.toContain('tension');
    expect(kinds).not.toContain('chance-missed');
  });
});

describe('KeyMomentsRecap (D-07)', () => {
  it('renders the recap title, Continue CTA, and the final scoreline', () => {
    const tl = makeTimeline({ homeGoals: 2, awayGoals: 1 });
    const onContinue = jest.fn();
    const { getByText } = wrapRecap(tl, onContinue);
    expect(getByText(i18n.t('live:chrome.recapTitle'))).toBeTruthy();
    expect(getByText(i18n.t('live:chrome.recapContinue'))).toBeTruthy();
    const scoreline = i18n.t('live:recap.scoreline', {
      home: 'club.a',
      homeGoals: 2,
      away: 'club.b',
      awayGoals: 1,
    });
    expect(getByText(scoreline)).toBeTruthy();
  });

  it('Continue fires the onContinue (consequence-application) handler', () => {
    const tl = makeTimeline({ homeGoals: 2, awayGoals: 1 });
    const onContinue = jest.fn();
    const { getByText } = wrapRecap(tl, onContinue);
    fireEvent.press(getByText(i18n.t('live:chrome.recapContinue')));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('exposes a composite result a11y label tinted by win/loss', () => {
    const win = makeTimeline({ homeGoals: 2, awayGoals: 1 });
    const onContinue = jest.fn();
    const winLabel = i18n.t('live:recap.a11y', {
      home: 'club.a',
      homeGoals: 2,
      away: 'club.b',
      awayGoals: 1,
      result: i18n.t('live:recap.resultWin'),
    });
    const { getByLabelText } = wrapRecap(win, onContinue);
    expect(getByLabelText(winLabel)).toBeTruthy();
  });
});

describe('LiveMatchScreen convergence (D-07 — Skip and watch-to-end reach the SAME recap)', () => {
  it('Skip transitions into the recap (Continue then returns to the Hub)', () => {
    jest.useFakeTimers();
    const tl = makeTimeline({ homeGoals: 2, awayGoals: 1 });
    const { getByText } = renderScreen(tl);
    // Skip → recap (not a hard cut: resetTo is NOT called yet).
    fireEvent.press(getByText(i18n.t('live:chrome.skip')));
    expect(resetTo).not.toHaveBeenCalled();
    // The recap surface is mounted.
    const continueLabel = i18n.t('live:chrome.recapContinue');
    expect(getByText(continueLabel)).toBeTruthy();
    // Continue applies consequences + returns to the feed.
    fireEvent.press(getByText(continueLabel));
    expect(resetTo).toHaveBeenCalledWith('Hub');
    jest.useRealTimers();
  });

  it('watching to the final beat also converges on the recap', () => {
    jest.useFakeTimers();
    const tl = makeTimeline({ homeGoals: 2, awayGoals: 1 });
    const { getByText } = renderScreen(tl);
    // Each auto-pace step schedules ONE timeout, then re-renders and re-schedules
    // the next. Flush pending timers repeatedly so every reveal step + the final
    // settle (which sets the recap) runs, mirroring the broadcast playing out.
    for (let i = 0; i < tl.beats.length + 2; i++) {
      act(() => {
        jest.runOnlyPendingTimers();
      });
    }
    expect(getByText(i18n.t('live:chrome.recapContinue'))).toBeTruthy();
    jest.useRealTimers();
  });
});
