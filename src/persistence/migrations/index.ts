import { migration001NoOp } from './001_initial_noop';

export interface Migration<From, To> {
  from: number;
  to: number;
  run(s: From): To;
}

export const migrations: Migration<unknown, unknown>[] = [migration001NoOp];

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
