import { z } from 'zod';

/**
 * 03-01 Task 3 — the typed condition/effect DSL allow-list (D-08, CD-02).
 *
 * Conditions and Effects are each a `z.discriminatedUnion('op', [...])`. The union
 * IS the entire allow-list: an authored event JSON that references an unknown `op`
 * fails Zod parse at validate-time AND load-time (the SC5 injection-proof
 * guarantee, T-03-01). There is deliberately NO free-expression op (no `eval`) —
 * authors compose existing verbs freely without code review (D-09b); a brand-new
 * verb is a separate ENGINEER task that adds a union member here + a handler in the
 * exhaustive evaluate/apply switches (03-02 owns those switches; this file is the
 * SCHEMA only).
 *
 * PURE module — imports ONLY zod. No stores/ui/persistence/platform imports
 * (eslint-plugin-boundaries: src/domain must stay pure).
 *
 * The verb set covers EVERY SC mechanic (D-09b): affair, divorce, scandal, beef,
 * injury, risk-of-ruin, sponsor termination, investment, surgery — walked one by
 * one so the union is frozen BEFORE content authoring starts (D-00b ordering).
 */

// Closed stat enum read by stat conditions + the `modify` effect. The four
// life-system meters + the career-relevant signals (age/form/fitness).
const STAT = z.enum(['reputation', 'mental', 'netWorth', 'age', 'form', 'fitness']);

// Partner visible (affection/fame/spend) + hidden (jealousy/loyalty) attributes.
const PARTNER_ATTR = z.enum(['affection', 'fame', 'spend', 'jealousy', 'loyalty']);

const PARTNER_PERSONALITY = z.enum(['homebody', 'partyLover', 'ambitious', 'jealous']);

const INJURY_SEVERITY = z.enum(['minor', 'moderate', 'serious', 'careerThreatening']);

const SEASON_PHASE = z.enum(['preseason', 'midseason', 'summer']);

// --- CONDITIONS (allow-list — D-08). Authors compose these freely (D-09b). ---
export const Condition = z.discriminatedUnion('op', [
  // Relationships / affair / marriage / children.
  z.object({ op: z.literal('has_partner') }),
  z.object({ op: z.literal('is_married') }),
  z.object({ op: z.literal('has_active_affair') }),
  z.object({ op: z.literal('has_children') }),
  z.object({ op: z.literal('partner_attr_gte'), attr: PARTNER_ATTR, value: z.number() }),
  z.object({ op: z.literal('partner_personality'), personality: PARTNER_PERSONALITY }),
  // Stats / meters (image reputation, mental, money, age, form, fitness).
  z.object({ op: z.literal('stat_gte'), stat: STAT, value: z.number() }),
  z.object({ op: z.literal('stat_lt'), stat: STAT, value: z.number() }),
  z.object({ op: z.literal('reputation_tier_gte'), tier: z.number().int().min(1).max(4) }),
  // Flags.
  z.object({ op: z.literal('flag_set'), flag: z.string() }),
  z.object({ op: z.literal('flag_unset'), flag: z.string() }),
  // Age window.
  z.object({ op: z.literal('age_between'), min: z.number(), max: z.number() }),
  // Money / sponsors.
  z.object({ op: z.literal('has_sponsor_tier'), tier: z.number().int().min(1).max(4) }),
  // Health / injury / surgery.
  z.object({ op: z.literal('is_injured') }),
  z.object({ op: z.literal('injury_severity'), severity: INJURY_SEVERITY }),
  // Arcs (affair/divorce/beef slow-burn) + image beef.
  z.object({ op: z.literal('arc_active'), arc: z.string() }),
  z.object({ op: z.literal('has_beef') }),
  // Calendar gating.
  z.object({ op: z.literal('season_phase'), phase: SEASON_PHASE }),
]);
export type ConditionT = z.infer<typeof Condition>;

// --- EFFECTS (allow-list — D-08). No `eval` / free-expression op (D-09b). ---
export const Effect = z.discriminatedUnion('op', [
  // Generic meter mutation (risk-of-ruin = modify netWorth; scandal = modify reputation).
  z.object({
    op: z.literal('modify'),
    stat: STAT,
    delta: z.number(),
    narrateKey: z.string().optional(),
  }),
  // Flags.
  z.object({ op: z.literal('set_flag'), flag: z.string(), value: z.boolean().default(true) }),
  z.object({ op: z.literal('clear_flag'), flag: z.string() }),
  // Scheduling (slow-burn arcs schedule follow-up beats).
  z.object({
    op: z.literal('schedule_event'),
    eventId: z.string(),
    inBeats: z.number().int().positive(),
  }),
  // Arc lifecycle (affair / divorce / beef).
  z.object({ op: z.literal('start_arc'), arc: z.string() }),
  z.object({ op: z.literal('end_arc'), arc: z.string() }),
  z.object({ op: z.literal('set_arc_data'), arc: z.string(), key: z.string(), value: z.number() }),
  // Entity grants (procedural partner/child/asset/sponsor/investment/beef).
  z.object({
    op: z.literal('grant_entity'),
    kind: z.enum(['partner', 'child', 'asset', 'sponsor', 'investment', 'beef']),
  }),
  // Money / image consequences.
  z.object({ op: z.literal('terminate_sponsors'), narrateKey: z.string().optional() }),
  // Health / surgery.
  z.object({ op: z.literal('apply_injury'), severity: INJURY_SEVERITY }),
  z.object({ op: z.literal('adjust_proneness'), delta: z.number() }),
  // High-level cross-system resolvers (each fans out to system handlers in 03-02).
  z.object({ op: z.literal('resolve_affair_discovery') }),
  z.object({ op: z.literal('apply_divorce_settlement') }),
]);
export type EffectT = z.infer<typeof Effect>;
