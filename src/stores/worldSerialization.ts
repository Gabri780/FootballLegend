import { Calendar } from '@/domain/time/calendar';
import { emptyTable } from '@/domain/time/leagueTable';
import { createWorld } from '@/domain/world/init';
import type { LeagueState, WorldState } from '@/domain/entities';
import type { Rng } from '@/domain/rng';
import type { WorldStateV2T } from '@/persistence/schema';

/**
 * The (de)serialization seam between the LIVE multi-league domain `WorldState`
 * (whose per-league `calendar` is a `Calendar` CLASS instance with
 * `advance()`/`fixturesThisMatchday()`) and the PERSISTED `WorldStateV2` (whose
 * per-league `calendar` is a plain `{season, week, fixtures}` object). 02-01
 * generalized this from the single-league seam.
 *
 * The store layer is the only place that crosses this boundary: domain ticks
 * operate on the live shape; the careerStore + save envelope hold the plain shape.
 */

/**
 * Rebuild the live multi-league `WorldState` from a persisted `WorldStateV2`.
 *
 * Two cases:
 * - The persisted world carries league season state (squads/calendar) —
 *   reconstruct each `Calendar` from the plain object and reuse the stored
 *   squads/table verbatim (no RNG, fully deterministic).
 * - The persisted world has no populated leagues (a freshly-created career that
 *   only stored seed pointers) — expand it via `createWorld(rng)` so the 6-league
 *   world + ROW pool exist; the caller inserts the user-player.
 */
export function toLiveWorld(persisted: WorldStateV2T, rng: Rng): WorldState {
  const leagueIds = Object.keys(persisted.leagues);
  const anyPopulated = leagueIds.some((id) => {
    const l = persisted.leagues[id];
    return l.squads && Object.keys(l.squads).length > 0;
  });

  if (!anyPopulated) {
    // Seed shape — expand to a full live world deterministically from the Rng.
    return createWorld({ rng });
  }

  const leagues: Record<string, LeagueState> = {};
  for (const id of leagueIds) {
    const l = persisted.leagues[id];
    const clubIds = l.clubs;
    leagues[id] = {
      leagueId: l.leagueId,
      clubs: clubIds,
      squads: l.squads,
      calendar: new Calendar(clubIds, l.calendar.season, l.calendar.week, l.calendar.fixtures),
      table: l.table ?? emptyTable(clubIds),
    };
  }

  return {
    leagues,
    row: persisted.row,
    competitions: persisted.competitions,
    namedStars: persisted.namedStars,
    clubOveralls: persisted.clubOveralls,
    seasonAwards: persisted.seasonAwards ?? [],
    matchHistory: persisted.matchHistory ?? [],
  };
}

/** Flatten the live multi-league `WorldState` to the persisted `WorldStateV2`. */
export function toPersistedWorld(live: WorldState): WorldStateV2T {
  const leagues: WorldStateV2T['leagues'] = {};
  for (const [id, l] of Object.entries(live.leagues)) {
    leagues[id] = {
      leagueId: l.leagueId,
      clubs: l.clubs,
      squads: l.squads,
      calendar: {
        season: l.calendar.season,
        week: l.calendar.week,
        fixtures: l.calendar.allFixtures,
      },
      table: l.table,
    };
  }
  return {
    leagues,
    row: live.row,
    competitions: live.competitions,
    namedStars: live.namedStars,
    clubOveralls: live.clubOveralls,
    seasonAwards: live.seasonAwards,
    matchHistory: live.matchHistory,
  };
}
