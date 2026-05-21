import type Prando from 'prando';
import type { InjuryStateV3T } from '@/persistence/schema';

/**
 * 03-04 Task 3 — surgery-vs-conservative decision with OUTCOME VARIANCE (D-25 /
 * LIFE-HEALTH-05).
 *
 * Two deterministic outcome distributions for resolving a serious injury:
 *  - SURGERY: longer recovery, BETTER prognosis (lower recurrence/lasting risk,
 *    less proneness drift). Costs more € (debited via the ledger in 03-05).
 *  - CONSERVATIVE: cheaper + faster recovery, HIGHER recurrence (lasting effect)
 *    and more proneness drift.
 * Both connect injury <-> proneness (D-22). Deterministic from `rng.injuryRoll`.
 *
 * Pure: no store/ui imports; RNG injected. Cost is NOT applied here (the ledger
 * in 03-05 owns money); this returns only the medical outcome.
 */

/** Tunable surgery/conservative constants (CD-04). */
const SURGERY_CONSTANTS = {
  surgery: {
    /** Recovery = base matchdays + a longer rehab tail. */
    recoveryBase: 1.6, // multiplier on the injury's recovery matchdays
    recoveryJitter: 6,
    /** Probability the injury leaves a lasting effect (lower — better prognosis). */
    lastingChance: 0.12,
    /** Proneness drift when a lasting effect occurs. */
    pronenessDrift: 0.03,
  },
  conservative: {
    recoveryBase: 1.0,
    recoveryJitter: 4,
    /** Higher recurrence risk (D-25 — the cheap/fast path costs you long-term). */
    lastingChance: 0.4,
    pronenessDrift: 0.06,
  },
} as const;

export interface SurgeryOutcome {
  recoveryMatchdays: number;
  lastingEffect: boolean;
  /** Permanent proneness change (>0 only on a lasting effect — D-22 link). */
  pronenessDelta: number;
}

function resolve(
  injury: InjuryStateV3T,
  rng: Prando,
  cfg: { recoveryBase: number; recoveryJitter: number; lastingChance: number; pronenessDrift: number },
): SurgeryOutcome {
  const recoveryMatchdays = Math.round(
    injury.recoveryMatchdaysRemaining * cfg.recoveryBase + rng.next(0, cfg.recoveryJitter),
  );
  const lastingEffect = rng.next() < cfg.lastingChance;
  const pronenessDelta = lastingEffect ? cfg.pronenessDrift : 0;
  return { recoveryMatchdays, lastingEffect, pronenessDelta };
}

/** Surgery path — longer recovery, better prognosis (D-25). */
export function resolveSurgery(injury: InjuryStateV3T, rng: Prando): SurgeryOutcome {
  return resolve(injury, rng, SURGERY_CONSTANTS.surgery);
}

/** Conservative path — faster + cheaper, higher recurrence (D-25). */
export function resolveConservative(injury: InjuryStateV3T, rng: Prando): SurgeryOutcome {
  return resolve(injury, rng, SURGERY_CONSTANTS.conservative);
}
