import type { Rng } from '../rng';
import type { LeagueState, MatchResult } from '../entities';
import { resolveMatch } from '../match/oneShotResolver';
import type { SquadMember } from '../match/playerLine';
import { applyResultsToTable, emptyTable } from './leagueTable';

export interface TickResult {
  /** The updated league (calendar advanced, table updated). */
  league: LeagueState;
  results: MatchResult[];
}

/**
 * Pattern 2 — the load-bearing deterministic pure-domain matchday tick, now
 * scoped to a SINGLE league (02-01 multi-league generalization). Resolves the
 * current matchday's fixtures for one LeagueState, applies them to that league's
 * table, and advances that league's calendar. No I/O, no Date.now, no
 * Math.random — the SC5 invariant lives here.
 *
 * The caller (tickSeason / advanceMatchday) is responsible for folding any
 * player-relevant result into the WORLD-level matchHistory (D-35) — match
 * history is no longer stored per-league.
 *
 * Consumes `rng.match` (via resolveMatch). The optional `userPlayerId` lets the
 * resolver attribute a player line when the user features in a fixture.
 *
 * Season-boundary table reset (season-table-no-reset fix): the calendar rolls
 * to {season N+1, week 1} on the LAST matchday of season N, but the table must
 * stay populated on that tick so the season-summary reads (table winner, league
 * champion, club-evolution finish positions, the EOS screen) see the COMPLETED
 * standings. We therefore zero the table at the START of the new season — the
 * first matchday played with the calendar already at week 1 while the table
 * still carries the prior season's totals — BEFORE applying this matchday's
 * results. This is additive (a single-season run never triggers it) and adds no
 * RNG draws, so determinism + golden fixtures are preserved.
 */
export function tickMatchday(
  league: LeagueState,
  rng: Rng,
  userPlayerId: string | null = null,
): TickResult {
  const fixtures = league.calendar.fixturesThisMatchday();
  const squads = league.squads as Record<string, SquadMember[]>;
  const results = fixtures.map((f) => resolveMatch(f, { squads, userPlayerId }, rng.match));

  // New-season reset: at week 1 with carried-over standings (played > 0), the
  // table belongs to the season that just ended — zero it before this season's
  // first matchday accumulates onto it.
  const isNewSeasonStart =
    league.calendar.week === 1 && league.table.rows.some((r) => r.played > 0);
  const baseTable = isNewSeasonStart ? emptyTable(league.clubs) : league.table;

  const newTable = applyResultsToTable(baseTable, results);
  const newCalendar = league.calendar.advance();
  return {
    league: {
      ...league,
      calendar: newCalendar,
      table: newTable,
    },
    results,
  };
}
