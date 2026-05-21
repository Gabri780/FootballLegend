import {
  applyReputation,
  applyScandal,
  reputationTier,
  REPUTATION_TIER_THRESHOLDS,
} from '@/domain/life/image/reputation';

/**
 * 03-03 Task 2 (D-10 / D-11 / LIFE-IMG-01/03/04) — the single 0-100 reputation
 * score that gates sponsor tiers.
 *
 * - applyReputation moves reputation bounded per-beat, clamped [0,100], from
 *   performance / sponsor-presence / social-activity signals.
 * - applyScandal is FAME-AMPLIFIED: a higher-fame player takes a larger hit for
 *   the same severity (D-10 / LIFE-IMG-04).
 * - reputationTier maps the 0-100 score to tiers 1-4 (the sponsor gate, D-11).
 * - reputation NEVER escapes [0,100].
 */

describe('applyReputation — bounded movement on signals (LIFE-IMG-01/03)', () => {
  it('positive performance + sponsor presence raises reputation', () => {
    const next = applyReputation(50, {
      performance: 1,
      sponsorPresence: 1,
      socialActivity: 0.5,
    });
    expect(next).toBeGreaterThan(50);
  });

  it('negative performance lowers reputation', () => {
    const next = applyReputation(50, { performance: -1 });
    expect(next).toBeLessThan(50);
  });

  it('movement is bounded per beat (no single signal slams the meter)', () => {
    const next = applyReputation(50, {
      performance: 1,
      sponsorPresence: 1,
      socialActivity: 1,
    });
    // A single beat cannot move more than the per-beat cap.
    expect(Math.abs(next - 50)).toBeLessThanOrEqual(20);
  });

  it('clamps at the ceiling — reputation never exceeds 100', () => {
    const next = applyReputation(99, {
      performance: 1,
      sponsorPresence: 1,
      socialActivity: 1,
    });
    expect(next).toBeLessThanOrEqual(100);
  });

  it('clamps at the floor — reputation never drops below 0', () => {
    const next = applyReputation(2, {
      performance: -1,
      scandal: { fame: 90, severity: 1 },
    });
    expect(next).toBeGreaterThanOrEqual(0);
  });

  it('routes a scandal signal through the fame-amplified hit', () => {
    const noScandal = applyReputation(60, { performance: 0 });
    const withScandal = applyReputation(60, {
      performance: 0,
      scandal: { fame: 80, severity: 0.8 },
    });
    expect(withScandal).toBeLessThan(noScandal);
  });
});

describe('applyScandal — fame-amplified (D-10 / LIFE-IMG-04)', () => {
  it('a higher-fame player takes a LARGER hit for the same severity', () => {
    const lowFame = applyScandal(70, 10, 0.6);
    const highFame = applyScandal(70, 95, 0.6);
    const lowHit = 70 - lowFame;
    const highHit = 70 - highFame;
    expect(highHit).toBeGreaterThan(lowHit);
  });

  it('a more severe scandal hits harder at the same fame', () => {
    const mild = applyScandal(70, 50, 0.3);
    const harsh = applyScandal(70, 50, 0.9);
    expect(70 - harsh).toBeGreaterThan(70 - mild);
  });

  it('clamps the result into [0,100]', () => {
    const floored = applyScandal(5, 100, 1);
    expect(floored).toBeGreaterThanOrEqual(0);
    expect(floored).toBeLessThanOrEqual(100);
  });
});

describe('reputationTier — 0-100 -> 1-4 sponsor gate (D-11 / D-20)', () => {
  it('maps the bands to tiers 1-4', () => {
    expect(reputationTier(10)).toBe(1);
    expect(reputationTier(45)).toBe(2);
    expect(reputationTier(60)).toBe(3);
    expect(reputationTier(85)).toBe(4);
  });

  it('is monotonic non-decreasing across the 0-100 range', () => {
    let prev = reputationTier(0);
    for (let r = 1; r <= 100; r++) {
      const t = reputationTier(r);
      expect(t).toBeGreaterThanOrEqual(prev);
      expect(t).toBeGreaterThanOrEqual(1);
      expect(t).toBeLessThanOrEqual(4);
      prev = t;
    }
  });

  it('asserts the tier at each band boundary', () => {
    expect(reputationTier(REPUTATION_TIER_THRESHOLDS.tier4)).toBe(4);
    expect(reputationTier(REPUTATION_TIER_THRESHOLDS.tier4 - 1)).toBe(3);
    expect(reputationTier(REPUTATION_TIER_THRESHOLDS.tier3)).toBe(3);
    expect(reputationTier(REPUTATION_TIER_THRESHOLDS.tier3 - 1)).toBe(2);
    expect(reputationTier(REPUTATION_TIER_THRESHOLDS.tier2)).toBe(2);
    expect(reputationTier(REPUTATION_TIER_THRESHOLDS.tier2 - 1)).toBe(1);
  });
});
