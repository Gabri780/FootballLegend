import { Rng } from '@/domain/rng';
import { generatePartner } from '@/domain/life/relationships/partner';
import { discoveryRisk, rollDiscovery } from '@/domain/life/relationships/affair';
import { PartnerV3 } from '@/persistence/schema';

/**
 * 03-04 Task 1 — procedural partners (D-12) + the cumulative affair-discovery
 * risk curve (D-14 / RESEARCH Pitfall 4). All deterministic from a seed.
 */

describe('generatePartner — procedural partner (D-12 / LIFE-REL-01)', () => {
  it('produces a PartnerV3 with all 5 visible + 2 hidden attrs in range', () => {
    const rng = new Rng('partner-seed');
    const partner = generatePartner(rng.lifeRoll);
    // Validates against the persisted schema (5 visible + 2 hidden + name).
    expect(() => PartnerV3.parse(partner)).not.toThrow();
    expect(partner.affection).toBeGreaterThanOrEqual(0);
    expect(partner.affection).toBeLessThanOrEqual(100);
    expect(partner.jealousy).toBeGreaterThanOrEqual(0);
    expect(partner.jealousy).toBeLessThanOrEqual(100);
    expect(partner.loyalty).toBeGreaterThanOrEqual(0);
    expect(partner.loyalty).toBeLessThanOrEqual(100);
    expect(typeof partner.wantsChildren).toBe('boolean');
    expect(['homebody', 'partyLover', 'ambitious', 'jealous']).toContain(partner.personality);
  });

  it('is deterministic from the seed (same seed -> identical partner)', () => {
    const a = generatePartner(new Rng('same').lifeRoll);
    const b = generatePartner(new Rng('same').lifeRoll);
    expect(a).toEqual(b);
  });

  it('uses the dual-name pipeline (rawName non-empty, no raw real-name text)', () => {
    const partner = generatePartner(new Rng('name').lifeRoll);
    expect(partner.rawName.length).toBeGreaterThan(0);
    // A "First Last" fictional pool name.
    expect(partner.rawName).toMatch(/^\S+ \S+$/);
  });
});

describe('discoveryRisk — cumulative exposure (D-14 / Pitfall 4)', () => {
  const base = { beatsHidden: 3, recklessness: 50 };

  it('returns a value in [0,1]', () => {
    const r = discoveryRisk(base, 50, 50);
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(1);
  });

  it('rises monotonically with fame', () => {
    expect(discoveryRisk(base, 80, 50)).toBeGreaterThan(discoveryRisk(base, 20, 50));
  });

  it('rises monotonically with recklessness', () => {
    expect(discoveryRisk({ ...base, recklessness: 90 }, 50, 50)).toBeGreaterThan(
      discoveryRisk({ ...base, recklessness: 10 }, 50, 50),
    );
  });

  it('rises monotonically with beatsHidden (duration)', () => {
    expect(discoveryRisk({ ...base, beatsHidden: 10 }, 50, 50)).toBeGreaterThan(
      discoveryRisk({ ...base, beatsHidden: 1 }, 50, 50),
    );
  });

  it('rises monotonically with partner jealousy (a jealous partner catches you sooner)', () => {
    expect(discoveryRisk(base, 50, 90)).toBeGreaterThan(discoveryRisk(base, 50, 10));
  });
});

describe('rollDiscovery — deterministic discovery roll (Pitfall 4 / INFRA-02)', () => {
  it('same seed -> same discovery outcome', () => {
    const risk = discoveryRisk({ beatsHidden: 8, recklessness: 80 }, 80, 80);
    const a = rollDiscovery(risk, new Rng('roll').affairRisk);
    const b = rollDiscovery(risk, new Rng('roll').affairRisk);
    expect(a).toBe(b);
  });

  it('a near-zero risk almost never discovers; a near-one risk almost always does', () => {
    let lowHits = 0;
    let highHits = 0;
    const rng = new Rng('sweep');
    for (let i = 0; i < 100; i++) {
      if (rollDiscovery(0.02, rng.affairRisk)) lowHits++;
      if (rollDiscovery(0.98, rng.affairRisk)) highHits++;
    }
    expect(lowHits).toBeLessThan(highHits);
  });
});
