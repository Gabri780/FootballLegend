import type { Player } from '../entities';
import { clampTier } from '../economy/scales';

/**
 * CD-04 (D-17/D-18) — player market value = a deterministic function of OVR, age
 * (individual peak curve, D-33), recent form, and contract years remaining.
 *
 * value = base(tier) · ovrMult(OVR) · ageMult(age, peakAge) · formMult(form) ·
 *         contractMult(yearsRemaining)
 *
 * PURE + deterministic — NO RNG, NO Date.now (mirrors the oneShotResolver
 * clamped-derivation discipline). Expressed in raw € (the UI divides to €M).
 *
 * The load-bearing property (D-18 meritocratic mobility): a young + elite player
 * yields a high value that funds the "from nowhere to the top" jump, while an
 * older player at the same OVR is worth less (his peak window is shorter).
 *
 * STARTER constants — the harness is the tuning oracle. Tune the CONSTANTS,
 * never the algorithm.
 */

/** Per-tier base € value the multipliers scale from. */
export const TIER_BASE_VALUE: Record<number, number> = {
  1: 30_000_000,
  2: 12_000_000,
  3: 5_000_000,
  4: 1_500_000,
  5: 400_000,
};

/** OVR above which the elite premium kicks in (value rises super-linearly). */
export const ELITE_OVR_THRESHOLD = 80;

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * OVR multiplier — flat-ish below the elite threshold, steeply convex above it
 * (an 80→90 jump is worth far more than a 60→70 jump). Centered so OVR 75 ≈ 1.0.
 */
function ovrMultiplier(ovr: number): number {
  const baseline = (ovr - 50) / 25; // OVR 75 → 1.0, OVR 50 → 0
  const linear = clamp(0.05, 5, baseline);
  if (ovr <= ELITE_OVR_THRESHOLD) return linear;
  // Elite premium: quadratic uplift above the threshold.
  const over = ovr - ELITE_OVR_THRESHOLD; // 0..19
  return linear + Math.pow(over / 10, 2) * 1.5;
}

/**
 * Age multiplier — peaks at the individual peak age and decays both before
 * (still developing) and after (declining). Younger-than-peak players keep a
 * high multiplier (potential premium); past-peak players decay faster.
 */
function ageMultiplier(age: number, peakAge: number): number {
  const d = age - peakAge;
  if (d === 0) return 1;
  if (d < 0) {
    // Below peak: a gentle ramp up toward 1.0 (young talent is still valuable).
    // 8 years below peak → ~0.7; right below peak → ~1.0.
    return clamp(0.6, 1, 1 + d * 0.04);
  }
  // Above peak: faster decay. 6 years past peak → ~0.4.
  return clamp(0.1, 1, 1 - d * 0.1);
}

/** Form multiplier — recent rating streak (z-ish), bounded so form never dominates. */
function formMultiplier(form: number): number {
  return clamp(0.7, 1.4, 1 + form * 0.12);
}

/**
 * Contract multiplier — drops toward 1.0 as years remaining → 0 (expiring /
 * near-free players are cheaper to acquire). A long deal commands a premium fee.
 */
function contractMultiplier(yearsRemaining: number): number {
  const y = clamp(0, 6, yearsRemaining);
  return clamp(0.55, 1.3, 0.7 + y * 0.12);
}

export interface MarketValueInput {
  player: Player;
  /** The player's club market-tier (1 giant … 5 minnow). */
  tier: number;
  /** Recent form signal (standardized rating streak; 0 = neutral). */
  form: number;
  /** The player's individual peak age (D-33). */
  peakAge: number;
}

/** Deterministic € market value (CD-04). */
export function computeMarketValue({ player, tier, form, peakAge }: MarketValueInput): number {
  const base = TIER_BASE_VALUE[clampTier(tier)];
  const value =
    base *
    ovrMultiplier(player.ovr) *
    ageMultiplier(player.age, peakAge) *
    formMultiplier(form) *
    contractMultiplier(player.contract.yearsRemaining);
  return Math.round(value);
}
