import { Rng } from '@/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { tickMatchday } from '@/domain/time/tickMatchday';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import type { LeagueState, WorldState } from '@/domain/entities';

/**
 * CAR-02 — full-season integration (02-01: scoped to the player's NL1 league
 * within the multi-league world). Boots a world + a generated user-player,
 * advances all 34 NL1 matchdays via tickMatchday (the exact path advanceMatchday
 * drives), and asserts the season completes: calendar rolls to {season 2, week 1},
 * 306 fixtures resolved, the table is complete (18 rows, 34 games each), and the
 * user-player accrued a plausible season stat line.
 */
describe('full season integration (CAR-02)', () => {
  function bootCareer(seed: string): { world: WorldState; playerId: string } {
    const rng = new Rng(seed);
    const league = loadLeague('league.NL1');
    const clubId = league.clubs[0].id;
    const player = generatePlayer({
      seed,
      position: 'ST',
      specialty: 'Finisher',
      countryId: 'country.BR',
      clubId,
      rawName: 'Test Striker',
      rng,
    });
    let world = createWorld({ rng });
    world = insertPlayerIntoSquad(world, player, clubId);
    return { world, playerId: player.id };
  }

  it('advances 34 matchdays and rolls into season 2 with 306 fixtures resolved', () => {
    const rng = new Rng('integration-seed');
    const { world, playerId } = bootCareer('integration-seed');

    let nl1: LeagueState = world.leagues.NL1;
    let resolvedCount = 0;
    let appearances = 0;
    let goals = 0;

    const matchdays = nl1.calendar.matchdaysPerSeason;
    for (let md = 0; md < matchdays; md++) {
      expect(nl1.calendar.week).toBe(md + 1);
      expect(nl1.calendar.season).toBe(1);
      const tick = tickMatchday(nl1, rng, playerId);
      resolvedCount += tick.results.length;
      for (const r of tick.results) {
        if (r.playerLine && r.playerLine.playerId === playerId) {
          appearances++;
          goals += r.playerLine.goals;
        }
      }
      nl1 = tick.league;
    }

    // 34 matchdays × 9 fixtures = 306.
    expect(matchdays).toBe(34);
    expect(resolvedCount).toBe(306);

    // Calendar rolled over to the next season.
    expect(nl1.calendar.season).toBe(2);
    expect(nl1.calendar.week).toBe(1);

    // Table is complete: 18 rows, every club played all 34 games.
    expect(nl1.table.rows).toHaveLength(18);
    for (const row of nl1.table.rows) {
      expect(row.played).toBe(34);
    }

    // The user-player featured in their club's 34 matches.
    expect(appearances).toBe(34);
    expect(goals).toBeGreaterThanOrEqual(0);
  });

  it('is deterministic — two identically-seeded full seasons produce identical tables', () => {
    function runSeason(seed: string): string {
      const rng = new Rng(seed);
      const { world, playerId } = bootCareer(seed);
      let nl1 = world.leagues.NL1;
      const matchdays = nl1.calendar.matchdaysPerSeason;
      for (let md = 0; md < matchdays; md++) {
        nl1 = tickMatchday(nl1, rng, playerId).league;
      }
      return JSON.stringify(nl1.table.rows);
    }

    expect(runSeason('golden-seed')).toEqual(runSeason('golden-seed'));
  });
});
