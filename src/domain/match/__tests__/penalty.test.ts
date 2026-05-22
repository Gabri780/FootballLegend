import Prando from 'prando';
import {
  resolvePenalty,
  resolveNpcPenalty,
  PENALTY_CORNERS,
  PENALTY_POWERS,
  type PenaltyCorner,
  type PenaltyPower,
} from '../penalty';

/**
 * 05-03 Task 1 (D-16 / CD-03 / Security V5) — balanced, realistic penalty math.
 *
 * The choice matters but is NEVER a guaranteed goal (the 0.97 ceiling); the enum
 * input is validated against the allow-list before resolving (V5); the kick is
 * deterministic given the recorded choice + seed.
 */

function scoredFraction(
  choice: { corner: PenaltyCorner; power: PenaltyPower; penalties: number; composure: number; keeperRating: number },
  trials: number,
  seedPrefix: string,
): number {
  let scored = 0;
  for (let i = 0; i < trials; i++) {
    const r = resolvePenalty(choice, new Prando(`${seedPrefix}-${i}`));
    if (r.scored) scored++;
  }
  return scored / trials;
}

describe('resolvePenalty — input validation (Security V5 / T-05-07)', () => {
  it('throws on a corner not in the allow-list', () => {
    expect(() =>
      resolvePenalty(
        // @ts-expect-error — deliberately invalid corner crossing the trust boundary
        { corner: 'XX', power: 'firm', penalties: 80, composure: 80, keeperRating: 70 },
        new Prando('v5'),
      ),
    ).toThrow();
  });

  it('throws on a power not in the allow-list', () => {
    expect(() =>
      resolvePenalty(
        // @ts-expect-error — deliberately invalid power crossing the trust boundary
        { corner: 'TL', power: 'nuclear', penalties: 80, composure: 80, keeperRating: 70 },
        new Prando('v5b'),
      ),
    ).toThrow();
  });

  it('accepts every valid corner × power combination', () => {
    for (const corner of PENALTY_CORNERS) {
      for (const power of PENALTY_POWERS) {
        expect(() =>
          resolvePenalty({ corner, power, penalties: 70, composure: 70, keeperRating: 65 }, new Prando('ok')),
        ).not.toThrow();
      }
    }
  });
});

describe('resolvePenalty — balance (D-16, a good choice is never a guaranteed goal)', () => {
  it('a strong taker with a good choice scores in ~78-92% of 1000 trials', () => {
    const frac = scoredFraction(
      { corner: 'TR', power: 'firm', penalties: 88, composure: 88, keeperRating: 60 },
      1000,
      'strong-good',
    );
    expect(frac).toBeGreaterThanOrEqual(0.78);
    expect(frac).toBeLessThanOrEqual(0.92);
  });

  it('the scored fraction is NEVER 1.0 over 1000 trials (no guaranteed goal)', () => {
    const frac = scoredFraction(
      { corner: 'BL', power: 'firm', penalties: 99, composure: 99, keeperRating: 1 },
      1000,
      'ceiling',
    );
    expect(frac).toBeLessThan(1.0);
  });

  it('a poor choice (weak taker, strong keeper, power mishit risk) scores ~45-65%', () => {
    const frac = scoredFraction(
      { corner: 'TC', power: 'power', penalties: 35, composure: 35, keeperRating: 88 },
      1000,
      'weak-poor',
    );
    expect(frac).toBeGreaterThanOrEqual(0.45);
    expect(frac).toBeLessThanOrEqual(0.65);
  });

  it('a stronger taker outscores a weaker one with the same choice', () => {
    const strong = scoredFraction(
      { corner: 'TL', power: 'firm', penalties: 90, composure: 90, keeperRating: 70 },
      1000,
      'cmp-strong',
    );
    const weak = scoredFraction(
      { corner: 'TL', power: 'firm', penalties: 40, composure: 40, keeperRating: 70 },
      1000,
      'cmp-weak',
    );
    expect(strong).toBeGreaterThan(weak);
  });
});

describe('resolvePenalty — determinism (CD-03 / T-05-10)', () => {
  it('identical (choice, stats, seed) -> identical outcome', () => {
    const choice = { corner: 'BR' as const, power: 'placed' as const, penalties: 75, composure: 70, keeperRating: 68 };
    const a = resolvePenalty(choice, new Prando('det'));
    const b = resolvePenalty(choice, new Prando('det'));
    expect(a).toEqual(b);
  });

  it('a scored result always carries outcome "scored"; a non-goal is saved or missed', () => {
    for (let i = 0; i < 200; i++) {
      const r = resolvePenalty(
        { corner: PENALTY_CORNERS[i % 6], power: PENALTY_POWERS[i % 3], penalties: 60, composure: 60, keeperRating: 60 },
        new Prando(`shape-${i}`),
      );
      if (r.scored) expect(r.outcome).toBe('scored');
      else expect(['saved', 'missed']).toContain(r.outcome);
    }
  });
});

describe('resolveNpcPenalty — NPC model (no input)', () => {
  it('NPC conversion centers ~0.75 over 2000 trials (even sides)', () => {
    let scored = 0;
    const trials = 2000;
    for (let i = 0; i < trials; i++) {
      if (resolveNpcPenalty(70, 70, new Prando(`npc-${i}`)).scored) scored++;
    }
    const frac = scored / trials;
    expect(frac).toBeGreaterThanOrEqual(0.68);
    expect(frac).toBeLessThanOrEqual(0.82);
  });

  it('a stronger taker vs a weaker keeper converts more', () => {
    let strong = 0;
    let weak = 0;
    const trials = 1000;
    for (let i = 0; i < trials; i++) {
      if (resolveNpcPenalty(95, 50, new Prando(`s-${i}`)).scored) strong++;
      if (resolveNpcPenalty(50, 95, new Prando(`w-${i}`)).scored) weak++;
    }
    expect(strong).toBeGreaterThan(weak);
  });

  it('is deterministic for the same seed', () => {
    const a = resolveNpcPenalty(70, 70, new Prando('npc-det'));
    const b = resolveNpcPenalty(70, 70, new Prando('npc-det'));
    expect(a).toEqual(b);
  });
});
