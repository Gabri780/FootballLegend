import type { Migration } from './index';

/**
 * 002_world_v2 (02-01) — forward-only v1 -> v2 world migration (WORLD-01 / T-02-01).
 *
 * The v1 payload carries a single-league world:
 *   world = { leagueId: 'NL1', clubs, squads?, calendar?, table?, matchHistory?, tableState? }
 *
 * v2 wraps that single league into the multi-league `leagues` record and adds the
 * empty world scaffolds (row / competitions / namedStars / clubOveralls). The
 * 5 new Big-5 leagues are NOT backfilled here — a v1 save is a continuing NL1
 * career; createWorld builds the full 6-league world for NEW careers. `tableState`
 * is dropped. `minutesPlayed` is defaulted to 0 on the migrated player (D-19).
 *
 * Output validates against SaveEnvelopeV2 (asserted in migrate_v1_v2.test.ts).
 */

interface V1World {
  leagueId: string;
  clubs: string[];
  squads?: Record<string, unknown[]>;
  calendar?: { season: number; week: number; fixtures: unknown[] };
  table?: { rows: unknown[] };
  matchHistory?: unknown[];
  tableState?: unknown;
}

interface V1Payload {
  rngSeed: string;
  rngState: unknown;
  player: Record<string, unknown>;
  world: V1World;
  careerLog: unknown[];
  currentDate: { season: number; week: number };
}

export const migration002WorldV2: Migration<unknown, unknown> = {
  from: 1,
  to: 2,
  run: (payload) => {
    const p = payload as V1Payload;
    const w = p.world;
    const id = w.leagueId;

    // Wrap the single v1 league into the multi-league record. Required v2 fields
    // fall back to safe empties when the v1 world was the bare seed shape
    // (clubs-only, pre-first-matchday) so the migration never throws.
    const leagueState = {
      leagueId: id,
      clubs: w.clubs,
      squads: w.squads ?? {},
      calendar: w.calendar ?? { season: p.currentDate.season, week: p.currentDate.week, fixtures: [] },
      table: w.table ?? { rows: [] },
    };

    const world = {
      leagues: { [id]: leagueState },
      row: { clubs: [] },
      competitions: {},
      namedStars: [],
      clubOveralls: {},
      // 02-04 — awards log, empty at migration (the named-star roster + awards are
      // regenerated/computed forward; a migrated v1 save carries no award history).
      seasonAwards: [],
      // Player-relevant match history promoted to the world level (D-35).
      matchHistory: w.matchHistory ?? [],
    };

    return {
      ...p,
      // Default minutesPlayed to 0 on the migrated player (D-19 additive field).
      player: { minutesPlayed: 0, ...p.player },
      world,
    };
  },
};
