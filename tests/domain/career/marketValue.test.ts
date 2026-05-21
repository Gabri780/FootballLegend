import { computeMarketValue, TIER_BASE_VALUE } from '@/domain/career/marketValue';
import type { Player } from '@/domain/entities';

/**
 * CD-04 (D-17/D-18) — market value = f(OVR, age peak-curve, form, contract years).
 * Pure + deterministic, NO RNG. Expressed in € millions. The meritocratic
 * young-elite premium (D-18) is the load-bearing property: a young elite values
 * higher than an older one at the same OVR.
 */

function makePlayer(over: Partial<Player> = {}): Player {
  return {
    id: 'p1',
    nameKey: null,
    rawName: 'Test Player',
    age: 17,
    countryId: 'country.NL',
    positionId: 'ST',
    attributes: {
      pace: 80,
      shooting: 80,
      passing: 70,
      dribbling: 80,
      defending: 40,
      physical: 75,
      subStats: {} as Player['attributes']['subStats'],
    },
    ovr: 85,
    specialty: 'Finisher',
    contract: {
      clubId: 'club.x',
      yearsRemaining: 3,
      weeklyWage: 50000,
      signingBonus: 0,
      releaseClause: null,
      performanceClauses: [],
    },
    minutesPlayed: 3060,
    agentQuality: 0.5,
    ...over,
  } as Player;
}

describe('computeMarketValue (CD-04 / D-17)', () => {
  it('returns a positive € value in the millions for a starter-tier player', () => {
    const v = computeMarketValue({ player: makePlayer(), tier: 1, form: 0, peakAge: 27 });
    expect(v).toBeGreaterThan(0);
    // Value is expressed in € (raw); a tier-1 85-OVR player is worth tens of €M.
    expect(v).toBeGreaterThan(10_000_000);
  });

  it('values a young elite higher than an older one at the same OVR (D-18 meritocratic mobility)', () => {
    const young = computeMarketValue({
      player: makePlayer({ age: 19 as Player['age'], ovr: 85 }),
      tier: 1,
      form: 0,
      peakAge: 27,
    });
    const old = computeMarketValue({
      player: makePlayer({ age: 31 as Player['age'], ovr: 85 }),
      tier: 1,
      form: 0,
      peakAge: 27,
    });
    expect(young).toBeGreaterThan(old);
  });

  it('rises steeply with OVR above the elite threshold (~80)', () => {
    const good = computeMarketValue({ player: makePlayer({ ovr: 78 }), tier: 1, form: 0, peakAge: 27 });
    const elite = computeMarketValue({ player: makePlayer({ ovr: 90 }), tier: 1, form: 0, peakAge: 27 });
    // The elite premium means the OVR-90 value is MORE than linearly larger.
    expect(elite).toBeGreaterThan(good * 1.5);
  });

  it('drops as contract years remaining approach 0 (expiring players are cheaper)', () => {
    const long = computeMarketValue({ player: makePlayer({ contract: { ...makePlayer().contract, yearsRemaining: 4 } }), tier: 1, form: 0, peakAge: 27 });
    const expiring = computeMarketValue({ player: makePlayer({ contract: { ...makePlayer().contract, yearsRemaining: 0 } }), tier: 1, form: 0, peakAge: 27 });
    expect(expiring).toBeLessThan(long);
  });

  it('peaks at the individual peak age and decays after', () => {
    const atPeak = computeMarketValue({ player: makePlayer({ age: 27 as Player['age'] }), tier: 1, form: 0, peakAge: 27 });
    const past = computeMarketValue({ player: makePlayer({ age: 33 as Player['age'] }), tier: 1, form: 0, peakAge: 27 });
    expect(atPeak).toBeGreaterThan(past);
  });

  it('is deterministic — identical inputs always yield the same value', () => {
    const args = { player: makePlayer(), tier: 2 as const, form: 1, peakAge: 28 };
    expect(computeMarketValue(args)).toBe(computeMarketValue(args));
  });

  it('exposes a tier base-value scale used by the formula', () => {
    expect(TIER_BASE_VALUE[1]).toBeGreaterThan(TIER_BASE_VALUE[5]);
  });
});
