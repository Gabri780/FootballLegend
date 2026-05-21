import { useCareerStore } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { evaluateIntlWindow, acceptCallup, declineCallup } from '@/stores/commands/intlWindow';
import { flushCareerSave } from '@/persistence/careerSaveWriter';
import { hydrateFromSave, defaultSaveStore } from '@/persistence/hydrate';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { tickSeason } from '@/domain/time/tickSeason';
import { SIX_LEAGUE_IDS } from '@/domain/world/leagues';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import { canonicalize } from '@/persistence/checksum';

jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * 02-03 wired-path integration (CAR-09 / WORLD-03 / WORLD-01). Proves the ACTUAL
 * command path the app drives: evaluateIntlWindow rolls a call-up (rng.callup);
 * acceptCallup runs qualifiers + a summer tournament + the continental cup,
 * stores the bracket trees on world.competitions, and resumes byte-identically
 * after a save round-trip.
 */

const CLUB_ID = 'club.eredivisie.AJX';

function bootCareer(seed: string, season = 1): void {
  const rng = new Rng(seed);
  const league = loadLeague('league.NL1');
  const clubId = league.clubs.find((c) => c.id === CLUB_ID)?.id ?? league.clubs[0].id;
  const player = generatePlayer({
    seed,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.NL',
    clubId,
    rawName: 'Intl Tester',
    rng,
  });
  // Elite, full-minutes player → near-certain call-up.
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
  // currentDate.season governs which competition season the run records.
  useCareerStore.getState().setCurrentDate({ season, week: 1 });
  useWorldStore.getState().setWorld(world);
}

beforeEach(async () => {
  await defaultSaveStore.clear();
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

describe('international window wired path (CAR-09 / WORLD-03)', () => {
  it('an elite player is called up at an active window (D-20 decision raised)', () => {
    bootCareer('intl-call', 1);
    // Season 1 summer hosts the World Cup (worldClock phase 0).
    const raised = evaluateIntlWindow(['worldCup']);
    expect(raised).toBe(true);
    const pending = useCareerStore.getState().pendingCallup;
    expect(pending).not.toBeNull();
    expect(pending!.nationId).toBe('country.NL');
    expect(pending!.tournaments).toEqual(['worldCup']);
  });

  it('accepting runs qualifiers + the summer tournament + the continental cup and stores the trees', () => {
    bootCareer('intl-accept', 1);
    evaluateIntlWindow(['worldCup']);
    acceptCallup();

    const summary = useCareerStore.getState().lastTournamentSummary;
    expect(summary).not.toBeNull();
    expect(summary!.qualifier).not.toBeNull();
    expect(summary!.qualifier!.appearances).toBeGreaterThan(0);
    expect(summary!.tournament).not.toBeNull();
    expect(summary!.tournament!.kind).toBe('worldCup');
    expect(summary!.continentalChampion).not.toBeNull();

    // Bracket trees stored on world.competitions (D-23 — Phase-5 reuse).
    const comps = useCareerStore.getState().world!.competitions;
    expect(Object.keys(comps).some((k) => k.startsWith('worldCup.s'))).toBe(true);
    expect(Object.keys(comps).some((k) => k.startsWith('continental.s'))).toBe(true);

    // The pending decision cleared on resolve.
    expect(useCareerStore.getState().pendingCallup).toBeNull();
  });

  it('declining clears the decision and runs no international tournament for the player', () => {
    bootCareer('intl-decline', 1);
    evaluateIntlWindow(['worldCup']);
    declineCallup();
    expect(useCareerStore.getState().pendingCallup).toBeNull();
    expect(useCareerStore.getState().lastTournamentSummary).toBeNull();
  });

  it('persists and resumes byte-identically after a save round-trip', async () => {
    bootCareer('intl-roundtrip', 1);
    evaluateIntlWindow(['worldCup']);
    acceptCallup();
    await flushCareerSave();

    const playerBefore = useCareerStore.getState().player;
    const competitionsBefore = canonicalize(useCareerStore.getState().world!.competitions);

    // Simulate process death + boot.
    useCareerStore.getState().clearAll();
    useWorldStore.getState().clear();
    const result = await hydrateFromSave();
    expect(result.fresh).toBe(false);
    if (!result.fresh) {
      useCareerStore.getState().rehydrateFromPayload(result.payload);
    }

    expect(useCareerStore.getState().player).toEqual(playerBefore);
    // The stored bracket trees survived the round-trip byte-identically.
    expect(canonicalize(useCareerStore.getState().world!.competitions)).toEqual(competitionsBefore);
  });
});

describe('tickSeason domestic cups + batched internationals (WORLD-01 / D-26)', () => {
  it('records a domestic-cup champion for each of the 6 modeled leagues each season', () => {
    const rng = new Rng('tick-season-cups');
    const league = loadLeague('league.NL1');
    const player = generatePlayer({
      seed: 'tick-season-cups',
      position: 'ST',
      specialty: 'Finisher',
      countryId: 'country.NL',
      clubId: league.clubs[0].id,
      rawName: 'Tick Tester',
      rng,
    });
    let world = createWorld({ rng });
    world = insertPlayerIntoSquad(world, player, league.clubs[0].id);

    const result = tickSeason(world, player, rng);
    const champions = result.summary.domesticCupChampions;
    expect(Object.keys(champions).sort()).toEqual([...SIX_LEAGUE_IDS].sort());
    // Every champion is one of that league's own clubs.
    for (const lid of SIX_LEAGUE_IDS) {
      expect(world.leagues[lid].clubs).toContain(champions[lid]);
    }
    // The bracket trees are stored on the world's competitions (D-23).
    for (const lid of SIX_LEAGUE_IDS) {
      const key = Object.keys(result.state.competitions).find((k) =>
        k.startsWith(`domesticCup.${lid}.`),
      );
      expect(key).toBeDefined();
    }
  });

  it('running the same seed twice yields identical domestic-cup champions for all 6 leagues', () => {
    const run = (): Record<string, string> => {
      const rng = new Rng('cup-determinism');
      const league = loadLeague('league.NL1');
      const player = generatePlayer({
        seed: 'cup-determinism',
        position: 'ST',
        specialty: 'Finisher',
        countryId: 'country.NL',
        clubId: league.clubs[0].id,
        rawName: 'Det Tester',
        rng,
      });
      let world = createWorld({ rng });
      world = insertPlayerIntoSquad(world, player, league.clubs[0].id);
      return tickSeason(world, player, rng).summary.domesticCupChampions;
    };
    expect(run()).toEqual(run());
  });

  it('emits an intl-window event + a summer-tournament event on a World Cup season', () => {
    const rng = new Rng('events-test');
    const league = loadLeague('league.NL1');
    const player = generatePlayer({
      seed: 'events-test',
      position: 'ST',
      specialty: 'Finisher',
      countryId: 'country.NL',
      clubId: league.clubs[0].id,
      rawName: 'Events Tester',
      rng,
    });
    let world = createWorld({ rng });
    world = insertPlayerIntoSquad(world, player, league.clubs[0].id);

    const result = tickSeason(world, player, rng);
    const kinds = result.summary.events.map((e) => e.kind);
    expect(kinds).toContain('intl-window');
    // Season 1's summer is the World Cup (worldClock phase 0).
    expect(kinds).toContain('summer-tournament');
  });
});
