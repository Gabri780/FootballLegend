import {
  settleMonth,
  TAX_RATE_BY_COUNTRY,
  DEFAULT_TAX_RATE,
  WEEKS_PER_MONTH,
} from '@/domain/life/money/ledger';
import { buyAsset, sellAsset, totalUpkeep } from '@/domain/life/money/assets';
import type { LifeStateV3T } from '@/persistence/schema';

/**
 * 03-03 Task 1 (D-18 / LIFE-MONEY-01/02/05) — the lean net-worth ledger.
 *
 * settleMonth credits monthly wage take-home (per-league tax) + sponsor income,
 * debits a lifestyle burn + asset upkeep, and returns the new netWorth plus an
 * itemized line breakdown for the UI. Net worth CAN go negative (risk of ruin,
 * SC2). Per-league tax is observable: the SAME wage in a higher-tax country
 * yields lower take-home.
 */

type MoneyT = LifeStateV3T['money'];

function baseMoney(overrides: Partial<MoneyT> = {}): MoneyT {
  return {
    netWorth: 0,
    weeklyWage: 100_000,
    assets: [],
    investments: [],
    sponsors: [],
    ...overrides,
  };
}

describe('settleMonth — per-league tax + burn + upkeep (D-18)', () => {
  it('debits ~45% tax in England and returns an itemized line breakdown', () => {
    const money = baseMoney({ netWorth: 0, weeklyWage: 100_000 });
    const result = settleMonth(money, 'country.ENG', { lifestyle: 'normal' });

    // Net worth must change and be a finite number.
    expect(Number.isFinite(result.netWorth)).toBe(true);
    // An itemized breakdown is returned for the UI ledger view.
    expect(Array.isArray(result.lines)).toBe(true);
    expect(result.lines.length).toBeGreaterThan(0);
    // Every line has a localizable key + a signed amount.
    for (const line of result.lines) {
      expect(typeof line.labelKey).toBe('string');
      expect(Number.isFinite(line.amount)).toBe(true);
    }
    // A wage take-home credit line exists and is positive.
    const wageLine = result.lines.find((l) => l.labelKey.includes('wage'));
    expect(wageLine).toBeDefined();
    expect(wageLine!.amount).toBeGreaterThan(0);
    // The take-home reflects the England tax rate (~45%): less than gross.
    const grossMonthly = 100_000 * WEEKS_PER_MONTH;
    expect(wageLine!.amount).toBeLessThan(grossMonthly);
    expect(wageLine!.amount).toBeCloseTo(grossMonthly * (1 - 0.45), 0);
  });

  it('observes a per-league tax difference — ESP (higher rate) yields lower take-home than ENG', () => {
    const money = baseMoney({ weeklyWage: 100_000 });
    const eng = settleMonth(money, 'country.ENG', { lifestyle: 'normal' });
    const esp = settleMonth(money, 'country.ESP', { lifestyle: 'normal' });

    expect(TAX_RATE_BY_COUNTRY['country.ESP']).toBeGreaterThan(
      TAX_RATE_BY_COUNTRY['country.ENG'],
    );
    const engWage = eng.lines.find((l) => l.labelKey.includes('wage'))!.amount;
    const espWage = esp.lines.find((l) => l.labelKey.includes('wage'))!.amount;
    expect(espWage).toBeLessThan(engWage);
    // And the netWorth follows the take-home difference.
    expect(esp.netWorth).toBeLessThan(eng.netWorth);
  });

  it('falls back to a default tax rate for an unknown country', () => {
    const money = baseMoney({ weeklyWage: 100_000 });
    const result = settleMonth(money, 'country.UNKNOWN', { lifestyle: 'normal' });
    const wage = result.lines.find((l) => l.labelKey.includes('wage'))!.amount;
    const grossMonthly = 100_000 * WEEKS_PER_MONTH;
    expect(wage).toBeCloseTo(grossMonthly * (1 - DEFAULT_TAX_RATE), 0);
  });

  it('credits active sponsor pay-per-month income', () => {
    const money = baseMoney({
      weeklyWage: 100_000,
      sponsors: [
        { nameKey: null, tier: 3, payPerMonth: 200_000, beatsRemaining: 5 },
      ],
    });
    const result = settleMonth(money, 'country.ENG', { lifestyle: 'normal' });
    const sponsorLine = result.lines.find((l) => l.labelKey.includes('sponsor'));
    expect(sponsorLine).toBeDefined();
    expect(sponsorLine!.amount).toBe(200_000);
  });

  it('debits asset upkeep as a negative line', () => {
    const money = baseMoney({
      weeklyWage: 100_000,
      assets: [
        {
          kind: 'house',
          nameKey: null,
          purchasePrice: 5_000_000,
          upkeepPerMonth: 40_000,
          resaleValue: 4_500_000,
        },
      ],
    });
    const result = settleMonth(money, 'country.ENG', { lifestyle: 'normal' });
    const upkeepLine = result.lines.find((l) => l.labelKey.includes('upkeep'));
    expect(upkeepLine).toBeDefined();
    expect(upkeepLine!.amount).toBe(-40_000);
  });

  it('a high lifestyle burn + a costly debit can drive netWorth NEGATIVE (risk of ruin — SC2/LIFE-MONEY-05)', () => {
    // Modest wage, lavish lifestyle, heavy upkeep, an extraordinary debit (divorce).
    const money = baseMoney({
      netWorth: 50_000,
      weeklyWage: 12_000,
      assets: [
        {
          kind: 'house',
          nameKey: null,
          purchasePrice: 8_000_000,
          upkeepPerMonth: 120_000,
          resaleValue: 7_000_000,
        },
      ],
    });
    const result = settleMonth(money, 'country.NL', {
      lifestyle: 'lavish',
      extraordinaryDebit: 400_000, // a divorce settlement beat
    });
    expect(result.netWorth).toBeLessThan(0);
    // The ruin is explained by an extraordinary-debit line.
    const debitLine = result.lines.find((l) =>
      l.labelKey.includes('extraordinary'),
    );
    expect(debitLine).toBeDefined();
    expect(debitLine!.amount).toBeLessThan(0);
  });

  it('lines sum to the netWorth delta (no silent rounding leak)', () => {
    const money = baseMoney({ netWorth: 1_000_000, weeklyWage: 80_000 });
    const result = settleMonth(money, 'country.GER', { lifestyle: 'modest' });
    const sumLines = result.lines.reduce((acc, l) => acc + l.amount, 0);
    expect(result.netWorth).toBe(money.netWorth + sumLines);
  });
});

describe('assets — upkeep + resale-at-a-loss (LIFE-MONEY-02 / D-19)', () => {
  it('buyAsset returns an asset whose resaleValue is below purchase price', () => {
    const asset = buyAsset('house', 5_000_000, null);
    expect(asset.purchasePrice).toBe(5_000_000);
    expect(asset.resaleValue).toBeLessThan(asset.purchasePrice);
    expect(asset.upkeepPerMonth).toBeGreaterThan(0);
    expect(asset.kind).toBe('house');
  });

  it('sellAsset returns the resaleValue (a loss vs purchase)', () => {
    const asset = buyAsset('car', 1_000_000, null);
    const proceeds = sellAsset(asset);
    expect(proceeds).toBe(asset.resaleValue);
    expect(proceeds).toBeLessThan(asset.purchasePrice);
  });

  it('totalUpkeep sums upkeepPerMonth across assets', () => {
    const a = buyAsset('house', 5_000_000, null);
    const b = buyAsset('car', 1_000_000, null);
    expect(totalUpkeep([a, b])).toBe(a.upkeepPerMonth + b.upkeepPerMonth);
    expect(totalUpkeep([])).toBe(0);
  });
});
