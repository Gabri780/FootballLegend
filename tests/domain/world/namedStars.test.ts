import { Rng } from '@/domain/rng';
import { createWorld } from '@/domain/world/init';
import { generateNamedStars } from '@/domain/world/namedStars';
import type { WorldState } from '@/domain/entities';

/**
 * 02-04 (WORLD-04 / WORLD-05 / D-31 / CD-01) — named-star roster tests.
 * generateNamedStars consumes ONLY rng.regen; deterministic per seed.
 */
function world(seed = 'stars'): WorldState {
  return createWorld({ rng: new Rng(seed) });
}

describe('generateNamedStars (CD-01)', () => {
  it('produces ~120 stars (in the 100-140 realism band)', () => {
    const w = world();
    const stars = generateNamedStars(w, new Rng('stars').regen);
    expect(stars.length).toBeGreaterThanOrEqual(100);
    expect(stars.length).toBeLessThanOrEqual(140);
  });

  it('ships the roster on the created world (createWorld wires it)', () => {
    const w = world();
    expect(w.namedStars.length).toBeGreaterThanOrEqual(100);
  });

  it('each star carries full attributes + peakAge + retiresAtAge + an award ledger', () => {
    const stars = generateNamedStars(world(), new Rng('stars').regen);
    for (const s of stars) {
      expect(s.ovr).toBeGreaterThanOrEqual(1);
      expect(s.ovr).toBeLessThanOrEqual(99);
      expect(s.attributes.subStats).toBeDefined();
      expect(s.peakAge).toBeGreaterThanOrEqual(24);
      expect(s.retiresAtAge).toBeGreaterThan(s.peakAge - 1);
      expect(s.ballonDorWins).toBe(0);
      expect(s.consecutiveBallonDor).toBe(0);
      expect(s.id.startsWith('star.')).toBe(true);
    }
  });

  it('stars are world-class (mean OVR comfortably above the squad-NPC band)', () => {
    const stars = generateNamedStars(world(), new Rng('stars').regen);
    const mean = stars.reduce((a, s) => a + s.ovr, 0) / stars.length;
    expect(mean).toBeGreaterThan(78);
  });

  it('is deterministic from rng.regen (same seed → byte-identical roster)', () => {
    const a = generateNamedStars(world('det'), new Rng('det').regen);
    const b = generateNamedStars(world('det'), new Rng('det').regen);
    expect(a).toEqual(b);
  });

  it('covers every position group so newgen backfill never starves a line', () => {
    const stars = generateNamedStars(world(), new Rng('stars').regen);
    const positions = new Set(stars.map((s) => s.positionId));
    // At least one GK, one defender, one midfielder, one forward.
    expect(positions.has('GK')).toBe(true);
    expect([...positions].some((p) => ['CB', 'LB', 'RB'].includes(p))).toBe(true);
    expect([...positions].some((p) => ['CDM', 'CM', 'CAM'].includes(p))).toBe(true);
    expect([...positions].some((p) => ['LW', 'RW', 'ST'].includes(p))).toBe(true);
  });
});
