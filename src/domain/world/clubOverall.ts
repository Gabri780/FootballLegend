import type Prando from 'prando';

/**
 * 02-04 (WORLD-05 / D-16 / CD-05) — hybrid club-overall evolution.
 *
 * A club's "overall" is an INDEPENDENT rating with inertia that mean-reverts
 * slowly toward its squad strength (squad is an INPUT, not the whole value):
 *
 *   overall' = overall + α·(squadStrength − overall) + β·results + γ·finance + jitter
 *   α = 0.15 (mean-reversion toward squad), β = 0.05 (results), γ = 0.02 (finance)
 *   clamped to [40, 90]
 *
 * The inertia keeps prestige stable across a single bad season (a strong club
 * stays strong), decouples stature/budget from the current squad (a rich club can
 * rebuild), damps runaway feedback loops, and keeps the league-strength ordering
 * inside the SC4 invariant over 30 years. The discrete tier (1-5) DERIVES from the
 * overall by bucketing. Consumes ONLY `rng.clubeval` for a tiny cosmetic jitter.
 */

export const ALPHA_SQUAD = 0.15;
export const BETA_RESULTS = 0.05;
export const GAMMA_FINANCE = 0.02;
export const OVERALL_MIN = 40;
export const OVERALL_MAX = 90;

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface EvolveClubOverallInput {
  /** The club's current persistent overall (the inertia anchor). */
  overall: number;
  /** The current squad-mean OVR — the value the overall mean-reverts toward. */
  squadStrength: number;
  /** A season-results signal in [-1,1] (e.g. league finish vs expectation). */
  resultsSignal: number;
  /** A finance signal in [-1,1] (budget vs tier — stable, slow-moving). */
  financeSignal: number;
  /** rng.clubeval — a tiny ±0.5 jitter only (NOT a structural input). */
  rng: Prando;
}

/**
 * Evolve a single club's overall one season (CD-05). Pure + deterministic given
 * the rng. The results/finance signals are scaled to small magnitudes so inertia
 * (α toward squad) dominates — a strong club retains most of its overall after one
 * bad season.
 */
export function evolveClubOverall(input: EvolveClubOverallInput): number {
  const { overall, squadStrength, resultsSignal, financeSignal, rng } = input;
  const jitter = rng.next(-0.5, 0.5);
  const next =
    overall +
    ALPHA_SQUAD * (squadStrength - overall) +
    BETA_RESULTS * (resultsSignal * 10) +
    GAMMA_FINANCE * (financeSignal * 10) +
    jitter;
  return Math.round(clamp(OVERALL_MIN, OVERALL_MAX, next) * 100) / 100;
}

/**
 * Bucket a continuous overall into the discrete 1-5 tier (D-16). Higher overall →
 * lower (better) tier number, matching the content tier convention (1 = elite).
 */
export function tierFromOverall(overall: number): number {
  if (overall >= 82) return 1;
  if (overall >= 76) return 2;
  if (overall >= 70) return 3;
  if (overall >= 64) return 4;
  return 5;
}
