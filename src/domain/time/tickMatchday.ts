import type { Rng } from '../rng';
import type { MatchResult, WorldState } from '../entities';
import { resolveMatch } from '../match/oneShotResolver';
import type { SquadMember } from '../match/playerLine';
import { applyResultsToTable } from './leagueTable';

export interface TickResult {
  state: WorldState;
  results: MatchResult[];
}

/**
 * Pattern 2 — the load-bearing deterministic pure-domain tick. Resolves the 9
 * fixtures of the current matchday, applies them to the table, appends to match
 * history, and advances the calendar. No I/O, no Date.now, no Math.random — the
 * SC5 invariant lives here.
 *
 * Consumes `rng.match` (via resolveMatch). The optional `userPlayerId` lets the
 * resolver attribute a player line when the user features in a fixture.
 */
export function tickMatchday(
  state: WorldState,
  rng: Rng,
  userPlayerId: string | null = null,
): TickResult {
  const fixtures = state.calendar.fixturesThisMatchday();
  const squads = state.squads as Record<string, SquadMember[]>;
  const results = fixtures.map((f) => resolveMatch(f, { squads, userPlayerId }, rng.match));
  const newTable = applyResultsToTable(state.table, results);
  const newCalendar = state.calendar.advance();
  return {
    state: {
      ...state,
      calendar: newCalendar,
      table: newTable,
      matchHistory: [...state.matchHistory, ...results],
    },
    results,
  };
}
