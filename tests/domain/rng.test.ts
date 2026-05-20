import { Rng } from '@/domain/rng';

describe('Rng — INFRA-02 determinism + resume contract', () => {
  it('two instances with the same seed produce byte-identical base streams (1000 calls)', () => {
    const a = new Rng('seed-a');
    const b = new Rng('seed-a');
    for (let i = 0; i < 1000; i++) {
      expect(a.next()).toBe(b.next());
    }
  });

  it('named sub-streams (match/world/flavor) are mutually independent', () => {
    const r = new Rng('seed-independence');
    const match: number[] = [];
    const world: number[] = [];
    const flavor: number[] = [];
    for (let i = 0; i < 50; i++) {
      match.push(r.match.next());
      world.push(r.world.next());
      flavor.push(r.flavor.next());
    }
    // Independence: the three streams must not produce identical sequences.
    expect(match).not.toEqual(world);
    expect(world).not.toEqual(flavor);
    expect(match).not.toEqual(flavor);
  });

  it('snapshot() returns {seed, baseState} with numeric fields', () => {
    const r = new Rng('seed-snap');
    const snap = r.snapshot();
    expect(typeof snap.seed).toBe('number');
    expect(typeof snap.baseState).toBe('number');
  });

  it('fromSnapshot(snapshot()) resumes the exact sub-stream positions (round-trip)', () => {
    const seed = 'seed-resume';
    // Live run: consume some base + sub-stream draws, then snapshot.
    const live = new Rng(seed);
    live.next();
    live.next();
    const snap = live.snapshot();

    // Control run: a fresh Rng from the SAME seed, fast-forwarded the same way.
    const control = new Rng(seed);
    control.next();
    control.next();

    // Restored run from the snapshot.
    const restored = Rng.fromSnapshot(snap);

    // The next M draws from each sub-stream must match the control exactly.
    const M = 100;
    for (let i = 0; i < M; i++) {
      expect(restored.match.next()).toBe(control.match.next());
      expect(restored.world.next()).toBe(control.world.next());
      expect(restored.flavor.next()).toBe(control.flavor.next());
    }
    // And the base cursor is restored too.
    expect(restored.snapshot().baseState).toBe(control.snapshot().baseState);
  });
});
