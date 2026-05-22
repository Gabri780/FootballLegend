import { useCareerStore } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { watchLiveLeagueMatch } from '@/stores/commands/advanceMatchday';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import { navigateTo } from '@/platform/navigationRef';
import type { LiveTimeline } from '@/domain/match/liveBeat';
import type { MatchResultV1T } from '@/persistence/schema';

jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * 05-02 Task 3 (D-02 / CD-05 — the opt-in "Watch live" half). The opt-in plays the
 * player's ALREADY-RESOLVED league match live without altering the outcome: it
 * builds a tie from the SAME scoreline (homeGoals/awayGoals from advanceMatchday's
 * userMatch) and navigates to 'LiveMatch'; it NEVER re-rolls the scoreline (T-05-05,
 * the aggregate golden stays byte-identical).
 */

const SEED = 'watch-live-optin';
const CLUB_ID = 'club.eredivisie.AJX';

function bootCareer(): string {
  const rng = new Rng(SEED);
  const league = loadLeague('league.NL1');
  const clubId = league.clubs.find((c) => c.id === CLUB_ID)?.id ?? league.clubs[0].id;
  const player = generatePlayer({
    seed: SEED,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.NL',
    clubId,
    rawName: 'OptIn Tester',
    rng,
  });
  let world = createWorld({ rng });
  world = insertPlayerIntoSquad(world, player, clubId);

  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
  useCareerStore.getState().commitCareer({
    seed: SEED,
    player,
    world: toPersistedWorld(world),
    rngState: rng.snapshot(),
  });
  useCareerStore.getState().setCurrentDate({ season: 1, week: 1 });
  useWorldStore.getState().setWorld(world);
  return clubId;
}

function userMatchFor(clubId: string): MatchResultV1T {
  return {
    fixtureId: 'league.NL1.s1.w1',
    season: 1,
    week: 1,
    homeId: clubId,
    awayId: 'club.eredivisie.PSV',
    homeGoals: 3,
    awayGoals: 1,
    playerLine: { playerId: 'p', clubId, minutes: 90, goals: 2, assists: 0, rating: 8.1 },
  };
}

beforeEach(() => {
  (navigateTo as jest.Mock).mockClear();
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

describe('watchLiveLeagueMatch opt-in (D-02 / CD-05)', () => {
  it('builds a timeline from the SAME resolved scoreline and navigates to LiveMatch', () => {
    const clubId = bootCareer();
    const match = userMatchFor(clubId);

    watchLiveLeagueMatch(match);

    const liveCall = (navigateTo as jest.Mock).mock.calls.find((c) => c[0] === 'LiveMatch');
    expect(liveCall).toBeDefined();
    const timeline = liveCall![1].timeline as LiveTimeline;
    // The tie scoreline is byte-identical to the resolved userMatch (no re-roll).
    expect(timeline.tie.homeId).toBe(match.homeId);
    expect(timeline.tie.awayId).toBe(match.awayId);
    expect(timeline.tie.homeGoals).toBe(match.homeGoals);
    expect(timeline.tie.awayGoals).toBe(match.awayGoals);
    // The goal beats match the scoreline total (the texture never changes the score).
    const goalBeats = timeline.beats.filter((b) =>
      ['player-goal', 'teammate-goal', 'goal-conceded'].includes(b.kind),
    );
    expect(goalBeats.length).toBe(match.homeGoals + match.awayGoals);
  });

  it('produces an identical tie scoreline on repeat invocations (deterministic, no re-roll)', () => {
    const clubId = bootCareer();
    const match = userMatchFor(clubId);

    watchLiveLeagueMatch(match);
    const first = ((navigateTo as jest.Mock).mock.calls.find((c) => c[0] === 'LiveMatch')![1]
      .timeline as LiveTimeline).tie;

    (navigateTo as jest.Mock).mockClear();
    bootCareer(); // reset to the same starting snapshot
    watchLiveLeagueMatch(match);
    const second = ((navigateTo as jest.Mock).mock.calls.find((c) => c[0] === 'LiveMatch')![1]
      .timeline as LiveTimeline).tie;

    expect(second).toEqual(first);
  });

  it('does NOT mutate the passed userMatch scoreline (CD-05 — outcome untouched)', () => {
    const clubId = bootCareer();
    const match = userMatchFor(clubId);
    const before = { ...match };

    watchLiveLeagueMatch(match);

    expect(match.homeGoals).toBe(before.homeGoals);
    expect(match.awayGoals).toBe(before.awayGoals);
    expect(match.homeId).toBe(before.homeId);
    expect(match.awayId).toBe(before.awayId);
  });

  it('CR-02: a DRAWN league watch-live match produces NO shootout (beats or summary)', () => {
    const clubId = bootCareer();
    // A level (1-1) league scoreline: drawnKO is true, but a league match is NOT a
    // knockout tie — it must NEVER spawn a penalty shootout.
    const drawnMatch: MatchResultV1T = {
      fixtureId: 'league.NL1.s1.w1',
      season: 1,
      week: 1,
      homeId: clubId,
      awayId: 'club.eredivisie.PSV',
      homeGoals: 1,
      awayGoals: 1,
      playerLine: { playerId: 'p', clubId, minutes: 90, goals: 1, assists: 0, rating: 7.2 },
    };

    watchLiveLeagueMatch(drawnMatch);

    const liveCall = (navigateTo as jest.Mock).mock.calls.find((c) => c[0] === 'LiveMatch');
    expect(liveCall).toBeDefined();
    const timeline = liveCall![1].timeline as LiveTimeline;
    // Drawn → drawnKO is true, but with no shootout context NO shootout is appended.
    expect(timeline.drawnKO).toBe(true);
    expect(timeline.shootout).toBeUndefined();
    const shootoutBeats = timeline.beats.filter(
      (b) => b.kind === 'shootout-kick' || b.kind === 'player-penalty',
    );
    expect(shootoutBeats.length).toBe(0);
  });
});
