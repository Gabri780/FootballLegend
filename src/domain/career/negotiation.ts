import type Prando from 'prando';
import type { TransferOffer } from '../entities';

/**
 * D-05 — single counter-offer resolution. The player counters ONCE on wage +
 * length; the club responds yes or no. Pure single-shot resolution consuming
 * ONLY the passed `rng.negotiate` stream. The player's CHOICE to counter arrives
 * as a command (like advanceMatchday) — this module only resolves the club's
 * yes/no given the counter.
 *
 * Acceptance model: the club accepts with a probability that falls as the
 * counter's wage demand rises above the club's offered wage. A modest bump is
 * almost always accepted; an over-ambitious demand is almost always rejected
 * (the over-ambitious counter is MORE likely rejected — the test's invariant).
 *
 * STARTER constants — the harness is the tuning oracle.
 */

/** The player's single counter: a desired wage + contract length. */
export interface CounterOffer {
  wage: number;
  length: number;
}

export interface CounterResult {
  accepted: boolean;
  /** The countered terms when accepted; the ORIGINAL offer when rejected. */
  finalOffer: TransferOffer;
}

/** Wage-demand ratio at/below which the club always accepts (a "free" bump). */
export const FREE_BUMP_RATIO = 1.05;
/** Wage-demand ratio at/above which the club always rejects. */
export const HARD_REJECT_RATIO = 1.6;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Resolve a single counter-offer (D-05). Consumes exactly ONE draw from the
 * passed `rng.negotiate` stream so the outcome is deterministic per seed.
 */
export function resolveCounter(
  offer: TransferOffer,
  counter: CounterOffer,
  rng: Prando,
): CounterResult {
  const ratio = offer.wage > 0 ? counter.wage / offer.wage : 1;

  // Acceptance probability: 1.0 at/below the free-bump ratio, 0.0 at/above the
  // hard-reject ratio, linear in between.
  let acceptProb: number;
  if (ratio <= FREE_BUMP_RATIO) {
    acceptProb = 1;
  } else if (ratio >= HARD_REJECT_RATIO) {
    acceptProb = 0;
  } else {
    acceptProb = clamp01(1 - (ratio - FREE_BUMP_RATIO) / (HARD_REJECT_RATIO - FREE_BUMP_RATIO));
  }

  const roll = rng.next();
  const accepted = roll < acceptProb;

  const finalOffer: TransferOffer = accepted
    ? { ...offer, wage: counter.wage, length: counter.length }
    : offer;

  return { accepted, finalOffer };
}
