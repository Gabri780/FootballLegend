import { Rng, PHASE3_SUBSTREAMS } from '@/domain/rng';

/**
 * 03-01 Task 1 (Sim integrity — Pitfall 1) — the 6 new Phase-3 RNG sub-streams.
 *
 * The four life systems each need their own deterministic randomness surface so
 * a life roll never perturbs the SC5-pinned match outcomes. These streams are
 * name-derived (a pure function of the numeric seed), so they consume ZERO base
 * draws — the locked resume contract (snapshot/fromSnapshot) is untouched and
 * baseState MUST stay at 3.
 */

const SEED = 'phase3-substream-test';

function firstN(draw: () => number, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(draw());
  return out;
}

describe('Rng Phase-3 sub-streams (03-01 Task 1)', () => {
  it('exports PHASE3_SUBSTREAMS with exactly the 6 listed names', () => {
    expect([...PHASE3_SUBSTREAMS]).toEqual([
      'lifeRoll',
      'affairRisk',
      'injuryRoll',
      'investment',
      'sponsor',
      'mental',
    ]);
  });

  it('a fresh Rng leaves baseState at 3 (the 6 new streams consume ZERO base draws)', () => {
    const rng = new Rng(SEED);
    expect(rng.snapshot().baseState).toBe(3);
  });

  it('exposes the 6 sub-streams as defined Prando instances', () => {
    const rng = new Rng(SEED);
    for (const name of PHASE3_SUBSTREAMS) {
      const stream = (rng as unknown as Record<string, { next: () => number }>)[name];
      expect(stream).toBeDefined();
      expect(typeof stream.next).toBe('function');
    }
  });

  it('the 6 sub-streams are mutually independent (different first draws)', () => {
    const rng = new Rng(SEED);
    const firstDraws = [
      rng.lifeRoll.next(),
      rng.affairRisk.next(),
      rng.injuryRoll.next(),
      rng.investment.next(),
      rng.sponsor.next(),
      rng.mental.next(),
    ];
    // All six first draws are pairwise distinct — they are not the same stream.
    expect(new Set(firstDraws).size).toBe(firstDraws.length);
  });

  it('drawing from the new sub-streams does NOT advance the base resume cursor', () => {
    const rng = new Rng(SEED);
    rng.lifeRoll.next();
    rng.injuryRoll.next();
    rng.mental.next();
    expect(rng.snapshot().baseState).toBe(3);
  });

  it('fromSnapshot reproduces identical lifeRoll draws (resume contract holds)', () => {
    const rng = new Rng(SEED);
    const original = firstN(() => rng.lifeRoll.next(), 5);
    const restored = Rng.fromSnapshot(rng.snapshot());
    expect(firstN(() => restored.lifeRoll.next(), 5)).toEqual(original);
  });

  it('two Phase-3 streams from the same seed produce different sequences', () => {
    const rng = new Rng(SEED);
    const a = firstN(() => rng.affairRisk.next(), 3);
    const rng2 = new Rng(SEED);
    const b = firstN(() => rng2.sponsor.next(), 3);
    expect(a).not.toEqual(b);
  });
});
