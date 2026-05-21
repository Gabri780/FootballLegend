/**
 * 03-04 Task 1 — divorce settlement (D-16 / LIFE-REL-04 / SC2).
 *
 * Divorce produces a PROPORTIONAL asset split scaled by marriage length (no
 * prenup in v1 — deferred), plus alimony paid over time (raised by children),
 * plus a temporary mental/form hit. A long marriage on a high net worth is a
 * real RISK-OF-RUIN path (SC2): the split can reach ~half the fortune.
 *
 * Pure + deterministic (no RNG): the settlement is a function of the inputs
 * only. Constants are tunable (CD-04 — tune the CONSTANTS, never the formula).
 * The € amounts are raw integers (RESEARCH D-37 magnitudes); the caller debits
 * the ledger and applies the mental hit (the cascade lives in 03-05).
 */

/** Tunable settlement constants (CD-04). */
const DIVORCE_CONSTANTS = {
  /** Floor split fraction even on a short marriage (no prenup). */
  minSplitFraction: 0.15,
  /** Max split fraction a very long marriage reaches (a ruin-magnitude split). */
  maxSplitFraction: 0.5,
  /** Beats of marriage at which the split fraction saturates to the max. */
  saturationBeats: 96, // ~10 monthly-beat seasons
  /** Alimony as a fraction of the split, paid PER BEAT. */
  alimonyFractionOfSplit: 0.01,
  /** Per-beat alimony uplift when children are involved (child support). */
  childSupportMultiplier: 1.6,
  /** Temporary mental hit (0-100 meter points). */
  mentalHit: 18,
} as const;

export interface DivorceSettlement {
  /** One-off asset split debited from net worth (raw €). */
  split: number;
  /** Recurring alimony debited each beat (raw €). */
  alimonyPerBeat: number;
  /** Temporary mental-meter hit (0-100 points, applied once). */
  mentalHit: number;
}

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Settle a divorce. `netWorth` is the player's current fortune, `marriageLengthBeats`
 * the duration married (longer = larger proportion split), `hasChildren` raises
 * the alimony obligation (child support).
 */
export function settleDivorce(
  netWorth: number,
  marriageLengthBeats: number,
  hasChildren: boolean,
): DivorceSettlement {
  const c = DIVORCE_CONSTANTS;
  // Split fraction ramps from min -> max over the saturation window.
  const lengthRatio = clamp(0, 1, marriageLengthBeats / c.saturationBeats);
  const splitFraction =
    c.minSplitFraction + (c.maxSplitFraction - c.minSplitFraction) * lengthRatio;

  // Never split more than the fortune at hand (clamps a zero/negative net worth to 0).
  const split = Math.max(0, Math.round(Math.max(0, netWorth) * splitFraction));

  let alimonyPerBeat = Math.round(split * c.alimonyFractionOfSplit);
  if (hasChildren) {
    alimonyPerBeat = Math.round(alimonyPerBeat * c.childSupportMultiplier);
    // Child support has a floor even when the split is small, so a low-net-worth
    // divorce with children still carries a real recurring obligation.
    alimonyPerBeat = Math.max(alimonyPerBeat, 1);
  }

  return {
    split,
    alimonyPerBeat,
    mentalHit: c.mentalHit,
  };
}
