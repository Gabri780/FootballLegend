import type Prando from 'prando';

/**
 * Sample a non-negative integer from a Poisson distribution with the given
 * `lambda` using **Knuth's algorithm** (CD-04). Deterministic given the `rng`
 * stream — consumes a variable number of draws per call, but the count is a pure
 * function of the seed + lambda, so two identically-seeded streams produce
 * byte-identical results (SC5).
 *
 * The `rng` passed in is a named Prando sub-stream (always `rng.match` for match
 * outcomes) so flavor/world draws never perturb match results.
 */
export function samplePoissonInt(rng: Prando, lambda: number): number {
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng.next();
  } while (p > L);
  return k - 1;
}
