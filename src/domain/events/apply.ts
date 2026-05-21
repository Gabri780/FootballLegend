import type Prando from 'prando';
import type { EffectT } from './dsl';
import type { LifeStateV3T, ArcStateV3T, InjuryStateV3T } from '@/persistence/schema';

/**
 * 03-02 Task 2 — the effect applier (RESEARCH §"Pattern 3: Stateful arcs without
 * bespoke code"). `applyEffects` runs an array of DSL effects in ORDER against a
 * LifeStateV3, returning a NEW life state plus an ORDERED list of narrated cascade
 * steps (D-03 — the SC1 centerpiece). The arcs/flags records are driven
 * GENERICALLY: start_arc/end_arc/set_flag/schedule_event mutate the generic
 * `life.arcs`/`life.flags` records with NO per-arc bespoke code (D-04).
 *
 * EXHAUSTIVE `switch (e.op)` with a `never` default — adding an Effect verb to the
 * DSL without a handler is a compile error AND a runtime throw (T-03-04 / SC5).
 *
 * PURE — RNG is INJECTED (never `Math.random`, CLAUDE.md mandate); no stores/ui/
 * persistence-runtime imports (schema TYPE imports only). Deterministic given rng.
 */

/** A single narrated cross-system consequence (D-03). The UI renders an ordered
 *  list of these as the signature cascade card (color-coded ±delta rows). */
export interface CascadeStep {
  systemId: 'relationships' | 'money' | 'image' | 'health';
  /** Optional locale key narrating WHY this delta happened. */
  narrateKey?: string;
  /** The signed magnitude of the change (reputation/mental points, or raw €). */
  delta: number;
}

/** Context the applier needs that is not on the effect itself. */
export interface ApplyContext {
  /** The current life beat index (so scheduled follow-ups get an absolute beat). */
  beatIndex: number;
}

/** The reserved arc id under which `schedule_event` records pending follow-ups.
 *  `data[eventId] = fireAtBeat` — fits ArcStateV3.data's Record<string, number>.
 *  The selector (select.ts) reads this back to surface due follow-ups (D-04). */
export const SCHEDULE_ARC = '__scheduled';

/** Recovery matchdays per injury severity (starter constants — 03-04 owns the
 *  real recovery + proneness-drift math; this is the generic state mutation the
 *  plan asks for, with the param exposed so 03-04 can wire the precise count). */
const RECOVERY_MATCHDAYS: Record<InjuryStateV3T['severity'], number> = {
  minor: 2,
  moderate: 6,
  serious: 14,
  careerThreatening: 30,
};

/** Map a stat to the life-system whose cascade card it appears on. */
const STAT_SYSTEM: Record<string, CascadeStep['systemId']> = {
  reputation: 'image',
  mental: 'health',
  fitness: 'health',
  netWorth: 'money',
  age: 'health',
  form: 'health',
};

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

function ensureArc(arcs: Record<string, ArcStateV3T>, arc: string, beatIndex: number): ArcStateV3T {
  return arcs[arc] ?? { active: false, startedBeat: beatIndex, flags: {}, data: {} };
}

