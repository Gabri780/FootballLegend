import type { Rng } from '@/domain/rng';
import type { LifeStateV3T, PlayerV1T, WorldStateV2T } from '@/persistence/schema';
import type { EventDefT } from './eventDef';
import { buildReadModel } from './readModel';
import { selectEvents, type SelectedEvent } from './select';
import { applyEffects, type CascadeStep } from './apply';

/**
 * 03-02 Task 3 — the `runLifeBeat` orchestrator (RESEARCH §"engine.ts"). The
 * load-bearing new component (RESEARCH §Summary): a deterministic
 * `(life, player, world, rng, defs) → (life', cascadeSteps, firedEvents,
 * interrupts, minorEvents)` evaluator.
 *
 * Flow: build the read-model (Task 1) → selectEvents from `rng.lifeRoll`
 * (Task 3 selector) → auto-resolve MINOR events immediately via applyEffects
 * (Task 2), collecting cascade steps → return MAJOR events as `interrupts`
 * (NOT auto-resolved — the player chooses in the modal, 03-05 wires the
 * choice→applyEffects) → increment `life.beatIndex`.
 *
 * PURE + headless-safe (importable by tools/balance-sim in 03-07): RNG injected;
 * NO store/ui/persistence-runtime imports (schema TYPE imports only).
 */

export interface FiredEvent {
  eventId: string;
  systemId: EventDefT['systemId'];
  severity: EventDefT['severity'];
  /** The picked text variant; `<bodyKey>.<variantIndex>` resolves the body. */
  variantIndex: number;
}

export interface RunLifeBeatResult {
  life: LifeStateV3T;
  cascadeSteps: CascadeStep[];
  firedEvents: FiredEvent[];
  /** Major events awaiting a player choice (03-05 surfaces these as modals). */
  interrupts: SelectedEvent[];
  /** Minor events auto-resolved this beat (03-05 shows these as a badge queue). */
  minorEvents: SelectedEvent[];
}

export function runLifeBeat(
  life: LifeStateV3T,
  player: PlayerV1T,
  world: WorldStateV2T,
  rng: Rng,
  defs: EventDefT[],
): RunLifeBeatResult {
  const beatIndex = life.beatIndex;
  const rm = buildReadModel(life, player, world);

  // Select eligible events deterministically from the life-roll sub-stream.
  const selected = selectEvents(defs, rm, rng.lifeRoll, { beatIndex });

  const interrupts = selected.filter((s) => s.def.severity === 'major');
  const minorEvents = selected.filter((s) => s.def.severity === 'minor');

  // Auto-resolve MINOR events: apply their first (default) choice's effects in
  // selection order, threading the life state and accumulating cascade steps.
  let next = life;
  const cascadeSteps: CascadeStep[] = [];
  for (const m of minorEvents) {
    const firstChoice = m.def.choices[0];
    const res = applyEffects(next, firstChoice.effects, rng.lifeRoll, { beatIndex });
    next = res.life;
    cascadeSteps.push(...res.cascadeSteps);
  }

  // Increment the beat index (the life clock advances exactly once per beat).
  next = { ...next, beatIndex: beatIndex + 1 };

  const firedEvents: FiredEvent[] = selected.map((s) => ({
    eventId: s.def.id,
    systemId: s.def.systemId,
    severity: s.def.severity,
    variantIndex: s.variantIndex,
  }));

  return { life: next, cascadeSteps, firedEvents, interrupts, minorEvents };
}
