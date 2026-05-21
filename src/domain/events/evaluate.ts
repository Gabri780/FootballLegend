import type { ConditionT } from './dsl';
import type { ReadModel } from './readModel';
import { reputationTier } from '@/domain/life/image/reputation';

/**
 * 03-02 Task 1 — the exhaustive condition evaluator (RESEARCH §"Pattern 1").
 *
 * `evalCondition` is a `switch (c.op)` that handles EVERY verb in the 03-01
 * Condition union, with a `default: { const _x: never = c; ... }` exhaustiveness
 * guard. Adding a verb to the DSL without a handler here is a COMPILE error AND a
 * runtime throw — combined with 03-01's Zod allow-list this is the SC5
 * injection-proof guarantee end-to-end (T-03-04).
 *
 * PURE — reads only the flattened ReadModel; no RNG, no I/O, no boundary imports.
 *
 * CR-01: the `reputation_tier_gte` gate uses the CANONICAL `reputationTier` from
 * `@/domain/life/image/reputation` (thresholds 35/55/75) — the SAME function the
 * sponsor economy uses (sponsors.ts) — so event gating and sponsor gating agree at
 * every tier boundary. There is NO local tier table here (the old divergent
 * 40/65/85 copy was deleted).
 */

export function evalCondition(c: ConditionT, rm: ReadModel): boolean {
  switch (c.op) {
    // --- Relationships / affair / marriage / children ---
    case 'has_partner':
      return rm.relationships.partner !== null;
    case 'is_married':
      return rm.relationships.isMarried;
    case 'has_active_affair':
      return rm.relationships.hasActiveAffair;
    case 'has_children':
      return rm.relationships.children.length > 0;
    case 'partner_attr_gte':
      return rm.relationships.partner !== null && rm.relationships.partner[c.attr] >= c.value;
    case 'partner_personality':
      return rm.relationships.partner?.personality === c.personality;

    // --- Stats / meters ---
    case 'stat_gte':
      return rm.stats[c.stat] >= c.value;
    case 'stat_lt':
      return rm.stats[c.stat] < c.value;
    case 'reputation_tier_gte':
      return reputationTier(rm.stats.reputation) >= c.tier;

    // --- Flags ---
    case 'flag_set':
      return rm.flags[c.flag] === true;
    case 'flag_unset':
      return rm.flags[c.flag] !== true;

    // --- Age window ---
    case 'age_between':
      return rm.stats.age >= c.min && rm.stats.age <= c.max;

    // --- Money / sponsors ---
    case 'has_sponsor_tier':
      return rm.sponsors.some((s) => s.tier >= c.tier);

    // --- Health / injury ---
    case 'is_injured':
      return rm.injury !== null;
    case 'injury_severity':
      return rm.injury?.severity === c.severity;

    // --- Arcs / beef ---
    case 'arc_active':
      return rm.arcs[c.arc]?.active === true;
    case 'has_beef':
      return rm.arcs.beef?.active === true;

    // --- Calendar gating ---
    case 'season_phase':
      // Season phase is not yet surfaced into the read-model (03-05 wires the
      // live world clock through). Until then a season-phase gate is permissive
      // so the engine never silently swallows a beat that should fire.
      return true;

    default: {
      const _exhaustive: never = c;
      throw new Error(`evalCondition: unhandled op ${(_exhaustive as ConditionT).op}`);
    }
  }
}

/**
 * D-05 organic gating — an event is eligible only when EVERY condition in its
 * `when` array passes. An empty `when` array is always eligible.
 */
export function evalAll(when: ConditionT[], rm: ReadModel): boolean {
  return when.every((c) => evalCondition(c, rm));
}
