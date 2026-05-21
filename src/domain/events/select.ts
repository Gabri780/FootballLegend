import type Prando from 'prando';
import type { EventDefT } from './eventDef';
import type { ReadModel } from './readModel';
import { evalAll } from './evaluate';
import { SCHEDULE_ARC } from './apply';

/**
 * 03-02 Task 3 — the deterministic event selector (RESEARCH §"select.ts").
 *
 * Pipeline: (1) filter to eligible defs where `evalAll(def.when, rm)` passes
 * (D-05 organic gating) PLUS any scheduled follow-ups due THIS beat (D-04);
 * (2) weighted pick from the eligible pool capped at ≤1 major + ≤N minor per beat
 * (CD-03 — flat weight, gating does the heavy lifting); (3) pick a text-variant
 * index `rng.nextInt(1, def.variantCount)` per selected event (D-06b).
 *
 * Mirrors randomName's rng-passed determinism but on the PASSED sub-stream
 * (engine passes `rng.lifeRoll`). PURE — no RNG sampled internally beyond the
 * injected Prando; no stores/ui/persistence-runtime imports.
 */

/** Max minor events auto-resolved per beat (CD-03 — a small constant). */
export const MAX_MINOR_PER_BEAT = 2;

export interface SelectedEvent {
  def: EventDefT;
  /** 1-based text-variant index; `<bodyKey>.<variantIndex>` resolves the body. */
  variantIndex: number;
}

export interface SelectContext {
  beatIndex: number;
}

/**
 * The result of a selection beat. `selected` are the events that fire this beat;
 * `clearedScheduleIds` are the scheduled follow-up ids that became due AND were
 * surfaced this beat — the CONSUMER (engine.ts) must remove these from
 * `arcs[SCHEDULE_ARC].data` so a scheduled follow-up fires EXACTLY once (CR-02).
 *
 * select.ts stays a PURE selector: it REPORTS what to clear but never mutates the
 * ReadModel. Clearing is pure state bookkeeping and consumes ZERO RNG.
 */
export interface SelectResult {
  selected: SelectedEvent[];
  clearedScheduleIds: string[];
}

/**
 * Deterministic weighted pick of ONE event from a pool, consuming a single draw
 * from the passed stream. Returns the index, or -1 for an empty pool.
 */
function weightedPickIndex(pool: EventDefT[], rng: Prando): number {
  if (pool.length === 0) return -1;
  const total = pool.reduce((sum, d) => sum + d.weight, 0);
  // Single draw in [0,total); walk the cumulative weights.
  const roll = rng.next(0, total);
  let acc = 0;
  for (let i = 0; i < pool.length; i++) {
    acc += pool[i].weight;
    if (roll < acc) return i;
  }
  return pool.length - 1;
}

/**
 * Select the events that fire this beat. `ctx.beatIndex` defaults to the read
 * model's implied beat via the optional arg (engine passes it explicitly).
 */
export function selectEvents(
  defs: EventDefT[],
  rm: ReadModel,
  rng: Prando,
  ctx: SelectContext = { beatIndex: 0 },
): SelectResult {
  // (1a) Scheduled follow-ups due this beat (D-04). The schedule arc maps
  // eventId -> fireAtBeat; a def is force-eligible when its id is due now.
  const schedule = rm.arcs[SCHEDULE_ARC]?.data ?? {};
  const dueIds = new Set(
    Object.entries(schedule)
      .filter(([, fireAtBeat]) => fireAtBeat <= ctx.beatIndex)
      .map(([eventId]) => eventId),
  );

  // (1b) Eligible pool: condition-passing OR a due scheduled follow-up.
  const eligible = defs.filter((d) => dueIds.has(d.id) || evalAll(d.when, rm));

  // (2) Weighted pick, capped at ≤1 major + ≤MAX_MINOR_PER_BEAT minor (CD-03).
  const selected: SelectedEvent[] = [];
  const majors = eligible.filter((d) => d.severity === 'major');
  const minors = eligible.filter((d) => d.severity === 'minor');

  // Pick at most one major.
  if (majors.length > 0) {
    const idx = weightedPickIndex(majors, rng);
    if (idx >= 0) selected.push({ def: majors[idx], variantIndex: pickVariant(majors[idx], rng) });
  }

  // Pick up to MAX_MINOR_PER_BEAT distinct minors.
  const minorPool = [...minors];
  for (let n = 0; n < MAX_MINOR_PER_BEAT && minorPool.length > 0; n++) {
    const idx = weightedPickIndex(minorPool, rng);
    if (idx < 0) break;
    const chosen = minorPool[idx];
    selected.push({ def: chosen, variantIndex: pickVariant(chosen, rng) });
    minorPool.splice(idx, 1); // no duplicate minor in the same beat
  }

  // (3) CR-02 — report the DUE scheduled ids that actually SURFACED this beat so
  // the consumer can drop them from the schedule arc (fire-once). A scheduled id is
  // "consumed" the moment it is due — whether or not the weighted pick chose it —
  // because the schedule's job (force-eligibility on/after fireAtBeat) is done; the
  // organic `when` gate governs any subsequent firing. This guarantees a follow-up
  // can never re-fire every beat forever (T-03-08-02 DoS mitigation). Pure
  // bookkeeping: consumes ZERO RNG and does not mutate the ReadModel.
  const clearedScheduleIds = [...dueIds];

  return { selected, clearedScheduleIds };
}

/** (3) D-06b — variant index in [1, variantCount], a single draw. */
function pickVariant(def: EventDefT, rng: Prando): number {
  return rng.nextInt(1, def.variantCount);
}
