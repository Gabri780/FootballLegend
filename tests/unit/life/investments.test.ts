import { resolveInvestment, makeInvestment } from '@/domain/life/money/investments';
import { Rng } from '@/domain/rng';
import type { InvestmentV3T } from '@/persistence/schema';

/**
 * 03-03 Task 1 (D-19 / LIFE-MONEY-04) — risk/reward investments.
 *
 * resolveInvestment is deterministic from the injected rng.investment sub-stream
 * (never Math.random — T-03-07). The bounded multiplier range means an outcome
 * can both MULTIPLY the principal (payout > principal) and WIPE OUT to 0 across
 * different seeds (risk of ruin, SC2).
 */

describe('resolveInvestment — deterministic bounded risk/reward (LIFE-MONEY-04 / D-19)', () => {
  const inv: InvestmentV3T = makeInvestment('crypto', 1_000_000);

  it('is deterministic from rng.investment — same seed reproduces the payout', () => {
    const a = resolveInvestment(inv, new Rng('det-seed-1').investment);
    const b = resolveInvestment(inv, new Rng('det-seed-1').investment);
    expect(a).toEqual(b);
  });

  it('different seeds yield different outcomes (the roll consumes the stream)', () => {
    const a = resolveInvestment(inv, new Rng('seed-A').investment);
    const b = resolveInvestment(inv, new Rng('seed-B').investment);
    // Across two arbitrary seeds the payout should not be forced identical.
    expect(a.payout === b.payout && a.wipedOut === b.wipedOut).toBe(false);
  });

  it('can MULTIPLY (payout > principal) on at least one seed', () => {
    let multiplied = false;
    for (let i = 0; i < 200; i++) {
      const r = resolveInvestment(inv, new Rng(`mult-${i}`).investment);
      if (!r.wipedOut && r.payout > inv.principal) {
        multiplied = true;
        break;
      }
    }
    expect(multiplied).toBe(true);
  });

  it('can WIPE OUT (payout 0) on at least one seed (risk of ruin)', () => {
    let wiped = false;
    for (let i = 0; i < 200; i++) {
      const r = resolveInvestment(inv, new Rng(`wipe-${i}`).investment);
      if (r.wipedOut) {
        expect(r.payout).toBe(0);
        wiped = true;
        break;
      }
    }
    expect(wiped).toBe(true);
  });

  it('payout is BOUNDED — never exceeds principal * maxMultiplier, never below 0', () => {
    for (let i = 0; i < 300; i++) {
      const r = resolveInvestment(inv, new Rng(`bound-${i}`).investment);
      expect(r.payout).toBeGreaterThanOrEqual(0);
      expect(r.payout).toBeLessThanOrEqual(inv.principal * inv.maxMultiplier);
    }
  });

  it('makeInvestment produces a schema-valid investment with a bounded multiplier range', () => {
    const made = makeInvestment('stocks', 500_000);
    expect(made.principal).toBe(500_000);
    expect(made.minMultiplier).toBeGreaterThanOrEqual(0);
    expect(made.maxMultiplier).toBeGreaterThan(made.minMultiplier);
    expect(made.beatsRemaining).toBeGreaterThan(0);
    expect(['stocks', 'business', 'crypto', 'property']).toContain(made.kind);
  });
});
