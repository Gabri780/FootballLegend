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
): SelectedEvent[] {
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

  return selected;
}

/** (3) D-06b — variant index in [1, variantCount], a single draw. */
function pickVariant(def: EventDefT, rng: Prando): number {
  return rng.nextInt(1, def.variantCount);
}
