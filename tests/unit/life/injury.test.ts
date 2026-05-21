import { Rng } from '@/domain/rng';
import {
  rollInjury,
  decrementRecovery,
  lifestyleDeclineMultiplier,
} from '@/domain/life/health/injury';
import { applyMental, formModifier } from '@/domain/life/health/mental';
import { InjuryStateV3 } from '@/persistence/schema';

/**
 * 03-04 Task 3 — injury engine (hidden proneness drift, recovery in MATCHDAYS —
 * Pitfall 2 / D-21 / D-22), the soft mental meter (D-24), and the MILD lifestyle
 * modulation of the existing decline curve (D-23).
 */

describe('rollInjury — proneness-modulated, deterministic (D-22 / Pitfall 2)', () => {
  it('a high-proneness player injures more often over a seed sweep', () => {
    let lowCount = 0;
    let highCount = 0;
    const rng = new Rng('inj-sweep');
    for (let i = 0; i < 200; i++) {
      if (rollInjury(0.1, 0.6, 25, rng.injuryRoll).injury) lowCount++;
      if (rollInjury(0.9, 0.6, 25, rng.injuryRoll).injury) highCount++;
    }
    expect(highCount).toBeGreaterThan(lowCount);
  });

  it('an injury sets recoveryMatchdaysRemaining in MATCHDAYS by severity (Pitfall 2)', () => {
    // Force an injury with maxed proneness/load over a sweep, then assert the shape.
    const rng = new Rng('inj-shape');
    let found = null;
    for (let i = 0; i < 200 && !found; i++) {
      const { injury } = rollInjury(0.95, 0.9, 33, rng.injuryRoll);
      if (injury) found = injury;
    }
    expect(found).not.toBeNull();
    expect(() => InjuryStateV3.parse(found)).not.toThrow();
    expect(found!.recoveryMatchdaysRemaining).toBeGreaterThan(0);
  });

  it('a serious injury can permanently raise proneness (pronenessDelta > 0 — D-22)', () => {
    const rng = new Rng('proneness-drift');
    let sawDrift = false;
    for (let i = 0; i < 400 && !sawDrift; i++) {
      const { injury, pronenessDelta } = rollInjury(0.9, 0.95, 34, rng.injuryRoll);
      if (injury && (injury.severity === 'serious' || injury.severity === 'careerThreatening')) {
        if (pronenessDelta > 0) sawDrift = true;
      }
    }
    expect(sawDrift).toBe(true);
  });

  it('is deterministic (same seed -> same roll)', () => {
    const a = rollInjury(0.5, 0.5, 28, new Rng('det').injuryRoll);
    const b = rollInjury(0.5, 0.5, 28, new Rng('det').injuryRoll);
    expect(a).toEqual(b);
  });
});

describe('decrementRecovery — the matchday tick (Pitfall 2)', () => {
  it('counts down one matchday and clears the injury at zero', () => {
    const injury = { severity: 'minor' as const, recoveryMatchdaysRemaining: 2, lasting: false };
    const after1 = decrementRecovery(injury);
    expect(after1!.recoveryMatchdaysRemaining).toBe(1);
    const after2 = decrementRecovery(after1);
    // At zero the player is available again -> injury cleared (null).
    expect(after2).toBeNull();
  });

  it('a null injury stays null', () => {
    expect(decrementRecovery(null)).toBeNull();
  });
});

describe('lifestyleDeclineMultiplier — MILD modulation only (D-23 / LIFE-HEALTH-02/04)', () => {
  it('returns a multiplier near 1 (mild, never a strict optimum)', () => {
    const slacking = lifestyleDeclineMultiplier('poor', 'slacking');
    const elite = lifestyleDeclineMultiplier('elite', 'intense');
    expect(elite).toBeLessThan(slacking); // elite living slightly slows decline
    // Bounded — the effect is MILD/SUBTLE (D-23), within ±15% of 1.
    expect(slacking).toBeLessThanOrEqual(1.15);
    expect(elite).toBeGreaterThanOrEqual(0.85);
  });
});

describe('applyMental — soft, bounded meter (D-24 / LIFE-HEALTH-03)', () => {
  it('moves the meter softly and stays in [0,100]', () => {
    const up = applyMental(50, { success: true });
    expect(up).toBeGreaterThan(50);
    const down = applyMental(50, { divorce: true, scandal: true });
    expect(down).toBeLessThan(50);
    expect(applyMental(2, { divorce: true, scandal: true })).toBeGreaterThanOrEqual(0);
    expect(applyMental(98, { success: true, relationship: true })).toBeLessThanOrEqual(100);
  });

  it('formModifier is a small non-determinant nudge', () => {
    const high = formModifier(100);
    const low = formModifier(0);
    expect(high).toBeGreaterThan(low);
    // Soft: bounded to a small range so mental is never athletically determinant.
    expect(Math.abs(high)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(low)).toBeLessThanOrEqual(0.1);
  });
});
