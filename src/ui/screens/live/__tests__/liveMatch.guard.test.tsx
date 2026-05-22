import Prando from 'prando';
import { act, fireEvent, render } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { LiveMatchScreen } from '@/ui/screens/live/LiveMatchScreen';
import { ShootoutScreen } from '@/ui/screens/live/ShootoutScreen';
import { buildLiveTimeline } from '@/domain/match/liveTimeline';
import { resolveShootout } from '@/domain/match/shootout';
import type { PenaltyCorner, PenaltyPower } from '@/domain/match/penalty';
import type { BeatKind, LiveBeat, LiveTimeline } from '@/domain/match/liveBeat';

jest.mock('@/platform/navigationRef', () => ({
  resetTo: jest.fn(),
  navigateTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * 05-03 Task 3 — the LOAD-BEARING single-input guard test (CD-06 / D-16).
 *
 * The penalty chooser is the ONLY interactive surface in the entire live match. A
 * timeline containing one of EVERY non-penalty beat kind mounts ZERO input surfaces;
 * ONLY a `player-penalty` beat mounts the PenaltyChooser. This is enforced
 * structurally — `BeatRow` is display-only (no choice prop) and only the player's
 * own shootout kick (kind === 'player-penalty') docks the chooser.
 */

const S = createNativeStackNavigator();

const tie = {
  homeId: 'club.a',
  awayId: 'club.b',
  homeGoals: 1,
  awayGoals: 1,
  advancerId: 'club.a',
};

const line = { playerId: 'p1', clubId: 'club.a', minutes: 90, goals: 1, assists: 0, rating: 7.0 };

/** Every NON-penalty, NON-shootout open-play beat kind. */
const OPEN_PLAY_KINDS: Exclude<BeatKind, 'player-penalty' | 'shootout-kick'>[] = [
  'player-goal',
  'teammate-goal',
  'goal-conceded',
  'chance-missed',
  'save',
  'foul-card',
  'red-card',
  'injury',
  'substitution',
  'tension',
  'final-whistle',
];

function openPlayBeat(kind: BeatKind, i: number): LiveBeat {
  return {
    id: `b${i}`,
    minute: i + 1,
    kind: kind as Exclude<BeatKind, 'player-penalty'>,
    copyKey: 'live:beats.tension.1',
    copyVars: { club: 'club.a' },
    side: 'neutral',
    tier: 'standard',
  };
}

function npcShootoutKick(i: number, homeScore: number, awayScore: number): LiveBeat {
  return {
    id: `so-${i}`,
    minute: 90,
    kind: 'shootout-kick',
    copyKey: 'live:shootout.kick.1',
    copyVars: { club: 'club.a' },
    side: i % 2 === 0 ? 'home' : 'away',
    tier: 'big',
    shootout: { index: i + 1, takerSide: i % 2 === 0 ? 'home' : 'away', outcome: 'scored', homeScore, awayScore },
  };
}

function playerPenaltyKick(i: number): LiveBeat {
  return {
    id: `so-kick-${i + 1}`,
    minute: 90,
    kind: 'player-penalty',
    needsInput: true,
    copyKey: 'live:beats.playerPenalty.1',
    copyVars: { club: 'club.a' },
    side: 'home',
    tier: 'big',
    ratingDelta: 0.8,
    penalty: { penalties: 80, composure: 80, keeperRating: 68 },
    shootout: { index: i + 1, takerSide: 'home', outcome: 'scored', homeScore: 0, awayScore: 0 },
  };
}

/** A full ShootoutSummary including the CR-01 seed + re-resolution context. */
function summary(extra: Partial<LiveTimeline['shootout'] & object> = {}): NonNullable<LiveTimeline['shootout']> {
  return {
    winner: 'home',
    playerKicked: true,
    seed: 12345,
    context: {
      playerSlot: 1,
      playerSide: 'home',
      takerStats: { penalties: 80, composure: 80 },
      keeperRating: 68,
    },
    ...extra,
  };
}

function timelineWith(beats: LiveBeat[], extra: Partial<LiveTimeline> = {}): LiveTimeline {
  return {
    tie,
    competitionKey: 'continental.s4',
    round: 'F',
    beats,
    line,
    drawnKO: true,
    ...extra,
  };
}

function renderRoute(
  component: React.ComponentType,
  name: string,
  timeline: LiveTimeline,
): ReturnType<typeof render> {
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
              <S.Screen name={name} component={component} initialParams={{ timeline }} />
              <S.Screen name="Hub" component={Sink} />
            </S.Navigator>
          </NavigationContainer>
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>,
  );
}

describe('CD-06 single-input guard — only player-penalty mounts a chooser', () => {
  const takeLabel = i18n.t('live:shootout.take');

  it('LiveMatchScreen over EVERY open-play beat kind mounts ZERO input surfaces', () => {
    jest.useFakeTimers();
    const beats = OPEN_PLAY_KINDS.map((k, i) => openPlayBeat(k, i));
    // No shootout summary → open play converges on the recap, never a chooser.
    const tl = timelineWith(beats, { drawnKO: false });
    const { queryByText } = renderRoute(LiveMatchScreen, 'LiveMatch', tl);
    // Play out every beat.
    for (let i = 0; i < beats.length + 3; i++) {
      act(() => {
        jest.runOnlyPendingTimers();
      });
    }
    // The penalty "Take the kick" CTA never appears in open play.
    expect(queryByText(takeLabel)).toBeNull();
    jest.useRealTimers();
  });

  it('ShootoutScreen over only NPC kicks mounts ZERO choosers', () => {
    jest.useFakeTimers();
    const beats = [npcShootoutKick(0, 1, 0), npcShootoutKick(1, 1, 1), npcShootoutKick(2, 2, 1)];
    const tl = timelineWith(beats, { shootout: summary({ playerKicked: false }) });
    const { queryByText } = renderRoute(ShootoutScreen, 'LiveShootout', tl);
    for (let i = 0; i < beats.length + 3; i++) {
      act(() => {
        jest.runOnlyPendingTimers();
      });
    }
    expect(queryByText(takeLabel)).toBeNull();
    jest.useRealTimers();
  });

  it('ShootoutScreen mounts EXACTLY one PenaltyChooser on the player-penalty kick', () => {
    jest.useFakeTimers();
    // The player's own kick is the FIRST shootout beat → the chooser docks immediately.
    const beats = [playerPenaltyKick(0), npcShootoutKick(1, 1, 0)];
    const tl = timelineWith(beats, { shootout: summary() });
    const { queryAllByText } = renderRoute(ShootoutScreen, 'LiveShootout', tl);
    // The chooser is gated on the player kick — no timer flush needed (it is beat 1).
    const takeButtons = queryAllByText(takeLabel);
    expect(takeButtons.length).toBe(1);
    jest.useRealTimers();
  });

  it('the PenaltyChooser renders a 6-corner grid + a 3-step power selector', () => {
    jest.useFakeTimers();
    const beats = [playerPenaltyKick(0)];
    const tl = timelineWith(beats, { shootout: summary() });
    const { getByLabelText, getByText } = renderRoute(ShootoutScreen, 'LiveShootout', tl);
    // 6 corner cells — each has an "Aim ..." accessibility label.
    for (const c of ['TL', 'TC', 'TR', 'BL', 'BC', 'BR'] as const) {
      expect(getByLabelText(i18n.t(`live:shootout.cornerA11y.${c}`))).toBeTruthy();
    }
    // 3 power steps.
    for (const p of ['placed', 'firm', 'power'] as const) {
      expect(getByText(i18n.t(`live:shootout.powerLabel.${p}`))).toBeTruthy();
    }
    jest.useRealTimers();
  });
});

/**
 * CR-01 / WR-01 — the player's penalty choice DECIDES the kick through the FULL
 * screen path. The chooser emits `{corner, power}`; the screen re-resolves the
 * shootout from the carried seed + the real choice; the displayed player-penalty
 * outcome matches the domain `resolveShootout` for that exact choice. This is the
 * integration test whose absence let CR-01 ship: every prior test passed while the
 * choice was discarded.
 */
describe('CR-01: the recorded penalty choice drives the player kick outcome (screen path)', () => {
  const SO_SEED = 777;
  const drawnTie = { homeId: 'club.a', awayId: 'club.b', homeGoals: 1, awayGoals: 1, advancerId: 'club.a' };
  const ctx = (choice?: { corner: PenaltyCorner; power: PenaltyPower }) => ({
    teamId: 'club.a',
    competitionKey: 'continental.s4',
    round: 'F',
    line: { playerId: 'p1', clubId: 'club.a', minutes: 90, goals: 0, assists: 0, rating: 7.0 },
    shootout: {
      playerSlot: 1,
      playerSide: 'home' as const,
      takerStats: { penalties: 80, composure: 80 },
      keeperRating: 68,
      seed: SO_SEED,
      ...(choice ? { playerChoice: choice } : {}),
    },
  });

  /** The headline text the BeatRow renders for a resolved kick outcome. */
  function outcomeHeadline(outcome: 'scored' | 'saved' | 'missed'): string {
    return i18n.t(`live:shootout.${outcome}`);
  }

  /** The player-kick outcome the DOMAIN resolves for a given choice + seed (truth). */
  function domainPlayerOutcome(
    choice: { corner: PenaltyCorner; power: PenaltyPower },
    seed = SO_SEED,
  ) {
    const r = resolveShootout(
      {
        playerSlot: 1,
        playerSide: 'home',
        takerStats: { penalties: 80, composure: 80 },
        keeperRating: 68,
        playerChoice: choice,
      },
      seed,
    );
    return r.kicks.find((k) => k.isPlayer)!.outcome;
  }

  it('taking the kick with a chosen corner+power shows the outcome the domain resolves for THAT choice', () => {
    const choice = { corner: 'TR' as const, power: 'firm' as const };
    // A real timeline: player at slot 1 → the FIRST shootout beat is the player kick.
    const tl = buildLiveTimeline(drawnTie, ctx(), new Prando('cr01-screen'));
    const { getByLabelText, getByText, queryByText } = renderRoute(ShootoutScreen, 'LiveShootout', tl);

    // Choose the corner + power, then take the kick.
    fireEvent.press(getByLabelText(i18n.t(`live:shootout.cornerA11y.${choice.corner}`)));
    fireEvent.press(getByText(i18n.t(`live:shootout.powerLabel.${choice.power}`)));
    act(() => {
      fireEvent.press(getByText(i18n.t('live:shootout.take')));
    });

    // The displayed player-kick headline matches the domain re-resolution for the
    // chosen corner+power — proving the choice is threaded, not discarded.
    const expected = domainPlayerOutcome(choice);
    expect(queryByText(outcomeHeadline(expected))).toBeTruthy();
  });

  it('a DIFFERENT choice can produce a DIFFERENT player-kick outcome (the input is not inert)', () => {
    // Search seeds for ONE seed where two choices yield different player outcomes —
    // proving the recorded choice (not a hardcoded default) decides the kick. Such a
    // seed must exist if the choice is genuinely threaded into resolvePenalty.
    const corners: PenaltyCorner[] = ['TL', 'TC', 'TR', 'BL', 'BC', 'BR'];
    const powers: PenaltyPower[] = ['placed', 'firm', 'power'];
    let found = false;
    for (let s = 0; s < 500 && !found; s++) {
      const seen = new Set<string>();
      for (const corner of corners) {
        for (const power of powers) {
          seen.add(domainPlayerOutcome({ corner, power }, s));
        }
      }
      // More than one distinct outcome across the choice grid on this seed → the
      // choice changed the kick result (the input is no longer inert, CR-01).
      if (seen.size > 1) found = true;
    }
    expect(found).toBe(true);
  });
});
