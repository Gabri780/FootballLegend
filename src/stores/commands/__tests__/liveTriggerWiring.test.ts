import { useCareerStore } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { evaluateIntlWindow, acceptCallup } from '@/stores/commands/intlWindow';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { resolveContinental } from '@/domain/competitions/continental';
import { playerLiveTie } from '@/domain/competitions/liveTrigger';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import { navigateTo } from '@/platform/navigationRef';

jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * 05-01 Task 3 wired-path integration (CAR-03 / CAR-04). Proves the ACTUAL command
 * path: acceptCallup resolves the continental cup at the single canonical site,
 * then — if the player's club reaches a qualifying KO (R16+) and the player is fit
 * (D-04) — routes the SAME resolved tie through the live presentation instead of
 * the aggregate TournamentSummary, WITHOUT altering the aggregate outcome (SC5).
 */

const CLUB_ID = 'club.eredivisie.AJX';

/**
 * Boot a career with an ELITE player + club so the club is a near-certain
 * continental entrant. Returns the navigate-mock + the seed for re-resolution.
 */
function bootElite(seed: string, opts: { injured?: boolean } = {}): string {
  const rng = new Rng(seed);
  const league = loadLeague('league.NL1');
  const clubId = league.clubs.find((c) => c.id === CLUB_ID)?.id ?? league.clubs[0].id;
  const player = generatePlayer({
    seed,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.NL',
    clubId,
    rawName: 'Live Tester',
    rng,
  });
  player.ovr = 92;
  player.minutesPlayed = 3060;
  let world = createWorld({ rng });
  world = insertPlayerIntoSquad(world, player, clubId);

  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
  useCareerStore.getState().commitCareer({
    seed,
    player,
    world: toPersistedWorld(world),
    rngState: rng.snapshot(),
  });
  useCareerStore.getState().setCurrentDate({ season: 1, week: 1 });
  useWorldStore.getState().setWorld(world);

  if (opts.injured) {
    const life = useCareerStore.getState().life;
    if (life) {
      useCareerStore.getState().setLife({
        ...life,
        health: {
          ...life.health,
          injury: { severity: 'minor', recoveryMatchdaysRemaining: 4, lasting: false },
        },
      });
    }
  }
  return clubId;
}

beforeEach(() => {
  (navigateTo as jest.Mock).mockClear();
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

/** Resolve the continental cup the way acceptCallup will (rng.cont from snapshot). */
function expectedContinental(seed: string, clubId: string) {
  // Re-run the EXACT acceptCallup sequence up to the continental resolve so the
  // rng.cont stream is positioned identically: acceptCallup draws rng.callup (in
  // evaluateIntlWindow), rng.intl (qualifiers + the worldCup), then rng.cont.
  // The continental resolve depends ONLY on rng.cont (its own named stream), so a
  // fresh Rng(seed).cont reproduces the same continental bracket byte-for-byte.
  const rng = new Rng(seed);
  const live = useWorldStore.getState().live!;
  const continental = resolveContinental(live, 1, rng.cont);
  const tie = playerLiveTie(continental, clubId, 'continental');
  return { continental, tie };
}

describe('live-trigger wiring (CAR-03 / CAR-04)', () => {
  it('a fit player whose club reaches a continental R16+ tie routes to LiveMatch (champion unchanged)', () => {
    // Search a handful of seeds for one where the elite club reaches a qualifying KO.
    let chosen: { seed: string; clubId: string } | null = null;
    for (let i = 0; i < 40 && !chosen; i++) {
      const seed = `live-r16-${i}`;
      const clubId = bootElite(seed);
      const { tie } = expectedContinental(seed, clubId);
      if (tie) chosen = { seed, clubId };
    }
    expect(chosen).not.toBeNull();
    if (!chosen) return;

    const clubId = bootElite(chosen.seed);
    const { continental, tie } = expectedContinental(chosen.seed, clubId);
    expect(tie).not.toBeNull();

    evaluateIntlWindow(['worldCup']);
    acceptCallup();

    // Routed to the live screen, NOT the aggregate summary.
    const calledLive = (navigateTo as jest.Mock).mock.calls.some((c) => c[0] === 'LiveMatch');
    const calledSummary = (navigateTo as jest.Mock).mock.calls.some((c) => c[0] === 'TournamentSummary');
    expect(calledLive).toBe(true);
    expect(calledSummary).toBe(false);

    // The aggregate continental champion is UNCHANGED vs the no-live re-resolution.
    const stored = useCareerStore.getState().world!.competitions['continental.s1'] as typeof continental;
    expect(stored.champion).toBe(continental.champion);
  });

  it('an INJURED player whose club reaches a qualifying KO falls through to TournamentSummary (D-04)', () => {
    // Find a seed where the club qualifies for a KO, then boot it injured.
    let chosen: string | null = null;
    for (let i = 0; i < 40 && !chosen; i++) {
      const seed = `live-injured-${i}`;
      const clubId = bootElite(seed);
      const { tie } = expectedContinental(seed, clubId);
      if (tie) chosen = seed;
    }
    expect(chosen).not.toBeNull();
    if (!chosen) return;

    bootElite(chosen, { injured: true });
    evaluateIntlWindow(['worldCup']);
    acceptCallup();

    const calledLive = (navigateTo as jest.Mock).mock.calls.some((c) => c[0] === 'LiveMatch');
    const calledSummary = (navigateTo as jest.Mock).mock.calls.some((c) => c[0] === 'TournamentSummary');
    expect(calledLive).toBe(false);
    expect(calledSummary).toBe(true);
  });

  it('the synthesized PlayerLineV1 is persisted into the season stats + matchHistory', () => {
    let chosen: string | null = null;
    for (let i = 0; i < 40 && !chosen; i++) {
      const seed = `live-persist-${i}`;
      const clubId = bootElite(seed);
      const { tie } = expectedContinental(seed, clubId);
      if (tie) chosen = seed;
    }
    expect(chosen).not.toBeNull();
    if (!chosen) return;

    bootElite(chosen);
    evaluateIntlWindow(['worldCup']);
    acceptCallup();

    // The synthesized line folded into the season-stats tally (the league seam).
    const stats = useCareerStore.getState().playerSeasonStats;
    expect(stats.appearances).toBeGreaterThan(0);
    expect(stats.ratings.length).toBeGreaterThan(0);
    // And appended to the live world's matchHistory (→ player_match SQLite flush).
    const history = useWorldStore.getState().live!.matchHistory;
    expect(history.some((m) => m.fixtureId.startsWith('continental.s1.'))).toBe(true);
  });
});
