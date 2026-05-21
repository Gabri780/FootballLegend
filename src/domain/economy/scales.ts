/**
 * CD-10 — the €-economy scales per club tier (D-37). Transfers in millions of €,
 * wages in €/week. These are STARTER constants (the football-sim equivalent of
 * oneShotResolver's BASELINE_XG): the harness is the tuning oracle. Tune the
 * CONSTANTS, never the algorithm.
 *
 * In Phase 2 these are display / contract values that seed the Phase-3 economy —
 * they are NOT a balance-critical sim input here.
 *
 * Magnitudes are raw € integers (a tier-1 fee midpoint of €80M is 80_000_000).
 * The UI divides `fee` by 1e6 for the "€80M" display and shows `wage` as "€/wk".
 */

export interface TierBand {
  /** Transfer-fee band [min, max] in raw € (D-37: millions). */
  fee: [number, number];
  /** Weekly-wage band [min, max] in raw € (D-37: €/week). */
  wage: [number, number];
}

/** CD-10 €-tier scales — fee + wage bands per tier 1 (giant) → 5 (minnow). */
export const TIER_SCALES: Record<number, TierBand> = {
  1: { fee: [40_000_000, 120_000_000], wage: [120_000, 350_000] },
  2: { fee: [15_000_000, 45_000_000], wage: [50_000, 140_000] },
  3: { fee: [5_000_000, 20_000_000], wage: [25_000, 70_000] },
  4: { fee: [1_000_000, 8_000_000], wage: [10_000, 35_000] },
  5: { fee: [200_000, 3_000_000], wage: [4_000, 18_000] },
};

/** Clamp a tier to the supported [1,5] range. */
export function clampTier(tier: number): number {
  return Math.max(1, Math.min(5, Math.round(tier)));
}

/** Midpoint of a tier's wage band (the deterministic baseline a scale starts from). */
export function tierWageMidpoint(tier: number): number {
  const [lo, hi] = TIER_SCALES[clampTier(tier)].wage;
  return Math.round((lo + hi) / 2);
}

/** Midpoint of a tier's transfer-fee band. */
export function tierFeeMidpoint(tier: number): number {
  const [lo, hi] = TIER_SCALES[clampTier(tier)].fee;
  return Math.round((lo + hi) / 2);
}

/**
 * Format a raw € amount for display (D-37). Millions → "€80.0M"; thousands →
 * "€150k"; smaller → "€500". Locale-agnostic so it works with i18n interpolation
 * (the symbol/format itself is content the t() layer wraps).
 */
export function formatEuro(amount: number): string {
  if (amount >= 1_000_000) {
    return `€${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    return `€${Math.round(amount / 1_000)}k`;
  }
  return `€${Math.round(amount)}`;
}
