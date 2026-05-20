import { Calendar } from '@/domain/time/calendar';
import { emptyTable } from '@/domain/time/leagueTable';
import { createWorld } from '@/domain/world/init';
import type { WorldState } from '@/domain/entities';
import type { Rng } from '@/domain/rng';
import type { WorldStateV1T } from '@/persistence/schema';

/**
 * The (de)serialization seam between the LIVE domain `WorldState` (whose
 * `calendar` is a `Calendar` CLASS instance with `advance()`/`fixturesThisMatchday()`)
 * and the PERSISTED `WorldStateV1` (whose `calendar` is a plain
 * `{season, week, fixtures}` object). 01-04a flagged that 01-04b owns this seam.
 *
 * The store layer is the only place that crosses this boundary: domain ticks
 * operate on the live shape; the careerStore + save envelope hold the plain shape.
 */

/**
 * Rebuild the live `WorldState` from a persisted `WorldStateV1`.
 *
 * Two cases:
 * - The persisted world already carries the expanded fields (squads/calendar/
 *   table/matchHistory) — reconstruct the `Calendar` from the plain object and
 *   reuse the stored squads/table/history verbatim (no RNG, fully deterministic).
 * - The persisted world is the createCareer SEED shape (`{leagueId, clubs}` only,
 *   no squads/calendar) — expand it via `createWorld(rng.world-seeded)` and the
 *   caller inserts the user-player. This is the first-matchday expansion the
 *   01-03b funnel deferred to 01-04b.
 */
export function toLiveWorld(persisted: WorldStateV1T, rng: Rng): WorldState {
  const clubIds = persisted.clubs;

  // Already-expanded persisted world: rebuild the Calendar class, reuse the rest.
  if (persisted.squads && persisted.calendar) {
    const cal = persisted.calendar;
    return {
      leagueId: persisted.leagueId,
      clubs: clubIds,
      squads: persisted.squads,
      calendar: new Calendar(clubIds, cal.season, cal.week, cal.fixtures),
      table: persisted.table ?? emptyTable(clubIds),
      matchHistory: persisted.matchHistory ?? [],
    };
  }

  // Seed shape (createCareer) — expand to a full live world. Squads come from the
  // injected Rng so the expansion is deterministic and resumes the same stream.
  return createWorld({ leagueId: persisted.leagueId, rng });
}

/** Flatten the live `WorldState` to the persisted `WorldStateV1` (plain calendar). */
export function toPersistedWorld(live: WorldState): WorldStateV1T {
  return {
    leagueId: live.leagueId,
    clubs: live.clubs,
    squads: live.squads,
    calendar: {
      season: live.calendar.season,
      week: live.calendar.week,
      fixtures: live.calendar.allFixtures,
    },
    table: live.table,
    matchHistory: live.matchHistory,
  };
}
