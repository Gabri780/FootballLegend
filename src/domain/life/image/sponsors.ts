/**
 * 03-03 (D-20 / LIFE-MONEY-03) — reputation-gated sponsorships: tiers gated by
 * reputation, paying over time, breaking on a reputation collapse. This is the
 * core of the Image->Sponsors->Money cascade (SC3): a scandal drops reputation,
 * a reputation drop drops the tier, and a tier drop terminates active deals,
 * cutting the sponsor income line in the ledger.
 *
 * `generateSponsorOffer` only offers a tier the player's reputation supports
 * (organic gating, D-05) and scales the pay off the player's wage tier
 * (TIER_SCALES-derived magnitudes). `terminateOnCollapse` drops any active deal
 * whose required tier now exceeds `reputationTier(reputation)`. `tickSponsors`
 * ages deals and expires them at 0. Deterministic via the injected rng.sponsor
 * sub-stream (never Math.random — T-03-07).
 *
 * Pure boundary: type-only schema import + the reputation tier mapping + the
 * economy scales; NO store / ui / persistence-runtime imports.
 */
import type Prando from 'prando';
import type { SponsorshipV3T } from '@/persistence/schema';
import { reputationTier } from '@/domain/life/image/reputation';
import { TIER_SCALES, clampTier } from '@/domain/economy/scales';

/**
 * Base offer probability and a performance bonus (CD-04 starter constants). A
 * higher reputation tier and stronger recent performance both raise the chance
 * an offer materializes this beat. Tunable; tune the CONSTANTS, never the
 * algorithm.
 */
export const SPONSOR_OFFER_BASE_CHANCE = 0.35;
export const SPONSOR_OFFER_PERF_BONUS = 0.4;

/** Sponsor deals run multiple beats (they pay over time) — duration band. */
export const SPONSOR_DURATION = { min: 4, max: 10 } as const;

/**
 * Map a reputation/sponsor tier (1-4) to the economy wage band used to scale the
 * monthly sponsor pay. SponsorshipV3.tier is 1-4; TIER_SCALES is keyed 1-5 (club
 * tiers, 1 = giant). A sponsor tier 4 (elite reputation) maps to the richest club
 * band; tier 1 to a modest one — so a top-tier deal pays the most.
 */
const SPONSOR_TIER_TO_WAGE_BAND: Record<number, number> = {
  4: 1,
  3: 2,
  2: 3,
  1: 4,
};

/** Monthly pay for a sponsor tier — sampled deterministically in the wage band. */
function payForTier(tier: number, rng: Prando): number {
  const band = TIER_SCALES[SPONSOR_TIER_TO_WAGE_BAND[clampTier(tier)] ?? 4];
  const [lo, hi] = band.wage;
  // Sponsor pay is a fraction of the equivalent wage band (a deal, not a salary).
  return Math.round(rng.next(lo, hi) * 0.5);
}

/**
 * Generate a sponsor offer gated by the player's current reputation tier. The
 * offered deal tier is at most the player's `reputationTier` — a low-reputation
 * player can never be offered a top-tier deal (D-05/D-20). Returns null when no
 * offer materializes this beat.
 *
 * Always draws a fixed sequence (chance, tierPick, pay, duration) so the stream
 * position is stable + the same seed reproduces.
 */
export function generateSponsorOffer(
  maxTier: number,
  performance: number,
  rng: Prando,
): SponsorshipV3T | null {
  const gateTier = clampTier(maxTier);

  // Draw 1 — does an offer materialize? Chance rises with tier + performance.
  const chance =
    SPONSOR_OFFER_BASE_CHANCE +
    SPONSOR_OFFER_PERF_BONUS * Math.max(0, Math.min(1, performance)) +
    gateTier * 0.05;
  const offerRoll = rng.next(0, 1);

  // Draw 2 — which tier (1..gateTier). Capped at 4 (SponsorshipV3 max tier).
  const cap = Math.min(4, gateTier);
  const offeredTier = Math.max(1, Math.min(cap, Math.ceil(rng.next(0, cap))));

  // Draw 3 — the monthly pay for that tier.
  const payPerMonth = payForTier(offeredTier, rng);

  // Draw 4 — the deal duration (pays over time).
  const beatsRemaining = Math.round(
    rng.next(SPONSOR_DURATION.min, SPONSOR_DURATION.max),
  );

  if (offerRoll >= chance) {
    return null;
  }

  return {
    nameKey: null,
    tier: offeredTier,
    payPerMonth,
    beatsRemaining,
  };
}

export interface CollapseResult {
  kept: SponsorshipV3T[];
  terminated: SponsorshipV3T[];
}

/**
 * Terminate any active deal whose required tier now exceeds the player's current
 * reputation tier (the SC3 break-on-collapse cascade). A scandal that crashes
 * reputation below a deal's tier drops the deal — and with it the sponsor income
 * line in the ledger.
 */
export function terminateOnCollapse(
  sponsors: readonly SponsorshipV3T[],
  reputation: number,
): CollapseResult {
  const currentTier = reputationTier(reputation);
  const kept: SponsorshipV3T[] = [];
  const terminated: SponsorshipV3T[] = [];
  for (const deal of sponsors) {
    if (deal.tier > currentTier) {
      terminated.push(deal);
    } else {
      kept.push(deal);
    }
  }
  return { kept, terminated };
}

export interface TickResult {
  active: SponsorshipV3T[];
  expired: SponsorshipV3T[];
}

/**
 * Age all deals one beat: decrement beatsRemaining; a deal that reaches 0 expires
 * (it has paid out its full term). Returns the surviving + expired deals.
 */
export function tickSponsors(sponsors: readonly SponsorshipV3T[]): TickResult {
  const active: SponsorshipV3T[] = [];
  const expired: SponsorshipV3T[] = [];
  for (const deal of sponsors) {
    const next = { ...deal, beatsRemaining: deal.beatsRemaining - 1 };
    if (next.beatsRemaining <= 0) {
      expired.push(next);
    } else {
      active.push(next);
    }
  }
  return { active, expired };
}
