import { applyAgentQuality, type OfferTerms } from '@/domain/career/agent';

/**
 * CD-08 / D-09 — agent quality manifests as better terms + more offers, minus a
 * commission. Pure modifier, NO RNG (mirrors applySpecialty). A higher-quality
 * agent yields strictly better NET terms for the same base offer.
 */

const BASE: OfferTerms = {
  wage: 100_000,
  signingBonus: 1_000_000,
  offerCountWeight: 1,
};

describe('applyAgentQuality (CD-08 / D-09)', () => {
  it('raises wage monotonically with agent quality', () => {
    const low = applyAgentQuality(BASE, 0.2);
    const high = applyAgentQuality(BASE, 0.9);
    expect(high.wage).toBeGreaterThan(low.wage);
  });

  it('raises signing bonus monotonically with agent quality', () => {
    const low = applyAgentQuality(BASE, 0.2);
    const high = applyAgentQuality(BASE, 0.9);
    expect(high.signingBonus).toBeGreaterThan(low.signingBonus);
  });

  it('raises the offer-count weight (more interested clubs) with quality', () => {
    const low = applyAgentQuality(BASE, 0.2);
    const high = applyAgentQuality(BASE, 0.9);
    expect(high.offerCountWeight).toBeGreaterThan(low.offerCountWeight);
  });

  it('deducts a commission — net terms are below the gross uplift', () => {
    const r = applyAgentQuality(BASE, 1);
    // The commission is reflected in `commission` being > 0.
    expect(r.commission).toBeGreaterThan(0);
  });

  it('a higher-quality agent yields strictly better NET wage than a lower one', () => {
    const low = applyAgentQuality(BASE, 0.3);
    const high = applyAgentQuality(BASE, 0.8);
    const lowNet = low.wage - low.commission;
    const highNet = high.wage - high.commission;
    expect(highNet).toBeGreaterThan(lowNet);
  });

  it('does not mutate the input terms', () => {
    const input = { ...BASE };
    applyAgentQuality(input, 0.7);
    expect(input).toEqual(BASE);
  });

  it('is deterministic — identical inputs always yield the same result', () => {
    expect(applyAgentQuality(BASE, 0.6)).toEqual(applyAgentQuality(BASE, 0.6));
  });

  it('never CALLS Math.random or Date.now (pure source)', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
    const src = require('fs').readFileSync(
      require('path').join(__dirname, '../../../src/domain/career/agent.ts'),
      'utf8',
    ) as string;
    expect(/Math\.random\s*\(/.test(src)).toBe(false);
    expect(/Date\.now\s*\(/.test(src)).toBe(false);
  });
});
