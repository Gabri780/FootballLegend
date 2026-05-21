import { z } from 'zod';
import { Condition, Effect } from './dsl';

/**
 * 03-02 Task 1 — EventDef as data (RESEARCH §"Pattern 2: EventDef as data").
 *
 * An authored life event is a Zod-validated record (no player-visible text — only
 * locale KEYS, INFRA-03). The condition/effect verbs come from the 03-01 DSL
 * allow-list (`./dsl`), so an event referencing an unknown verb fails Zod parse at
 * BOTH validate-time (03-07's CLI) AND load-time (the SC5 injection-proof
 * guarantee, T-03-04). The engine resolves the body locale key as
 * `<bodyKey>.<n>` where `n = rng.lifeRoll.nextInt(1, variantCount)` (D-06b).
 *
 * PURE module — imports ONLY zod + the sibling DSL. No stores/ui/persistence-
 * runtime/platform imports (eslint-plugin-boundaries: src/domain stays pure).
 */
export const EventDef = z.object({
  // Stable id, namespaced by system: `evt.<system>.<slug>`.
  id: z.string().regex(/^evt\.[a-z]+\.[a-z0-9_]+$/),
  systemId: z.enum(['relationships', 'money', 'image', 'health']),
  // D-06 — major events interrupt (modal); minor events queue (Life-tab badge).
  severity: z.enum(['minor', 'major']),
  // D-05 organic gating — ALL conditions must pass for the event to be eligible.
  when: z.array(Condition),
  // CD-03 — flat selection weight; gating does the heavy lifting.
  weight: z.number().positive().default(1),
  // D-06b — number of locale-key text variants (engine appends `.<n>`).
  variantCount: z.number().int().positive().default(1),
  // Base locale key; engine resolves `<bodyKey>.<n>`.
  bodyKey: z.string(),
  // 1–4 choice buttons (matches the 2–4 button modal, UI-SPEC).
  choices: z
    .array(
      z.object({
        labelKey: z.string(),
        effects: z.array(Effect),
      }),
    )
    .min(1)
    .max(4),
});
export type EventDefT = z.infer<typeof EventDef>;
