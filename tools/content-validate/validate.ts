/**
 * 03-07 Task 1 — the content `validate` CLI (CONTENT-01 / SC5).
 *
 * The gate that lets a NON-ENGINEER author a new life event end-to-end and ship it
 * WITHOUT code review (D-07): a malformed event is caught here (and at load-time by
 * the same Zod schema), so CI blocks the build before a broken event ever reaches a
 * player. Mirrors `tools/realname-sweep/sweep.ts` (pure node, exits nonzero on the
 * first failure class, structured stderr + human stdout).
 *
 * It runs FIVE checks over the authored corpus (RESEARCH §"tools/content-validate"):
 *   1. Zod-valid    — every event parses against `EventDef`; an unknown condition/
 *                     effect `op` is rejected by the frozen 03-01 allow-list union
 *                     (the SC5 injection-proof gate). Duplicate ids also fail.
 *   2. Locale keys  — every `bodyKey`/`labelKey`/`narrateKey` + the `.<n>` variants
 *                     (1..variantCount) EXIST in `src/i18n/locales/en/events.json`
 *                     (INFRA-03 — content is keys only, never raw text).
 *   3. ID existence — every `schedule_event.eventId` references an event that EXISTS
 *                     in the corpus (INFRA-04 — no dangling follow-up beats).
 *   4. Real-name    — invokes the existing real-name sweep helper over the content
 *                     (mirrors sweep.ts) so a real club/league/player name authored
 *                     into a locale string is caught (T-03-21 / PLAT-05).
 *   5. Count        — the shipped corpus has >= MIN_EVENTS events (D-09 ≥150).
 *
 * PURE node — `fs`/`path` + the PURE domain schema (`EventDef`, which imports only
 * zod). NO RN/native imports (runs headless in CI). Lives outside `src/`, so it
 * imports the schema via a RELATIVE path, not the `@/` alias.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EventDef, type EventDefT } from '../../src/domain/events/eventDef';
import { loadEvents, type LoadedEvent } from './loadEvents';

/** D-09 — the shipped corpus must span all four systems with >= this many events. */
export const MIN_EVENTS = 150;

const LOCALES_EVENTS_PATH = join('src', 'i18n', 'locales', 'en', 'events.json');
const REAL_NAMES_SIDECAR = join('src', 'content', 'internal', 'realNames.private.json');
const REAL_NAMES_STUB = join('src', 'content', 'internal', 'realNames.json');

/** A single validation failure — a named class + a human message for CI logs. */
export interface ValidationError {
  kind: 'zod' | 'duplicate_id' | 'locale_key' | 'entity_id' | 'real_name' | 'count';
  message: string;
}

export interface ValidateOptions {
  /** Root dir of the event corpus (overridable for fixtures). */
  eventsRoot?: string;
  /** Path to the events locale JSON (overridable for fixtures). */
  localesPath?: string;
  /** Skip the >=150 count check (used by failure-mode fixture tests). */
  skipCountCheck?: boolean;
}

