import { Rng } from '@/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { tickSeason } from '@/domain/time/tickSeason';
import { matchdaysFor } from '@/domain/time/calendar';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { SIX_LEAGUE_IDS } from '@/domain/world/leagues';

/**
 * WORLD-01 (02-01) — multi-league world generalization.
 */
describe('createWorld — 6 modeled leagues + ROW (WORLD-01)', () => {
  function build() {
    const rng = new Rng('multi-league-seed');
    return createWorld({ rng });
  }

  it('builds a world with exactly the 6 modeled league keys', () => {
    const world = build();
    expect(Object.keys(world.leagues).sort()).toEqual([...SIX_LEAGUE_IDS].sort());
  });

  it('each league calendar has N*(N-1) fixtures (double round-robin) for its even N', () => {
    const world = build();
    for (const leagueId of SIX_LEAGUE_IDS) {
      const league = world.leagues[leagueId];
      const n = league.clubs.length;
      expect(n % 2).toBe(0); // even rosters (Pitfall 3)
      expect(league.calendar.allFixtures.length).toBe(n * (n - 1));
    }
  });

  it('per-league matchday count derives from club count as (N-1)*2', () => {
    const world = build();
    for (const leagueId of SIX_LEAGUE_IDS) {
      const league = world.leagues[leagueId];
      const n = league.clubs.length;
      expect(league.calendar.matchdaysPerSeason).toBe((n - 1) * 2);
      expect(matchdaysFor(n)).toBe((n - 1) * 2);
    }
    // A 20-club league → 38 matchdays; an 18-club league → 34.
    expect(matchdaysFor(20)).toBe(38);
    expect(matchdaysFor(18)).toBe(34);
  });

  it('exposes the per-league clubs pool the 02-03 domestic cup draws from (D-13)', () => {
    const world = build();
    for (const leagueId of SIX_LEAGUE_IDS) {
      const league = world.leagues[leagueId];
      // The clubs list is non-empty and matches the squad keys (the cup entrants).
      expect(league.clubs.length).toBeGreaterThan(0);
      expect(Object.keys(league.squads).sort()).toEqual([...league.clubs].sort());
    }
  });

  it('produces a ROW pool with tier/overall entries and NO calendar/table/squads (D-14)', () => {
    const world = build();
    expect(world.row.clubs.length).toBeGreaterThan(0);
    for (const c of world.row.clubs) {
      expect(typeof c.id).toBe('string');
      expect(typeof c.tier).toBe('number');
      expect(typeof c.overall).toBe('number');
      // No table/calendar/squads fields on a ROW club.
      expect((c as Record<string, unknown>).calendar).toBeUndefined();
      expect((c as Record<string, unknown>).table).toBeUndefined();
      expect((c as Record<string, unknown>).squads).toBeUndefined();
    }
  });

  it('is deterministic — two identically-seeded worlds are byte-identical', () => {
    const a = createWorld({ rng: new Rng('det') });
    const b = createWorld({ rng: new Rng('det') });
    // Compare a serializable projection (Calendar instances stringify by fields).
    const project = (w: ReturnType<typeof build>) =>
      JSON.stringify({
        leagues: Object.fromEntries(
          Object.entries(w.leagues).map(([id, l]) => [
            id,
            { clubs: l.clubs, squads: l.squads, fixtures: l.calendar.allFixtures },
          ]),
        ),
        row: w.row,
      });
    expect(project(a)).toEqual(project(b));
  });
});

describe('tickSeason — loops every modeled league + emits squad-role minutes (D-19)', () => {
  function bootPlayerInNl1(seed: string) {
    const rng = new Rng(seed);
    const clubId = 'club.eredivisie.AJX';
    const player = generatePlayer({
      seed,
      position: 'ST',
      specialty: 'Finisher',
      countryId: 'country.NL',
      clubId,
      rawName: 'Multi Tester',
      rng,
    });
    let world = createWorld({ rng });
    world = insertPlayerIntoSquad(world, player, clubId);
    return { world, player, rng };
  }

  it('returns a per-league table for every modeled league', () => {
    const { world, player, rng } = bootPlayerInNl1('tick-tables');
    const result = tickSeason(world, player, rng);
    expect(Object.keys(result.summary.leagueTables).sort()).toEqual([...SIX_LEAGUE_IDS].sort());
    for (const leagueId of SIX_LEAGUE_IDS) {
      const rows = result.summary.leagueTables[leagueId].rows;
      // Each league's table has one row per club.
      expect(rows.length).toBe(world.leagues[leagueId].clubs.length);
    }
  });

  it('writes minutesPlayed on the player season stats from the squad role', () => {
    const { world, player, rng } = bootPlayerInNl1('tick-minutes');
    const result = tickSeason(world, player, rng);
    const stats = result.summary.playerSeasonStats;
    expect(['starter', 'rotation', 'benchwarmer']).toContain(stats.squadRole);
    expect(stats.minutesPlayed).toBeGreaterThan(0);
    // The minutes signal also lands on the returned player record.
    expect(result.player.minutesPlayed).toBe(stats.minutesPlayed);
  });

  it('each league ticks its own matchday count (NL1 = 34, every club played 34)', () => {
    const { world, player, rng } = bootPlayerInNl1('tick-counts');
    const result = tickSeason(world, player, rng);
    const nl1 = result.state.leagues.NL1;
    expect(nl1.calendar.season).toBe(2); // rolled over
    for (const row of nl1.table.rows) {
      expect(row.played).toBe(34);
    }
  });

  it('is deterministic — two identically-seeded season ticks match', () => {
    const a = bootPlayerInNl1('tick-det');
    const resultA = tickSeason(a.world, a.player, a.rng);
    const b = bootPlayerInNl1('tick-det');
    const resultB = tickSeason(b.world, b.player, b.rng);
    expect(JSON.stringify(resultA.summary.leagueTables)).toEqual(
      JSON.stringify(resultB.summary.leagueTables),
    );
    expect(resultA.player).toEqual(resultB.player);
  });
});
