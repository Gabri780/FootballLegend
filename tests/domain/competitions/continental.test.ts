import { Rng } from '@/domain/rng';
import { createWorld } from '@/domain/world/init';
import { deriveClubOveralls } from '@/domain/world/clubStrength';
import { resolveContinental, allocateSlots } from '@/domain/competitions/continental';
import { FORMATS } from '@/domain/competitions/tournament';

describe('resolveContinental (D-15 / WORLD-03)', () => {
  it('allocates exactly 32 slots across leagues, stronger leagues getting more', () => {
    const leagues = ['A', 'B', 'C'];
    const strengths = { A: 80, B: 70, C: 60 };
    const counts = { A: 20, B: 20, C: 20 };
    const slots = allocateSlots(leagues, strengths, counts);
    const total = Object.values(slots).reduce((a, b) => a + b, 0);
    expect(total).toBe(FORMATS.continental.teamCount); // 32
    expect(slots.A).toBeGreaterThanOrEqual(slots.B);
    expect(slots.B).toBeGreaterThanOrEqual(slots.C);
  });

  it('caps a league at its own club count and fills the remainder from others', () => {
    // A is strongest but has only 4 clubs; the cap pushes its surplus to B/C so
    // the 32 slots still fill (total capacity 4+20+20 = 44 ≥ 32).
    const slots = allocateSlots(['A', 'B', 'C'], { A: 90, B: 50, C: 50 }, { A: 4, B: 20, C: 20 });
    expect(slots.A).toBeLessThanOrEqual(4);
    expect(Object.values(slots).reduce((a, b) => a + b, 0)).toBe(FORMATS.continental.teamCount);
  });

  it('runs a 32-team group + KO and returns the full bracket tree', () => {
    const rng = new Rng('cont-seed');
    const world = createWorld({ rng });
    const cup = resolveContinental(world, 2, rng.cont);

    expect(cup.kind).toBe('continental');
    expect(cup.groups).toHaveLength(8);
    expect(cup.knockout.map((r) => r.round)).toEqual(['R16', 'QF', 'SF', 'F']);
    expect(cup.champion).not.toBe('');
  });

  it('the champion is a plausible-tier club — never a tier-5 minnow (SC4 precondition)', () => {
    // Sweep several seeds; the champion overall must always sit in a strong band.
    const overallsBand: number[] = [];
    for (const seed of ['s1', 's2', 's3', 's4', 's5']) {
      const rng = new Rng(seed);
      const world = createWorld({ rng });
      const overalls = deriveClubOveralls(world);
      const cup = resolveContinental(world, 2, rng.cont);
      const champOvr = overalls[cup.champion];
      expect(champOvr).toBeDefined();
      overallsBand.push(champOvr);
      // A tier-5 minnow squad means ~60 OVR; a continental winner must beat that.
      expect(champOvr).toBeGreaterThanOrEqual(70);
    }
    // Sanity: the band is meaningfully above the league floor.
    expect(Math.min(...overallsBand)).toBeGreaterThanOrEqual(70);
  });

  it('GOLDEN: a fixed seed reproduces the continental bracket byte-identically', () => {
    const a = resolveContinental(createWorld({ rng: new Rng('cg') }), 2, new Rng('cg').cont);
    const b = resolveContinental(createWorld({ rng: new Rng('cg') }), 2, new Rng('cg').cont);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