export function applyEffects(
  life: LifeStateV3T,
  effects: EffectT[],
  rng: Prando,
  ctx: ApplyContext,
): { life: LifeStateV3T; cascadeSteps: CascadeStep[] } {
  // Work on a structurally-cloned draft so the input stays immutable; we only
  // clone the nested objects we mutate (the four systems + arcs/flags records).
  let next: LifeStateV3T = {
    ...life,
    relationships: { ...life.relationships },
    money: { ...life.money, sponsors: [...life.money.sponsors] },
    image: { ...life.image },
    health: { ...life.health, lifestyle: { ...life.health.lifestyle } },
    arcs: { ...life.arcs },
    flags: { ...life.flags },
  };
  const cascadeSteps: CascadeStep[] = [];

  for (const e of effects) {
    switch (e.op) {
      case 'modify': {
        const step: CascadeStep = {
          systemId: STAT_SYSTEM[e.stat] ?? 'health',
          delta: e.delta,
        };
        if (e.narrateKey !== undefined) step.narrateKey = e.narrateKey;
        switch (e.stat) {
          case 'reputation':
            next.image = { ...next.image, reputation: clamp(0, 100, next.image.reputation + e.delta) };
            break;
          case 'mental':
            next.health = { ...next.health, mental: clamp(0, 100, next.health.mental + e.delta) };
            break;
          case 'netWorth':
            // Unbounded incl. negative (risk-of-ruin path).
            next.money = { ...next.money, netWorth: next.money.netWorth + e.delta };
            break;
          // age/form/fitness have no persisted home in `life` (they live on
          // player/match state); the cascade step still narrates the intent so
          // 03-05 can route the actual mutation. No-op on `life` here.
          case 'age':
          case 'form':
          case 'fitness':
            break;
        }
        cascadeSteps.push(step);
        break;
      }

      case 'set_flag':
        next.flags = { ...next.flags, [e.flag]: e.value };
        break;

      case 'clear_flag': {
        const flags = { ...next.flags };
        delete flags[e.flag];
        next.flags = flags;
        break;
      }

      case 'schedule_event': {
        // Record the follow-up under the reserved schedule arc as an absolute
        // fireAtBeat (D-04). The selector reads this back to surface it when due.
        const arc = ensureArc(next.arcs, SCHEDULE_ARC, ctx.beatIndex);
        next.arcs = {
          ...next.arcs,
          [SCHEDULE_ARC]: {
            ...arc,
            active: true,
            data: { ...arc.data, [e.eventId]: ctx.beatIndex + e.inBeats },
          },
        };
        break;
      }

      case 'start_arc': {
        const arc = ensureArc(next.arcs, e.arc, ctx.beatIndex);
        next.arcs = {
          ...next.arcs,
          [e.arc]: { ...arc, active: true, startedBeat: ctx.beatIndex },
        };
        break;
      }

      case 'end_arc': {
        const arc = ensureArc(next.arcs, e.arc, ctx.beatIndex);
        next.arcs = { ...next.arcs, [e.arc]: { ...arc, active: false } };
        break;
      }

      case 'set_arc_data': {
        const arc = ensureArc(next.arcs, e.arc, ctx.beatIndex);
        next.arcs = {
          ...next.arcs,
          [e.arc]: { ...arc, data: { ...arc.data, [e.key]: e.value } },
        };
        break;
      }

      case 'grant_entity': {
        // Generic grant hook — 03-03/03-04 own the procedural generation math
        // (partner attrs, asset bands, sponsor terms). For THIS plan record the
        // grant intent on a flag so the engine + selector are exercised; the
        // concrete entity is materialized by the system module that owns it.
        next.flags = { ...next.flags, [`granted_${e.kind}`]: true };
        break;
      }

      case 'terminate_sponsors': {
        // Push one money cascade step per terminated deal (D-03), then clear them.
        for (const s of next.money.sponsors) {
          const step: CascadeStep = { systemId: 'money', delta: -s.payPerMonth };
          if (e.narrateKey !== undefined) step.narrateKey = e.narrateKey;
          cascadeSteps.push(step);
        }
        next.money = { ...next.money, sponsors: [] };
        break;
      }

      case 'apply_injury': {
        // Generic state mutation; 03-04 wires the precise recovery + proneness
        // formula. The recovery-matchday count is exposed via RECOVERY_MATCHDAYS.
        next.health = {
          ...next.health,
          injury: {
            severity: e.severity,
            recoveryMatchdaysRemaining: RECOVERY_MATCHDAYS[e.severity],
            lasting: e.severity === 'careerThreatening',
          },
        };
        cascadeSteps.push({ systemId: 'health', delta: -RECOVERY_MATCHDAYS[e.severity] });
        break;
      }

      case 'adjust_proneness':
        next.health = {
          ...next.health,
          proneness: clamp(0, 1, next.health.proneness + e.delta),
        };
        break;

      case 'resolve_affair_discovery': {
        // High-level resolver — 03-03 owns the affair-discovery math (exposure
        // roll → consequences). Generic effect here: end the affair arc + flag
        // the discovery so downstream gating/cascades can react.
        const affair = ensureArc(next.arcs, 'affair', ctx.beatIndex);
        next.arcs = { ...next.arcs, affair: { ...affair, active: false } };
        next.flags = { ...next.flags, affair_discovered: true };
        cascadeSteps.push({ systemId: 'relationships', delta: 0, narrateKey: 'affair.discovered' });
        break;
      }

      case 'apply_divorce_settlement': {
        // High-level resolver — 03-03 owns the proportional split + alimony math
        // (D-31). Generic effect here: clear the partner + flag the divorce so the
        // money/relationships cascade is narrated; the € split is 03-03's.
        next.relationships = { ...next.relationships, partner: null };
        next.flags = { ...next.flags, divorced: true, married: false };
        cascadeSteps.push({ systemId: 'relationships', delta: 0, narrateKey: 'divorce.settled' });
        break;
      }

      default: {
        const _exhaustive: never = e;
        throw new Error(`applyEffects: unhandled op ${(_exhaustive as EffectT).op}`);
      }
    }
  }

  return { life: next, cascadeSteps };
}
