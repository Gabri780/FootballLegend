/**
 * 03-03 (D-19 / LIFE-MONEY-02) — real-but-bounded assets (house/car/luxury).
 *
 * Pure, deterministic € integer math. Assets carry a monthly upkeep (which feeds
 * the ledger burn) and a resale value strictly below purchase price (you lose
 * money selling — a real cost, not a savings vehicle). These are STARTER tuning
 * constants in the scales.ts discipline: tune the CONSTANTS, never the algorithm.
 *
 * Pure boundary: type-only import from the persistence schema; NO store / ui /
 * persistence-runtime imports.
 */
import type { AssetV3T } from '@/persistence/schema';

type AssetKind = AssetV3T['kind'];

/**
 * Per-kind tuning bands as FRACTIONS of the purchase price (CD-04 starter
 * constants — harness-tuned via 03-07):
 *  - `upkeep`: monthly upkeep as a fraction of purchase price.
 *  - `resale`: resale value as a fraction of purchase price (always < 1 — a loss).
 * Luxury depreciates hardest (lowest resale), houses hold value best.
 */
export const ASSET_PARAMS: Record<
  AssetKind,
  { upkeep: number; resale: number }
> = {
  house: { upkeep: 0.008, resale: 0.9 },
  car: { upkeep: 0.012, resale: 0.6 },
  luxury: { upkeep: 0.004, resale: 0.4 },
};

/** Construct a purchased asset with deterministic upkeep + resale-at-a-loss. */
export function buyAsset(
  kind: AssetKind,
  purchasePrice: number,
  nameKey: string | null,
): AssetV3T {
  const params = ASSET_PARAMS[kind];
  return {
    kind,
    nameKey,
    purchasePrice: Math.round(purchasePrice),
    upkeepPerMonth: Math.round(purchasePrice * params.upkeep),
    resaleValue: Math.round(purchasePrice * params.resale),
  };
}

/** Proceeds from selling an asset — the resale value (a loss vs purchase). */
export function sellAsset(asset: AssetV3T): number {
  return asset.resaleValue;
}

/** Sum of monthly upkeep across a portfolio of assets (feeds the ledger burn). */
export function totalUpkeep(assets: readonly AssetV3T[]): number {
  return assets.reduce((acc, a) => acc + a.upkeepPerMonth, 0);
}
