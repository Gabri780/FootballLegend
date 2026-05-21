import Prando from 'prando';
import { evolveClubOverall, tierFromOverall } from '@/domain/world/clubOverall';

/**
 * 02-04 (WORLD-05 / D-16 / CD-05) — hybrid club-overall evolution tests.
 * Inertia + mean-reversion toward squad strength; deterministic given rng.clubeval.
 */
describe('evolveClubOverall (CD-05)', () => {
  it('mean-reverts slowly toward squad strength (does not jump)', () => {
    // A club with overall 85 but a weakened squad (75) drifts DOWN, but only by
    // ~α·(75-85) ≈ -1.5, not all the way — inertia.
    const next = evolveClubOverall({
      overall: 85,
      squadStrength: 75,
      resultsSignal: 0,
      financeSignal: 0,
      rng: new Prando('a'),
    });
    expect(next).toBeLessThan(85);
    expect(next).toBeGreaterThan(82); // retains most of its overall
  });

  it('inertia: a strong club after ONE bad season keeps most of its overall', () => {
    // Strong club (84), bad results (-1), squad still strong (83).
    const next = evolveClubOverall({
      overall: 84,
      squadStrength: 83,
      resultsSignal: -1,
      financeSignal: 1,
      rng: new Prando('b'),
    });
    expect(next).toBeGreaterThan(82); // a single bad season barely dents it
  });

  it('clamps to [40,90]', () => {
    const high = evolveClubOverall({ overall: 90, squadStrength: 99, resultsSignal: 1, financeSignal: 1, rng: new Prando('c') });
    const low = evolveClubOverall({ overall: 40, squadStrength: 30, resultsSignal: -1, financeSignal: -1, rng: new Prando('d') });
    expect(high).toBeLessThanOrEqual(90);
    expect(low).toBeGreaterThanOrEqual(40);
  });

  it('is deterministic per seed', () => {
    const args = { overall: 70, squadStrength: 72, resultsSignal: 0.5, financeSignal: 0.2 };
    const a = evolveClubOverall({ ...args, rng: new Prando('s') });
    const b = evolveClubOverall({ ...args, rng: new Prando('s') });
    expect(a).toBe(b);
  });

  it('tierFromOverall buckets the continuous overall into 1-5 (D-16)', () => {
    expect(tierFromOverall(85)).toBe(1);
    expect(tierFromOverall(78)).toBe(2);
    expect(tierFromOverall(72)).toBe(3);
    expect(tierFromOverall(65)).toBe(4);
    expect(tierFromOverall(50)).toBe(5);
  });

  it('over 20 seasons the league-ordering stays stable (SC4 precondition)', () => {
    // Three "leagues" with distinct starting strengths. Each season every club
    // mean-reverts toward a noisy squad strength; assert the mean-overall ORDER of
    // the leagues never flips over 20 seasons (no minnow league overtaking).
    const leagues = {
      top: { clubs: [88, 86, 84, 82], squads: [87, 85, 83, 81] },
      mid: { clubs: [76, 74, 72, 70], squads: [75, 73, 71, 69] },
      low: { clubs: [64, 62, 60, 58], squads: [63, 61, 59, 57] },
    };
    let state = {
      top: [...leagues.top.clubs],
      mid: [...leagues.mid.clubs],
      low: [...leagues.low.clubs],
    };
    const meanOf = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    for (let season = 0; season < 20; season++) {
      const rng = new Prando(`season-${season}`);
      for (const key of ['top', 'mid', 'low'] as const) {
        const squads = leagues[key].squads;
        state[key] = state[key].map((ovr, i) =>
          evolveClubOverall({
            overall: ovr,
            squadStrength: squads[i],
            resultsSignal: rng.next(-1, 1),
            financeSignal: 0.2,
            rng,
          }),
        );
      }
      const mTop = meanOf(state.top);
      const mMid = meanOf(state.mid);
      const mLow = meanOf(state.low);
      expect(mTop).toBeGreaterThan(mMid);
      expect(mMid).toBeGreaterThan(mLow);
    }
  });
});
