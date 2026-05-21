/**
 * 03-03 (D-18 / LIFE-MONEY-01/05) — the lean net-worth ledger.
 *
 * `settleMonth` settles one monthly life beat: it credits the wage take-home
 * (gross monthly wage minus the PER-LEAGUE income tax) + active sponsor income,
 * and debits a lifestyle burn + asset upkeep + any extraordinary one-off debit
 * (e.g. a divorce settlement). It returns the new net worth (which CAN go
 * negative — the risk-of-ruin path, SC2) and an itemized line breakdown the UI
 * ledger view renders. Few parameters, fully deterministic.
 *
 * These are STARTER tuning constants in the scales.ts discipline — the harness
 * (03-07) is the balance oracle (Pitfall 3: ruin reachable-but-not-ubiquitous).
 * Tune the CONSTANTS, never the algorithm. Magnitudes are raw € integers; the
 * display layer (not here) formats via `formatEuro`.
 *
 * Pure boundary: type-only import from the persistence schema; NO store / ui /
 * persistence-runtime imports.
 */
import type { AssetV3T, SponsorshipV3T } from '@/persistence/schema';
import { totalUpkeep } from '@/domain/life/money/assets';

/** A month is ~4.33 weeks — converts the weekly wage to a monthly figure. */
export const WEEKS_PER_MONTH = 4.33;

/**
 * Per-league income-tax rates keyed by the existing `country.<X>` ids (read from
 * leagueProvider.loadLeague(id).country). STARTER values (CD-04) — harness-tuned
 * via 03-07. Realistic top-bracket football-salary ballpark.
 */
export const TAX_RATE_BY_COUNTRY: Record<string, number> = {
  'country.ENG': 0.45,
  'country.ESP': 0.47,
  'country.ITA': 0.43,
  'country.GER': 0.45,
  'country.FRA': 0.45,
  'country.NL': 0.49,
};

/** Fallback tax rate for an unknown / unmapped country. */
export const DEFAULT_TAX_RATE = 0.45;

/** Lifestyle burn tiers — a flat monthly € spend by the player's lifestyle tag. */
export type LifestyleTag = 'modest' | 'normal' | 'lavish';

export const LIFESTYLE_BURN: Record<LifestyleTag, number> = {
  modest: 20_000,
  normal: 60_000,
  lavish: 220_000,
};

/** A single itemized ledger line — a localizable label key + a signed € amount. */
export interface LedgerLine {
  /** i18n key (never a raw string — CLAUDE.md i18n discipline). */
  labelKey: string;
  /** Signed raw € integer: credits positive, debits negative. */
  amount: number;
}

export interface SettlementResult {
  /** The new net worth after the month (CAN be negative — risk of ruin). */
  netWorth: number;
  /** The itemized breakdown the UI ledger view renders. */
  lines: LedgerLine[];
}

/** The money slice this ledger settles (a subset of LifeStateV3.money). */
export interface SettleMoneyInput {
  netWorth: number;
  weeklyWage: number;
  assets: readonly AssetV3T[];
  sponsors: readonly SponsorshipV3T[];
}

/** Extra inputs for one settlement beat (lifestyle tag + any one-off debit). */
export interface SettleContext {
  lifestyle: LifestyleTag;
  /** A one-off extraordinary debit this beat (e.g. a divorce settlement). */
  extraordinaryDebit?: number;
}

/** Resolve a country's tax rate with the documented fallback. */
export function taxRateFor(country: string): number {
  return TAX_RATE_BY_COUNTRY[country] ?? DEFAULT_TAX_RATE;
}

/**
 * Settle one monthly beat. Builds the line breakdown first (credits then
 * debits), then derives the new net worth as the starting net worth plus the
 * signed sum of the lines — so the lines ALWAYS reconcile to the delta (no
 * silent rounding leak), which the UI relies on.
 */
export function settleMonth(
  money: SettleMoneyInput,
  leagueCountry: string,
  ctx: SettleContext,
): SettlementResult {
  const lines: LedgerLine[] = [];

  // Credit — wage take-home (gross monthly wage minus per-league tax).
  const grossMonthly = money.weeklyWage * WEEKS_PER_MONTH;
  const takeHome = Math.round(grossMonthly * (1 - taxRateFor(leagueCountry)));
  lines.push({ labelKey: 'money.ledger.wageTakeHome', amount: takeHome });

  // Credit — active sponsor income (each deal that still pays this beat).
  const sponsorIncome = money.sponsors
    .filter((s) => s.beatsRemaining > 0)
    .reduce((acc, s) => acc + s.payPerMonth, 0);
  if (sponsorIncome > 0) {
    lines.push({ labelKey: 'money.ledger.sponsorIncome', amount: sponsorIncome });
  }

  // Debit — lifestyle burn.
  const burn = LIFESTYLE_BURN[ctx.lifestyle];
  lines.push({ labelKey: 'money.ledger.lifestyleBurn', amount: -burn });

  // Debit — asset upkeep.
  const upkeep = totalUpkeep(money.assets);
  if (upkeep > 0) {
    lines.push({ labelKey: 'money.ledger.upkeep', amount: -upkeep });
  }

  // Debit — an extraordinary one-off (divorce settlement, fine, etc.).
  if (ctx.extraordinaryDebit && ctx.extraordinaryDebit > 0) {
    lines.push({
      labelKey: 'money.ledger.extraordinaryDebit',
      amount: -Math.round(ctx.extraordinaryDebit),
    });
  }

  const delta = lines.reduce((acc, l) => acc + l.amount, 0);
  return { netWorth: money.netWorth + delta, lines };
}
