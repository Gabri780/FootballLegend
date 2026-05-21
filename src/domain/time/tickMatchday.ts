import type { Rng } from '../rng';
import type { LeagueState, MatchResult } from '../entities';
import { resolveMatch } from '../match/oneShotResolver';
import type { SquadMember } from '../match/playerLine';
import { applyResultsToTable } from './leagueTable';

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
 */
export function tickMatchday(
  league: LeagueState,
  rng: Rng,
  userPlayerId: string | null = null,
): TickResult {
  const fixtures = league.calendar.fixturesThisMatchday();
  const squads = league.squads as Record<string, SquadMember[]>;
  const results = fixtures.map((f) => resolveMatch(f, { squads, userPlayerId }, rng.match));
  const newTable = applyResultsToTable(league.table, results);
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
