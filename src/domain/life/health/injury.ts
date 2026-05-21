import type Prando from 'prando';
import type { InjuryStateV3T } from '@/persistence/schema';

/**
 * 03-04 Task 3 — the injury engine (D-21 / D-22 / Pitfall 2 / LIFE-HEALTH-01/04).
 *
 * `rollInjury` is modulated by the HIDDEN injury-proneness (D-22), match/training
 * LOAD, and AGE — and is deterministic from the seeded `rng.injuryRoll` stream.
 * Recovery is denominated in MATCHDAYS (Pitfall 2 — the football clock's unit, so
 * `advanceMatchday` can gate availability cleanly), NOT months. A serious injury
 * with bad luck can PERMANENTLY raise proneness (D-22 "became injury-prone after
 * that knee"). Lifestyle MILDLY modulates the EXISTING peakAge decline curve
 * (D-23) — it never replaces it.
 *
 * Pure: no store/ui imports; RNG injected.
 */

/** Tunable injury constants (CD-04). */
const INJURY_CONSTANTS = {
  /** Floor per-beat injury probability at minimum proneness/load. */
  base: 0.04,
  /** Proneness weight (hidden 0-1 modulator — the dominant signal, D-22). */
  pronenessWeight: 0.18,
  /** Load weight (0-1 match/training intensity). */
  loadWeight: 0.06,
  /** Age weight: risk climbs past ~30. */
  ageWeight: 0.004, // *(age-28) clamped to >=0
  /** Recovery matchdays by severity (Pitfall 2 — MATCHDAYS, not months). */
  recoveryBySeverity: {
    minor: 2,
    moderate: 6,
    serious: 14,
    careerThreatening: 30,
  } as const,
  /** Permanent proneness drift on a serious+ injury (D-22). */
  pronenessDriftSerious: 0.04,
  pronenessDriftCareerThreatening: 0.09,
} as const;

type Severity = InjuryStateV3T['severity'];

export interface InjuryRollResult {
  injury: InjuryStateV3T | null;
  /** Permanent proneness change (>0 only on a bad serious+ injury — D-22). */
  pronenessDelta: number;
}

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Map a severity roll [0,1] to a severity band (most injuries are minor). */
function severityFromRoll(r: number): Severity {
  if (r < 0.6) return 'minor';
  if (r < 0.88) return 'moderate';
  if (r < 0.98) return 'serious';
  return 'careerThreatening';
}

/**
 * Roll for an injury this beat. `proneness` 0-1 (hidden), `load` 0-1, `age` years.
 * Returns the injury (or null) + any permanent proneness drift. Deterministic.
 */
export function rollInjury(
  proneness: number,
  load: number,
  age: number,
  rng: Prando,
): InjuryRollResult {
  const c = INJURY_CONSTANTS;
  const ageExcess = Math.max(0, age - 28);
  const prob = clamp(
    0,
    1,
    c.base + proneness * c.pronenessWeight + load * c.loadWeight + ageExcess * c.ageWeight,
  );

  if (rng.next() >= prob) {
    return { injury: null, pronenessDelta: 0 };
  }

  // Injured — roll severity (independent draw from the same seeded stream).
  const severity = severityFromRoll(rng.next());
  const recoveryMatchdaysRemaining = c.recoveryBySeverity[severity];

  let pronenessDelta = 0;
  let lasting = false;
  if (severity === 'serious' || severity === 'careerThreatening') {
    // Bad-luck drift: a further roll decides whether this injury leaves a mark.
    const driftRoll = rng.next();
    const driftChance = severity === 'careerThreatening' ? 0.6 : 0.35;
    if (driftRoll < driftChance) {
      pronenessDelta =
        severity === 'careerThreatening'
          ? c.pronenessDriftCareerThreatening
          : c.pronenessDriftSerious;
      lasting = true;
    }
  }

  return {
    injury: { severity, recoveryMatchdaysRemaining, lasting },
    pronenessDelta,
  };
}

/**
 * The matchday tick (Pitfall 2): decrement recovery by one matchday. Returns the
 * updated injury, or `null` once recovered (the player is available again). A
 * `lasting` injury still clears its absence — the lasting mark is the proneness
 * drift already applied at roll time, not a permanent absence.
 */
export function decrementRecovery(injury: InjuryStateV3T | null): InjuryStateV3T | null {
  if (!injury) return null;
  const remaining = injury.recoveryMatchdaysRemaining - 1;
  if (remaining <= 0) return null;
  return { ...injury, recoveryMatchdaysRemaining: remaining };
}

/**
 * MILD lifestyle modulation of the EXISTING peakAge decline (D-23 / LIFE-HEALTH-02/04).
 * Returns a multiplier the EOS aging delta applies to its decline factor — bounded
 * to a small ±15% band so lifestyle is a subtle aesthetic/social sandbox, never a
 * strict athletic optimum. Elite diet + intense training slightly SLOWS decline
 * (multiplier < 1); poor + slacking slightly accelerates it (> 1).
 */
export function lifestyleDeclineMultiplier(
  diet: 'poor' | 'normal' | 'elite',
  training: 'slacking' | 'normal' | 'intense',
): number {
  const dietPts = diet === 'elite' ? -0.07 : diet === 'poor' ? 0.07 : 0;
  const trainPts = training === 'intense' ? -0.06 : training === 'slacking' ? 0.06 : 0;
  return clamp(0.85, 1.15, 1 + dietPts + trainPts);
}
