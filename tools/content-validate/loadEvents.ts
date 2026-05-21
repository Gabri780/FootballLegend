/**
 * 03-07 Task 1 — the content loader for the validate CLI (CD-02 / CONTENT-01).
 *
 * Globs `src/content/events/<system>/*.json`, parses each file's JSON, and returns
 * the flattened list of raw event objects (PRE-Zod — the validate CLI runs the
 * EventDef parse itself so it can attribute a parse failure to a specific file).
 *
 * PURE node — `fs`/`path` only, NO RN/native imports (it runs in CI like the
 * real-name sweep + the balance harness). Lives OUTSIDE `src/`, so it deliberately
 * uses RELATIVE imports + raw `fs` rather than the `@/` alias or any module the
 * Metro/RN runtime would touch.
 */
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The four life-system subdirectories under src/content/events/. */
export const EVENT_SYSTEM_DIRS = ['relationships', 'money', 'image', 'health'] as const;

export interface LoadedEvent {
  /** The repo-relative file the event was authored in (for error attribution). */
  file: string;
  /** The raw, un-parsed event object (validate.ts runs the EventDef Zod parse). */
  raw: unknown;
}

/** The default content root (repo-relative). Overridable for fixtures/tests. */
export const DEFAULT_EVENTS_ROOT = join('src', 'content', 'events');

/**
 * Load every authored event from `<root>/<system>/*.json`. Each file is a JSON
 * ARRAY of event objects. Missing system dirs are skipped (a system may ship zero
 * files). Returns the flattened {file, raw} list in a STABLE order (system dir
 * order, then filename, then array index) so the CLI's reporting is deterministic.
 */
export function loadEvents(root: string = DEFAULT_EVENTS_ROOT): LoadedEvent[] {
  const out: LoadedEvent[] = [];
  for (const system of EVENT_SYSTEM_DIRS) {
    const dir = join(root, system);
    if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
    const files = readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort();
    for (const f of files) {
      const path = join(dir, f);
      const text = readFileSync(path, 'utf-8');
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch (e) {
        throw new Error(`Invalid JSON in ${path}: ${(e as Error).message}`);
      }
      if (!Array.isArray(parsed)) {
        throw new Error(`Event file ${path} must be a JSON array of events`);
      }
      for (const raw of parsed) {
        out.push({ file: path, raw });
      }
    }
  }
  return out;
}
