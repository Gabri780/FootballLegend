import Prando from 'prando';
import {
  ageCurve,
  derivePeakAge,
  deriveRetiresAtAge,
  derivePeakFromId,
  positionGroup,
} from '@/domain/progression/peakAge';

/**
 * 02-04 (D-32 / D-33 / CD-06) — per-position individual peak-age curve tests.
 * Pure: deterministic from the seeded stream / id hash, no RNG/Date.now leakage.
 */
describe('ageCurve — per-position peak (CD-06)', () => {
  it('returns positive growth below peak, ~0 at peak, negative past peak', () => {
    expect(ageCurve(20, 29, 'CB_MID')).toBeGreaterThan(0);
    expect(ageCurve(29, 29, 'CB_MID')).toBe(0);
    expect(ageCurve(34, 29, 'CB_MID')).toBeLessThan(0);
  });

  it('a GK (peak ~32) declines SLOWER than a winger (peak ~27) at the same age past peak', () => {
    // Same chronological age (35), each past their own peak. The GK group decays
    // at a far lower rate than the W_ST group (CD-06), so its (negative) factor is
    // closer to zero — i.e. a larger value.
    const gk = ageCurve(35, 32, 'GK');
    const winger = ageCurve(35, 27, 'W_ST');
    expect(gk).toBeLessThan(0);
    expect(winger).toBeLessThan(0);
    expect(gk).toBeGreaterThan(winger); // GK declines slower (less negative)
  });

  it('maps positions to the right archetype group', () => {
    expect(positionGroup('GK')).toBe('GK');
    expect(positionGroup('CB')).toBe('CB_MID');
    expect(positionGroup('CAM')).toBe('FB_CAM');
    expect(positionGroup('ST')).toBe('W_ST');
    expect(positionGroup('LW')).toBe('W_ST');
  });
});

describe('derivePeakAge — position mean + jitter (CD-06)', () => {
  it('keepers peak late, wingers early; both within ±1.5 of the group mean', () => {
    // Average a sweep of seeds to confirm the means: GK ~32, W/ST ~27.
    const gkPeaks: number[] = [];
    const stPeaks: number[] = [];
    for (let i = 0; i < 200; i++) {
      gkPeaks.push(derivePeakAge('GK', new Prando(`gk-${i}`)));
      stPeaks.push(derivePeakAge('ST', new Prando(`st-${i}`)));
    }
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(mean(gkPeaks)).toBeGreaterThan(mean(stPeaks));
    // Each individual peak is within the jitter band of its group mean (round of ±1.5).
    for (const p of gkPeaks) expect(p).toBeGreaterThanOrEqual(30);
    for (const p of gkPeaks) expect(p).toBeLessThanOrEqual(34);
    for (const p of stPeaks) expect(p).toBeGreaterThanOrEqual(25);
    for (const p of stPeaks) expect(p).toBeLessThanOrEqual(29);
  });

  it('is deterministic from the seeded stream', () => {
    expect(derivePeakAge('CM', new Prando('x'))).toBe(derivePeakAge('CM', new Prando('x')));
  });

  it('retiresAtAge sits past the peak and within the schema bound [30,45]', () => {
    for (let i = 0; i < 100; i++) {
      const rng = new Prando(`r-${i}`);
      const peak = derivePeakAge('CB', rng);
      const ret = deriveRetiresAtAge('CB', peak, rng);
      expect(ret).toBeGreaterThan(peak);
      expect(ret).toBeGreaterThanOrEqual(30);
      expect(ret).toBeLessThanOrEqual(45);
    }
  });
});

describe('derivePeakFromId — zero-RNG hash deriver', () => {
  it('is deterministic on the id (same id → same peak/retire)', () => {
    const a = derivePeakFromId('ST', 'npc.club.x.01');
    const b = derivePeakFromId('ST', 'npc.club.x.01');
    expect(a).toEqual(b);
  });

  it('produces different peaks for different ids (individual peaks, D-33)', () => {
    const peaks = new Set<number>();
    for (let i = 0; i < 50; i++) peaks.add(derivePeakFromId('CB', `npc.club.${i}`).peakAge);
    expect(peaks.size).toBeGreaterThan(1);
  });

  it('respects the schema bounds [24,35] peak / [30,45] retire', () => {
    for (let i = 0; i < 100; i++) {
      const { peakAge, retiresAtAge } = derivePeakFromId('GK', `gk.${i}`);
      expect(peakAge).toBeGreaterThanOrEqual(24);
      expect(peakAge).toBeLessThanOrEqual(35);
      expect(retiresAtAge).toBeGreaterThanOrEqual(30);
      expect(retiresAtAge).toBeLessThanOrEqual(45);
    }
  });
});
