/**
 * 03-03 (D-19 / LIFE-MONEY-04) — risk/reward investments.
 *
 * A deterministic, BOUNDED risk/reward roll consumed from the injected
 * `rng.investment` sub-stream (never Math.random — T-03-07; the same-seed
 * reproducibility test is the golden invariant). An outcome can MULTIPLY the
 * principal (payout up to `principal * maxMultiplier`) or WIPE OUT to 0 (a
 * fraction of rolls — the risk-of-ruin path, SC2). Tune the CONSTANTS, never
 * the algorithm (the scales.ts discipline).
 *
 * Pure boundary: type-only import from the persistence schema + the Prando type;
 * NO store / ui / persistence-runtime imports.
 */
import type Prando from 'prando';
import type { InvestmentV3T } from '@/persistence/schema';

type InvestmentKind = InvestmentV3T['kind'];

/**
 * Per-kind tuning bands (CD-04 starter constants — harness-tuned via 03-07):
 *  - `mult`: the [min, max] multiplier band the bounded roll samples within.
 *  - `wipeChance`: probability the investment wipes to 0 (higher = riskier).
 *  - `beats`: how many monthly beats the investment matures over.
 * Crypto is the highest-variance / highest-wipe; property the safest.
 */
export const INVESTMENT_PARAMS: Record<
  InvestmentKind,
  { mult: [number, number]; wipeChance: number; beats: number }
> = {
  stocks: { mult: [0.6, 1.8], wipeChance: 0.08, beats: 3 },
  business: { mult: [0.3, 2.5], wipeChance: 0.18, beats: 4 },
  crypto: { mult: [0.0, 3.0], wipeChance: 0.3, beats: 2 },
  property: { mult: [0.9, 1.6], wipeChance: 0.03, beats: 6 },
};

/** Construct a schema-valid investment with a bounded multiplier range. */
export function makeInvestment(
  kind: InvestmentKind,
  principal: number,
): InvestmentV3T {
  const params = INVESTMENT_PARAMS[kind];
  return {
    kind,
    principal: Math.round(principal),
    minMultiplier: params.mult[0],
    maxMultiplier: params.mult[1],
    beatsRemaining: params.beats,
  };
}

export interface InvestmentOutcome {
  /** € payout returned to net worth (0 when wiped out, else principal * roll). */
  payout: number;
  /** True when the investment wiped out entirely (payout 0). */
  wipedOut: boolean;
}

/**
 * Resolve an investment deterministically from the injected `rng.investment`
 * sub-stream. First rolls the wipe-out chance (keyed off the investment kind's
 * params), then — if it survives — samples a bounded multiplier in
 * [minMultiplier, maxMultiplier]. Always reads exactly two draws so the stream
 * position is stable + reproducible.
 */
export function resolveInvestment(
  inv: InvestmentV3T,
  rng: Prando,
): InvestmentOutcome {
  // Look up the wipe chance from the kind's params (the persisted investment
  // carries only the multiplier band; the wipe chance is a tuning constant).
  const wipeChance = INVESTMENT_PARAMS[inv.kind]?.wipeChance ?? 0.1;

  // Draw 1 — wipe-out roll (consumed first, always).
  const wipeRoll = rng.next(0, 1);
  // Draw 2 — multiplier sample (consumed always, for a stable stream position).
  const multRoll = rng.next(inv.minMultiplier, inv.maxMultiplier);

  if (wipeRoll < wipeChance) {
    return { payout: 0, wipedOut: true };
  }
  const payout = Math.round(inv.principal * multRoll);
  return { payout, wipedOut: false };
}
