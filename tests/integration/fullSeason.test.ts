import { Rng } from '@/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { tickMatchday } from '@/domain/time/tickMatchday';
import { MATCHDAYS_PER_SEASON } from '@/domain/time/calendar';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import type { WorldState } from '@/domain/entities';

/**
 * CAR-02 — full-season integration. Boots a world + a generated user-player,
 * advances all 34 matchdays via tickMatchday (the exact path advanceMatchday
 * drives), and asserts the season completes: calendar rolls to {season 2, week 1},
 * 306 fixtures resolved, the table is complete (18 rows, 34 games each), and the
 * user-player accrued a plausible season stat line.
 */
describe('full season integration (CAR-02)', () => {
  function bootCareer(seed: string): { state: WorldState; playerId: string } {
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
    let state = createWorld({ leagueId: 'NL1', rng });
    state = insertPlayerIntoSquad(state, player, clubId);
    return { state, playerId: player.id };
  }

  it('advances 34 matchdays and rolls into season 2 with 306 fixtures resolved', () => {
    const rng = new Rng('integration-seed');
    const { state: initial, playerId } = bootCareer('integration-seed');

    let state = initial;
    let resolvedCount = 0;
    let appearances = 0;
    let goals = 0;

    for (let md = 0; md < MATCHDAYS_PER_SEASON; md++) {
      expect(state.calendar.week).toBe(md + 1);
      expect(state.calendar.season).toBe(1);
      const tick = tickMatchday(state, rng, playerId);
      resolvedCount += tick.results.length;
      for (const r of tick.results) {
        if (r.playerLine && r.playerLine.playerId === playerId) {
          appearances++;
          goals += r.playerLine.goals;
        }
      }
      state = tick.state;
    }

    // 34 matchdays × 9 fixtures = 306.
    expect(resolvedCount).toBe(306);
    expect(state.matchHistory).toHaveLength(306);

    // Calendar rolled over to the next season.
    expect(state.calendar.season).toBe(2);
    expect(state.calendar.week).toBe(1);

    // Table is complete: 18 rows, every club played all 34 games.
    expect(state.table.rows).toHaveLength(18);
    for (const row of state.table.rows) {
      expect(row.played).toBe(34);
    }

    // The user-player featured in their club's 34 matches.
    expect(appearances).toBe(34);
    expect(goals).toBeGreaterThanOrEqual(0);
  });

  it('is deterministic — two identically-seeded full seasons produce identical tables', () => {
    function runSeason(seed: string): string {
      const rng = new Rng(seed);
      const { state: initial, playerId } = bootCareer(seed);
      let state = initial;
      for (let md = 0; md < MATCHDAYS_PER_SEASON; md++) {
        state = tickMatchday(state, rng, playerId).state;
      }
      return JSON.stringify(state.table.rows);
    }

    expect(runSeason('golden-seed')).toEqual(runSeason('golden-seed'));
  });
});