/** Read the i18n events namespace JSON as a nested object. */
function loadLocaleTree(path: string): Record<string, unknown> {
  try {
    return JSON.parse(readFileSync(path, 'utf-8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/**
 * Resolve a dotted `events:` locale key against the loaded events tree, returning
 * true iff a STRING leaf exists at that path. The `events:` namespace prefix (if
 * present) is stripped — the tree IS the events namespace. e.g.
 * `events:money.windfall.1` -> tree.money.windfall["1"].
 */
function localeKeyExists(tree: Record<string, unknown>, key: string): boolean {
  const path = key.startsWith('events:') ? key.slice('events:'.length) : key;
  const segments = path.split('.');
  let node: unknown = tree;
  for (const seg of segments) {
    if (typeof node !== 'object' || node === null || Array.isArray(node)) return false;
    node = (node as Record<string, unknown>)[seg];
    if (node === undefined) return false;
  }
  return typeof node === 'string';
}

/** Collect every locale key an event references (body + per-choice labels + narrate
 *  keys on effects), expanded across the 1..variantCount variants for bodyKey. */
function referencedLocaleKeys(def: EventDefT): string[] {
  const keys: string[] = [];
  // Body: <bodyKey>.<n> for n in 1..variantCount (the engine appends the variant).
  for (let n = 1; n <= def.variantCount; n++) keys.push(`${def.bodyKey}.${n}`);
  for (const ch of def.choices) {
    keys.push(ch.labelKey);
    for (const eff of ch.effects) {
      if ('narrateKey' in eff && typeof eff.narrateKey === 'string') keys.push(eff.narrateKey);
    }
  }
  return keys;
}

/** Every event id a `schedule_event` effect points at (must exist in the corpus). */
function referencedEventIds(def: EventDefT): string[] {
  const ids: string[] = [];
  for (const ch of def.choices) {
    for (const eff of ch.effects) {
      if (eff.op === 'schedule_event') ids.push(eff.eventId);
    }
  }
  return ids;
}

/**
 * The real-name hunt set, mirroring `tools/realname-sweep/sweep.ts`: every real
 * club/league/player name (sidecar first, else the {} stub). On a clean checkout
 * (CI) the stub is empty so the set is empty and the content sweep is a no-op —
 * correct, because no real names exist to leak.
 */
function leakHuntSet(): string[] {
  let realNames: Record<string, string> = {};
  for (const p of [REAL_NAMES_SIDECAR, REAL_NAMES_STUB]) {
    try {
      realNames = JSON.parse(readFileSync(p, 'utf-8')) as Record<string, string>;
      break;
    } catch {
      /* try next */
    }
  }
  return Object.values(realNames).filter((n) => typeof n === 'string' && n.length > 0);
}

/**
 * Validate the corpus. Returns the full list of errors (empty = clean). PURE — no
 * process.exit, so the test harness can assert on the error classes directly.
 */
export function validateContent(opts: ValidateOptions = {}): ValidationError[] {
  const errors: ValidationError[] = [];
  const loaded: LoadedEvent[] = loadEvents(opts.eventsRoot);
  const localeTree = loadLocaleTree(opts.localesPath ?? LOCALES_EVENTS_PATH);

  // (1) Zod-valid — parse every event against EventDef (unknown ops rejected by the
  //     frozen allow-list). Collect the successfully-parsed defs for the later checks.
  const defs: EventDefT[] = [];
  const seenIds = new Set<string>();
  for (const { file, raw } of loaded) {
    const result = EventDef.safeParse(raw);
    if (!result.success) {
      const id = (raw as { id?: unknown }).id;
      errors.push({
        kind: 'zod',
        message: `Invalid event in ${file}${typeof id === 'string' ? ` (${id})` : ''}: ${result.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ')}`,
      });
      continue;
    }
    const def = result.data;
    // (1b) Duplicate id — two events sharing an id is an authoring error.
    if (seenIds.has(def.id)) {
      errors.push({ kind: 'duplicate_id', message: `Duplicate event id ${def.id} (${file})` });
    }
    seenIds.add(def.id);
    defs.push(def);
  }

  // (2) Locale-key existence — every referenced key + variant must exist (INFRA-03).
  for (const def of defs) {
    for (const key of referencedLocaleKeys(def)) {
      if (!localeKeyExists(localeTree, key)) {
        errors.push({
          kind: 'locale_key',
          message: `Event ${def.id} references missing locale key "${key}" (add it to src/i18n/locales/en/events.json)`,
        });
      }
    }
  }

  // (3) Entity-id existence — every scheduled follow-up must reference a real event.
  for (const def of defs) {
    for (const id of referencedEventIds(def)) {
      if (!seenIds.has(id)) {
        errors.push({
          kind: 'entity_id',
          message: `Event ${def.id} schedules non-existent event id "${id}"`,
        });
      }
    }
  }

  // (4) Real-name sweep over content — fail if any real name appears in a locale
  //     string the corpus references. Empty hunt set (clean checkout) = no-op.
  const hunt = leakHuntSet();
  if (hunt.length > 0) {
    // Scan the locale strings the corpus actually references (the surface that
    // ships). Flatten the events locale tree to its string leaves.
    const localeText = JSON.stringify(localeTree);
    for (const name of hunt) {
      if (localeText.includes(name)) {
        errors.push({
          kind: 'real_name',
          message: `Real name "${name}" leaked into events locale content (INFRA-04 / PLAT-05)`,
        });
      }
    }
  }

  // (5) Count — the shipped corpus must have >= MIN_EVENTS (D-09 ≥150).
  if (!opts.skipCountCheck && defs.length < MIN_EVENTS) {
    errors.push({
      kind: 'count',
      message: `Corpus has ${defs.length} valid events; need >= ${MIN_EVENTS} (D-09)`,
    });
  }

  return errors;
}

/** Per-system counts of the valid corpus — a CLI summary line (mechanic-coverage). */
export function corpusSummary(opts: ValidateOptions = {}): {
  total: number;
  bySystem: Record<EventDefT['systemId'], number>;
} {
  const bySystem: Record<EventDefT['systemId'], number> = {
    relationships: 0,
    money: 0,
    image: 0,
    health: 0,
  };
  let total = 0;
  for (const { raw } of loadEvents(opts.eventsRoot)) {
    const res = EventDef.safeParse(raw);
    if (res.success) {
      total++;
      bySystem[res.data.systemId]++;
    }
  }
  return { total, bySystem };
}

function main(): void {
  const errors = validateContent();
  if (errors.length > 0) {
    process.stderr.write(
      JSON.stringify({ event: 'CONTENT_VALIDATION_FAILED', count: errors.length, errors }) + '\n',
    );
    console.error('CONTENT VALIDATION FAILED:');
    for (const e of errors) console.error(`  [${e.kind}] ${e.message}`);
    process.exit(1);
  }
  const summary = corpusSummary();
  console.log(
    `OK: ${summary.total} events valid (relationships ${summary.bySystem.relationships}, ` +
      `money ${summary.bySystem.money}, image ${summary.bySystem.image}, ` +
      `health ${summary.bySystem.health}). Allow-list-only, locale keys exist, no real-name leak.`,
  );
  process.exit(0);
}

// Only run as a CLI when invoked directly (not when imported by the test harness).
if (process.argv[1] && process.argv[1].includes('content-validate')) {
  main();
}
