import { migration002WorldV2 } from './002_world_v2';
import { migration003LifeV3 } from './003_life_v3';

export interface Migration<From, To> {
  from: number;
  to: number;
  run(s: From): To;
}

// 02-01 — migration001NoOp (from:1, to:1) was the Phase-1 placeholder. It is now
// SUPERSEDED by the real v1->v2 migration: the runner finds the migration whose
// `from` matches the current version, and a from:1/to:1 no-op alongside a
// from:1/to:2 migration would either be ambiguous or stall the forward walk at
// v1. The `from: 1` slot is now owned exclusively by migration002WorldV2.
// 03-01 — migration003LifeV3 (from:2, to:3) adds the four life systems' `life`
// payload key. The forward walker selects the migration whose `from` matches the
// current version, so v1 -> v2 -> v3 chains automatically.
export const migrations: Migration<unknown, unknown>[] = [
  migration002WorldV2,
  migration003LifeV3,
];

/**
 * Forward-only migration runner. Walks `parsed.schemaVersion` up to `current`,
 * applying the registered migration at each step. Throws if a step is missing
 * (corrupt/unknown version) or if the save is from a NEWER app version than
 * this build understands (D-16 — never silently downgrade).
 */
export function runMigrations(
  parsed: { schemaVersion: number; payload: unknown },
  current: number,
): { schemaVersion: number; payload: unknown } {
  let cur = parsed;
  while (cur.schemaVersion < current) {
    const m = migrations.find((x) => x.from === cur.schemaVersion);
    if (!m) throw new Error(`No migration from v${cur.schemaVersion}`);
    cur = { schemaVersion: m.to, payload: m.run(cur.payload) };
  }
  if (cur.schemaVersion > current) throw new Error('Save from newer app version');
  return cur;
}
