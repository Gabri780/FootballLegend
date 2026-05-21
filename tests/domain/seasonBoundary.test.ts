import { Calendar } from '@/domain/time/calendar';
import { Rng } from '@/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { tickMatchday } from '@/domain/time/tickMatchday';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import type { LeagueState, WorldState } from '@/domain/entities';

const CLUBS = [
  'AJX', 'PSV', 'FEY', 'AZA', 'UTR', 'TWE', 'HEE', 'SPA', 'NEC',
  'GAE', 'FOR', 'PEC', 'HER', 'NAC', 'TEL', 'GRO', 'EXC', 'VOL',
];

describe('Calendar.advance — season boundary', () => {
  it('test 3: advancing within a season increments week', () => {
    const cal = new Calendar(CLUBS, 1, 1);
    const next = cal.advance();
    expect(next.currentDate).toEqual({ season: 1, week: 2 });
  });

  it('test 3: advancing at week 34 rolls over to {season: N+1, week: 1}', () => {
    let cal = new Calendar(CLUBS, 3, 34);
    expect(cal.currentDate).toEqual({ season: 3, week: 34 });
    cal = cal.advance();
    expect(cal.currentDate).toEqual({ season: 4, week: 1 });
  });

  it('the new season has a fresh full 306-fixture calendar', () => {
    const cal = new Calendar(CLUBS, 1, 34).advance();
    expect(cal.allFixtures).toHaveLength(306);
    expect(cal.allFixtures.every((f) => f.season === 2)).toBe(true);
  });

  it('advancing 34 times from week 1 lands at the next season week 1', () => {
    let cal = new Calendar(CLUBS, 1, 1);
    for (let i = 0; i < 34; i++) cal = cal.advance();
    expect(cal.currentDate).toEqual({ season: 2, week: 1 });
  });
});

/**
 * Regression (season-table-no-reset): the league TABLE must reset to zero when a
 * new season begins. Before the fix the table accumulated across seasons — points,
 * W/D/L, GF/GA and played carried over from the prior season instead of resetting.
 */
describe('league table — season-boundary reset (season-table-no-reset)', () => {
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

  it('zeroes every club row once the new season plays its first matchday', () => {
    const rng = new Rng('reset-seed');
    const { world, playerId } = bootCareer('reset-seed');

    let nl1: LeagueState = world.leagues.NL1;
    const matchdays = nl1.calendar.matchdaysPerSeason;

    // Tick the full season — calendar rolls to {season 2, week 1} at the end.
    for (let md = 0; md < matchdays; md++) {
      nl1 = tickMatchday(nl1, rng, playerId).league;
    }

    // The COMPLETED season-1 table is intact at the boundary (summary reads it).
    expect(nl1.calendar.season).toBe(2);
    expect(nl1.calendar.week).toBe(1);
    expect(nl1.table.rows.every((r) => r.played === 34)).toBe(true);
    const carriedPoints = nl1.table.rows.reduce((s, r) => s + r.points, 0);
    expect(carriedPoints).toBeGreaterThan(0);

    // Play the FIRST matchday of season 2: the table must have reset, so every
    // club has played at most 1 game and totals start from zero (not carried).
    nl1 = tickMatchday(nl1, rng, playerId).league;
    expect(nl1.calendar.season).toBe(2);
    expect(nl1.calendar.week).toBe(2);
    for (const row of nl1.table.rows) {
      expect(row.played).toBeLessThanOrEqual(1);
      // A club that played this matchday has played exactly 1; an idle club 0.
      expect(row.won + row.drawn + row.lost).toBe(row.played);
      expect(row.points).toBeLessThanOrEqual(3);
    }
    // No club can show season-1's accumulated points anymore.
    expect(nl1.table.rows.every((r) => r.points <= 3)).toBe(true);
  });

  it('a full second season ends with played=34 again (not 68)', () => {
    const rng = new Rng('two-season-seed');
    const { world, playerId } = bootCareer('two-season-seed');

    let nl1: LeagueState = world.leagues.NL1;
    const matchdays = nl1.calendar.matchdaysPerSeason;

    // Two full seasons back-to-back.
    for (let s = 0; s < 2; s++) {
      for (let md = 0; md < matchdays; md++) {
        nl1 = tickMatchday(nl1, rng, playerId).league;
      }
    }

    expect(nl1.calendar.season).toBe(3);
    expect(nl1.calendar.week).toBe(1);
    // Season 2's completed table — every club played exactly 34, NOT 68.
    for (const row of nl1.table.rows) {
      expect(row.played).toBe(34);
    }
  });
});
