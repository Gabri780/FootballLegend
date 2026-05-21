import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { endOfSeasonDelta, ageCurve } from '@/domain/progression/endOfSeasonDelta';
import type { Player } from '@/domain/entities';

function makePlayer(age: number): Player {
  const base = generatePlayer({
    seed: 'eos',
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.NL',
    clubId: 'club.eredivisie.AJX',
    rawName: 'Tester',
    rng: new Rng('eos'),
  });
  // PlayerV1.age is z.literal(17); cast to model aging for the delta test.
  return { ...base, age: age as Player['age'] };
}

describe('endOfSeasonDelta — D-08', () => {
  it('test 9: a 17yo with heavy minutes gets net-positive deltas', () => {
    const player = makePlayer(17);
    const { deltas } = endOfSeasonDelta({
      player,
      seasonMinutes: 3400,
      rng: new Rng('grow').world,
    });
    const netPositive = Object.values(deltas).filter((d) => d > 0).length;
    const netNegative = Object.values(deltas).filter((d) => d < 0).length;
    expect(netPositive).toBeGreaterThan(0);
    expect(netNegative).toBe(0);
  });

  it('test 9: a 32yo with the same minutes declines (negative-leaning)', () => {
    const player = makePlayer(32);
    const { deltas } = endOfSeasonDelta({
      player,
      seasonMinutes: 3400,
      rng: new Rng('decline').world,
    });
    const netNegative = Object.values(deltas).filter((d) => d < 0).length;
    expect(netNegative).toBeGreaterThan(0);
  });

  it('ageCurve: below peak improves, at peak plateaus, past peak declines (D-33)', () => {
    // 3-arg generalized curve: a 28-peak CB-MID player improves at 17, plateaus
    // around the peak, and declines past it.
    expect(ageCurve(17, 28, 'CB_MID')).toBeGreaterThan(0);
    expect(ageCurve(28, 28, 'CB_MID')).toBe(0);
    expect(ageCurve(34, 28, 'CB_MID')).toBeLessThan(0);
  });

  it('test 10: no attribute ever leaves [1,99] after the delta', () => {
    for (const age of [17, 25, 29, 33, 38]) {
      const player = makePlayer(age);
      const { newSubStats } = endOfSeasonDelta({
        player,
        seasonMinutes: 3400,
        rng: new Rng(`bounds-${age}`).world,
      });
      for (const v of Object.values(newSubStats)) {
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(99);
      }
    }
  });
});
