import { Rng, PHASE5_SUBSTREAMS } from '@/domain/rng';

/**
 * 05-01 Task 1 (Sim integrity — Pitfall 1) — the Phase-5 `liveMatch` RNG
 * sub-stream. The live presentation layer needs its own deterministic randomness
 * surface so live texture never perturbs the SC5-pinned aggregate match outcomes.
 * The stream is name-derived (a pure function of the numeric seed), so it consumes
 * ZERO base draws — the locked resume contract (snapshot/fromSnapshot) is untouched
 * and baseState MUST stay at 3.
 */

const SEED = 'phase5-substream-test';

function firstN(draw: () => number, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(draw());
  return out;
}

describe('Rng Phase-5 sub-stream (05-01 Task 1)', () => {
  it('exports PHASE5_SUBSTREAMS with exactly the listed names', () => {
    expect([...PHASE5_SUBSTREAMS]).toEqual(['liveMatch']);
  });

  it('a fresh Rng leaves baseState at 3 (the liveMatch stream consumes ZERO base draws)', () => {
    const rng = new Rng(SEED);
    expect(rng.snapshot().baseState).toBe(3);
  });

  it('exposes liveMatch as a defined Prando instance', () => {
    const rng = new Rng(SEED);
    expect(rng.liveMatch).toBeDefined();
    expect(typeof rng.liveMatch.next).toBe('function');
  });

  it('drawing from liveMatch does NOT advance the base resume cursor', () => {
    const rng = new Rng(SEED);
    rng.liveMatch.next();
    rng.liveMatch.next();
    rng.liveMatch.next();
    expect(rng.snapshot().baseState).toBe(3);
  });

  it('two Rng instances from the same seed produce identical liveMatch sequences', () => {
    const a = firstN(() => new Rng(SEED).liveMatch.next(), 1);
    const rng1 = new Rng(SEED);
    const rng2 = new Rng(SEED);
    expect(firstN(() => rng1.liveMatch.next(), 8)).toEqual(firstN(() => rng2.liveMatch.next(), 8));
    expect(a.length).toBe(1);
  });

  it('liveMatch is independent of match/cont/intl (different sequences)', () => {
    const rng = new Rng(SEED);
    const live = firstN(() => rng.liveMatch.next(), 4);
    const rng2 = new Rng(SEED);
    const cont = firstN(() => rng2.cont.next(), 4);
    const rng3 = new Rng(SEED);
    const intl = firstN(() => rng3.intl.next(), 4);
    const rng4 = new Rng(SEED);
    const match = firstN(() => rng4.match.next(), 4);
    expect(live).not.toEqual(cont);
    expect(live).not.toEqual(intl);
    expect(live).not.toEqual(match);
  });

  it('fromSnapshot reproduces identical liveMatch draws (resume contract holds)', () => {
    const rng = new Rng(SEED);
    const original = firstN(() => rng.liveMatch.next(), 5);
    const restored = Rng.fromSnapshot(rng.snapshot());
    expect(firstN(() => restored.liveMatch.next(), 5)).toEqual(original);
  });
});
