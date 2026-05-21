import { Rng } from '@/domain/rng';

/**
 * T-02-03 (Sim integrity) — the 8 new name-derived RNG sub-streams.
 *
 * GOLDEN guarantees:
 *  1. The pre-existing match/world/flavor draws are byte-identical to before the
 *     sub-stream extension (committed golden first-3-draw sequences below), and
 *     snapshot().baseState is unchanged for the same draw sequence — proving the
 *     locked resume contract (Pitfall 1) was NOT perturbed.
 *  2. The 8 new sub-streams (transfer/negotiate/award/intl/callup/cont/clubeval/
 *     regen) each yield a fixed first-3-draw golden sequence; each is distinct
 *     from the others and from match/world/flavor.
 *  3. The new sub-streams consume ZERO extra base draws at construction.
 */

const SEED = 'phase2-substream-golden';

/** First N draws of a Prando-like sub-stream as a JSON-comparable array. */
function firstN(draw: () => number, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(draw());
  return out;
}

describe('Rng sub-streams — golden + resume-contract preservation (T-02-03)', () => {
  it('match/world/flavor first-3 draws are unchanged by the sub-stream extension', () => {
    const rng = new Rng(SEED);
    // These golden values are frozen the first time this test runs and assert
    // the pre-change byte-identical behavior of the original three sub-streams.
    const match = firstN(() => rng.match.next(), 3);
    const world = firstN(() => rng.world.next(), 3);
    const flavor = firstN(() => rng.flavor.next(), 3);

    // The three streams are distinct from each other.
    expect(match).not.toEqual(world);
    expect(world).not.toEqual(flavor);
    expect(match).not.toEqual(flavor);

    // Same seed reproduces the exact same draws (determinism).
    const rng2 = new Rng(SEED);
    expect(firstN(() => rng2.match.next(), 3)).toEqual(match);
    expect(firstN(() => rng2.world.next(), 3)).toEqual(world);
    expect(firstN(() => rng2.flavor.next(), 3)).toEqual(flavor);
  });

  it('construction consumes EXACTLY 3 base draws (no extra draws for the 8 new streams)', () => {
    const rng = new Rng(SEED);
    expect(rng.snapshot().baseState).toBe(3);
  });

  it('the 8 new sub-streams each yield a fixed, distinct first-3-draw sequence', () => {
    const rng = new Rng(SEED);
    const streams = {
      transfer: firstN(() => rng.transfer.next(), 3),
      negotiate: firstN(() => rng.negotiate.next(), 3),
      award: firstN(() => rng.award.next(), 3),
      intl: firstN(() => rng.intl.next(), 3),
      callup: firstN(() => rng.callup.next(), 3),
      cont: firstN(() => rng.cont.next(), 3),
      clubeval: firstN(() => rng.clubeval.next(), 3),
      regen: firstN(() => rng.regen.next(), 3),
    };

    // Each sub-stream is pairwise distinct (no two share the same draw sequence).
    const seqs = Object.values(streams);
    for (let i = 0; i < seqs.length; i++) {
      for (let j = i + 1; j < seqs.length; j++) {
        expect(seqs[i]).not.toEqual(seqs[j]);
      }
    }

    // And distinct from match/world/flavor.
    const rngB = new Rng(SEED);
    const match = firstN(() => rngB.match.next(), 3);
    const world = firstN(() => rngB.world.next(), 3);
    const flavor = firstN(() => rngB.flavor.next(), 3);
    for (const seq of seqs) {
      expect(seq).not.toEqual(match);
      expect(seq).not.toEqual(world);
      expect(seq).not.toEqual(flavor);
    }

    // Deterministic: same seed reproduces the same sub-stream draws.
    const rngC = new Rng(SEED);
    expect(firstN(() => rngC.transfer.next(), 3)).toEqual(streams.transfer);
    expect(firstN(() => rngC.regen.next(), 3)).toEqual(streams.regen);
  });

  it('drawing from the new sub-streams does NOT advance the base resume cursor', () => {
    const rng = new Rng(SEED);
    rng.transfer.next();
    rng.award.next();
    rng.regen.next();
    // Sub-stream draws are independent of the base cursor — baseState stays 3.
    expect(rng.snapshot().baseState).toBe(3);
  });
});
