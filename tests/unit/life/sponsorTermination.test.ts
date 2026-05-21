import {
  generateSponsorOffer,
  terminateOnCollapse,
  tickSponsors,
} from '@/domain/life/image/sponsors';
import { reputationTier } from '@/domain/life/image/reputation';
import { Rng } from '@/domain/rng';
import type { SponsorshipV3T } from '@/persistence/schema';

/**
 * 03-03 Task 3 (D-20 / LIFE-MONEY-03) — reputation-gated sponsorships that pay
 * over time and break on a reputation collapse — the SC3 Image->Sponsors->Money
 * cascade.
 *
 * - generateSponsorOffer is gated by reputationTier: a low-reputation player gets
 *   no top-tier offer (D-05 organic gating).
 * - offers pay over time (beatsRemaining > 1, monthly payPerMonth) — LIFE-MONEY-03.
 * - terminateOnCollapse drops any deal whose required tier exceeds the player's
 *   current reputationTier (the scandal->reputation->sponsor->money cascade, SC3).
 * - deterministic from the injected rng.sponsor (same seed reproduces, T-03-07).
 */

describe('generateSponsorOffer — reputation-tier gated (D-20 / D-05)', () => {
  it('a high-reputation player (tier 4) can receive a top-tier offer', () => {
    const tier = reputationTier(90); // tier 4
    let gotTopTier = false;
    for (let i = 0; i < 50; i++) {
      const offer = generateSponsorOffer(tier, 0.7, new Rng(`hi-${i}`).sponsor);
      if (offer && offer.tier === 4) {
        gotTopTier = true;
        break;
      }
    }
    expect(gotTopTier).toBe(true);
  });

  it('a low-reputation player (tier 1) NEVER receives a top-tier offer', () => {
    const tier = reputationTier(10); // tier 1
    for (let i = 0; i < 200; i++) {
      const offer = generateSponsorOffer(tier, 0.7, new Rng(`lo-${i}`).sponsor);
      if (offer) {
        expect(offer.tier).toBeLessThanOrEqual(1);
      }
    }
  });

  it('offers pay over time — beatsRemaining > 1 and a positive payPerMonth (LIFE-MONEY-03)', () => {
    const tier = reputationTier(80);
    let anyOffer = false;
    for (let i = 0; i < 50; i++) {
      const offer = generateSponsorOffer(tier, 0.8, new Rng(`pay-${i}`).sponsor);
      if (offer) {
        anyOffer = true;
        expect(offer.beatsRemaining).toBeGreaterThan(1);
        expect(offer.payPerMonth).toBeGreaterThan(0);
      }
    }
    expect(anyOffer).toBe(true);
  });

  it('a deterministic offer from the same seed reproduces', () => {
    const tier = reputationTier(70);
    const a = generateSponsorOffer(tier, 0.6, new Rng('repro').sponsor);
    const b = generateSponsorOffer(tier, 0.6, new Rng('repro').sponsor);
    expect(a).toEqual(b);
  });

  it('higher performance never lowers the chance of an offer existing across seeds', () => {
    const tier = reputationTier(80);
    const countOffers = (perf: number) => {
      let n = 0;
      for (let i = 0; i < 100; i++) {
        if (generateSponsorOffer(tier, perf, new Rng(`perf-${i}`).sponsor)) n++;
      }
      return n;
    };
    expect(countOffers(0.9)).toBeGreaterThanOrEqual(countOffers(0.1));
  });
});

describe('terminateOnCollapse — break-on-collapse cascade (SC3 / D-20)', () => {
  const deals: SponsorshipV3T[] = [
    { nameKey: null, tier: 4, payPerMonth: 500_000, beatsRemaining: 6 },
    { nameKey: null, tier: 2, payPerMonth: 80_000, beatsRemaining: 6 },
  ];

  it('keeps every deal while reputation supports the tier', () => {
    const { kept, terminated } = terminateOnCollapse(deals, 90); // tier 4
    expect(kept).toHaveLength(2);
    expect(terminated).toHaveLength(0);
  });

  it('terminates a deal when reputation crashes below its required tier (SC3)', () => {
    // reputation 40 -> tier 2: the tier-4 deal must terminate, the tier-2 stays.
    const { kept, terminated } = terminateOnCollapse(deals, 40);
    expect(terminated).toHaveLength(1);
    expect(terminated[0].tier).toBe(4);
    expect(kept).toHaveLength(1);
    expect(kept[0].tier).toBe(2);
  });

  it('a full collapse terminates ALL deals above tier 1', () => {
    const { kept, terminated } = terminateOnCollapse(deals, 5); // tier 1
    expect(kept).toHaveLength(0);
    expect(terminated).toHaveLength(2);
  });
});

describe('tickSponsors — pay over time, expire at 0', () => {
  it('decrements beatsRemaining and expires deals that hit 0', () => {
    const deals: SponsorshipV3T[] = [
      { nameKey: null, tier: 3, payPerMonth: 100_000, beatsRemaining: 1 },
      { nameKey: null, tier: 2, payPerMonth: 50_000, beatsRemaining: 3 },
    ];
    const { active, expired } = tickSponsors(deals);
    expect(expired).toHaveLength(1);
    expect(active).toHaveLength(1);
    expect(active[0].beatsRemaining).toBe(2);
  });
});
