import { Rng } from '@/domain/rng';
import { resolveSurgery, resolveConservative } from '@/domain/life/health/surgery';
import type { InjuryStateV3T } from '@/persistence/schema';

/**
 * 03-04 Task 3 — surgery-vs-conservative decision with outcome variance (D-25 /
 * LIFE-HEALTH-05). Surgery: longer recovery, better prognosis (lower
 * recurrence/lasting risk). Conservative: cheaper/faster, higher recurrence.
 * Deterministic from the seeded stream.
 */

const seriousInjury: InjuryStateV3T = {
  severity: 'serious',
  recoveryMatchdaysRemaining: 12,
  lasting: false,
};

describe('resolveSurgery vs resolveConservative — outcome variance (D-25)', () => {
  it('surgery recovers slower on average than conservative', () => {
    const rng = new Rng('recovery');
    let surgerySum = 0;
    let conservativeSum = 0;
    for (let i = 0; i < 100; i++) {
      surgerySum += resolveSurgery(seriousInjury, rng.injuryRoll).recoveryMatchdays;
      conservativeSum += resolveConservative(seriousInjury, rng.injuryRoll).recoveryMatchdays;
    }
    expect(surgerySum / 100).toBeGreaterThan(conservativeSum / 100);
  });

  it('conservative has a higher lasting-effect (recurrence) rate than surgery', () => {
    const rng = new Rng('lasting');
    let surgeryLasting = 0;
    let conservativeLasting = 0;
    for (let i = 0; i < 200; i++) {
      if (resolveSurgery(seriousInjury, rng.injuryRoll).lastingEffect) surgeryLasting++;
      if (resolveConservative(seriousInjury, rng.injuryRoll).lastingEffect) conservativeLasting++;
    }
    expect(conservativeLasting).toBeGreaterThan(surgeryLasting);
  });

  it('both paths are deterministic from the seed', () => {
    const a = resolveSurgery(seriousInjury, new Rng('det').injuryRoll);
    const b = resolveSurgery(seriousInjury, new Rng('det').injuryRoll);
    expect(a).toEqual(b);
    const c = resolveConservative(seriousInjury, new Rng('detc').injuryRoll);
    const d = resolveConservative(seriousInjury, new Rng('detc').injuryRoll);
    expect(c).toEqual(d);
  });

  it('a lasting effect (bad outcome) can drift proneness up; pronenessDelta >= 0', () => {
    const rng = new Rng('drift');
    let sawDrift = false;
    for (let i = 0; i < 200 && !sawDrift; i++) {
      const r = resolveConservative(seriousInjury, rng.injuryRoll);
      expect(r.pronenessDelta).toBeGreaterThanOrEqual(0);
      if (r.pronenessDelta > 0) sawDrift = true;
    }
    expect(sawDrift).toBe(true);
  });
});
