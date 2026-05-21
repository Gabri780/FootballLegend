import { settleDivorce } from '@/domain/life/relationships/divorce';

/**
 * 03-04 Task 1 — divorce settlement (D-16 / LIFE-REL-04). A proportional asset
 * split + alimony + a temporary mental hit; a long marriage with high net worth
 * is a real risk-of-ruin path (SC2).
 */

describe('settleDivorce — proportional split + alimony (D-16 / SC2)', () => {
  it('returns a proportional split, alimonyPerBeat and a mental hit', () => {
    const r = settleDivorce(10_000_000, 24, false);
    expect(r.split).toBeGreaterThan(0);
    expect(r.alimonyPerBeat).toBeGreaterThanOrEqual(0);
    expect(r.mentalHit).toBeGreaterThan(0);
    // The split never exceeds the net worth at hand.
    expect(r.split).toBeLessThanOrEqual(10_000_000);
  });

  it('a longer marriage splits a larger proportion', () => {
    const short = settleDivorce(10_000_000, 6, false);
    const long = settleDivorce(10_000_000, 60, false);
    expect(long.split).toBeGreaterThan(short.split);
  });

  it('children raise the alimony obligation', () => {
    const noKids = settleDivorce(10_000_000, 36, false);
    const kids = settleDivorce(10_000_000, 36, true);
    expect(kids.alimonyPerBeat).toBeGreaterThan(noKids.alimonyPerBeat);
  });

  it('a long, high-net-worth, no-prenup divorce is a ruin-magnitude split (SC2)', () => {
    // A long marriage can split close to half the fortune — a real risk-of-ruin path.
    const r = settleDivorce(20_000_000, 120, true);
    expect(r.split).toBeGreaterThanOrEqual(20_000_000 * 0.4);
  });

  it('is deterministic (pure function — same inputs -> same result)', () => {
    expect(settleDivorce(5_000_000, 48, true)).toEqual(settleDivorce(5_000_000, 48, true));
  });

  it('clamps gracefully on a zero / negative net worth', () => {
    const r = settleDivorce(0, 24, false);
    expect(r.split).toBe(0);
    expect(r.mentalHit).toBeGreaterThan(0);
  });
});
