import type Prando from 'prando';
import type { Player, TransferOffer, WorldState } from '../entities';
import { computeMarketValue } from './marketValue';
import { applyAgentQuality } from './agent';
import { TIER_SCALES, clampTier } from '../economy/scales';

/**
 * CD-03 (CAR-06) — deterministic transfer-offer generation. At each window a
 * batch of offers lands in the inbox (D-01), generated from form + age +
 * contract status + release-clause state (D-02), scaled by market value and the
 * agent modifier (D-09). Loans (D-04) are a first-class kind for young /
 * low-minutes players, triggered off the player's `minutesPlayed` — the 02-01
 * squad-role signal (D-19). There is NO fallback minutes derivation here: 02-01
 * guarantees minutesPlayed is populated each season.
 *
 * Consumes ONLY the passed `rng.transfer` stream, in a documented load-bearing
 * draw order (per candidate club: bid roll → wage jitter → fee jitter). Two
 * identically-seeded windows produce a byte-identical TransferOffer[] (the SC5
 * discipline applied to the inbox — see offers.golden.test.ts).
 *
 * STARTER constants — the harness is the tuning oracle. Tune the CONSTANTS,
 * never the algorithm.
 */

/** CD-03 sigmoid weights (form / value-fit / contract / clause / request). */
export const W_FORM = 0.35;
export const W_VALUE = 0.25;
export const W_CONTRACT = 0.2;
export const W_CLAUSE = 0.15;
export const W_REQUEST = 0.2;
/** Bid threshold subtracted inside the sigmoid (tunes the overall offer volume). */
export const BID_THRESHOLD = 0.35;
/** Minutes at/below which a young player attracts LOAN offers (D-04, off D-19). */
export const LOAN_MINUTES_CEILING = 1530; // rotation or below
/** Age at/below which loans are offered (a one-season move for minutes). */
export const LOAN_AGE_CEILING = 23;

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/** Derive a discrete market-tier (1 giant … 5 minnow) from a club overall. */
export function tierFromOverall(overall: number): number {
  if (overall >= 85) return 1;
  if (overall >= 78) return 2;
  if (overall >= 70) return 3;
  if (overall >= 62) return 4;
  return 5;
}

export interface GenerateOffersInput {
  player: Player;
  world: WorldState;
  window: 'summer' | 'winter';
  /** Recent form signal (standardized rating streak; 0 = neutral). */
  form: number;
  /** The player's individual peak age (D-33). */
  peakAge: number;
  /** Whether the player requested a transfer (D-03) — boosts offer odds/volume. */
  requestedTransfer: boolean;
  /** The `rng.transfer` stream (named sub-stream — see Rng). */
  rng: Prando;
}

/** Generate the window's deterministic offer batch (CD-03). */
export function generateOffers(input: GenerateOffersInput): TransferOffer[] {
  const { player, world, window, form, peakAge, requestedTransfer, rng } = input;

  const playerClubOverall = world.clubOveralls[player.contract.clubId] ?? 70;
  const playerTier = tierFromOverall(playerClubOverall);

  // Contract pressure rises as yearsRemaining → 0 (clubs swoop on expiring deals).
  const contractPressure = clamp(0, 1, (4 - player.contract.yearsRemaining) / 4);
  // Clause state: a triggerable release clause makes the player easier to prise.
  const clauseState = player.contract.releaseClause !== null ? 1 : 0;
  const requestSignal = requestedTransfer ? 1 : 0;

  // Loans (D-04): a young player on low minutes (the D-19 signal) draws loans.
  const wantsLoan =
    player.age <= LOAN_AGE_CEILING && player.minutesPlayed <= LOAN_MINUTES_CEILING;

  // Candidate clubs: every modeled club within ±1 market-tier of the player,
  // excluding the player's current club. Order is load-bearing (sorted by id).
  const candidates: { clubId: string; leagueId: string; tier: number }[] = [];
  for (const [leagueId, league] of Object.entries(world.leagues)) {
    for (const clubId of league.clubs) {
      if (clubId === player.contract.clubId) continue;
      const overall = world.clubOveralls[clubId];
      if (overall === undefined) continue;
      const tier = tierFromOverall(overall);
      if (Math.abs(tier - playerTier) <= 1) {
        candidates.push({ clubId, leagueId, tier });
      }
    }
  }
  candidates.sort((a, b) => a.clubId.localeCompare(b.clubId));

  const offers: TransferOffer[] = [];

  for (const cand of candidates) {
    // (1) bid roll — the first draw per candidate (load-bearing order).
    const score =
      W_FORM * form +
      W_VALUE * valueFit(player, cand.tier, form, peakAge, world) +
      W_CONTRACT * contractPressure +
      W_CLAUSE * clauseState +
      W_REQUEST * requestSignal -
      BID_THRESHOLD;
    const bidProb = sigmoid(score);
    const bidRoll = rng.next();
    if (bidRoll >= bidProb) {
      // No bid from this club; still must keep the draw order stable by NOT
      // drawing the wage/fee jitters (they only happen for an actual offer).
      continue;
    }

    // (2) wage jitter, (3) fee jitter — for the clubs that DO bid.
    const wageJitter = rng.next();
    const feeJitter = rng.next();

    const value = computeMarketValue({ player, tier: cand.tier, form, peakAge });
    const band = TIER_SCALES[clampTier(cand.tier)];
    const baseWage = Math.round(band.wage[0] + (band.wage[1] - band.wage[0]) * wageJitter);

    const agentTerms = applyAgentQuality(
      { wage: baseWage, signingBonus: Math.round(value * 0.05), offerCountWeight: 1 },
      player.agentQuality,
    );

    const isLoan = wantsLoan;
    const fee = isLoan
      ? 0
      : Math.round(value * (0.8 + feeJitter * 0.4)); // 80–120% of market value

    offers.push({
      id: `offer.${window}.${cand.clubId}`,
      clubId: cand.clubId,
      leagueId: cand.leagueId,
      kind: isLoan ? 'loan' : 'transfer',
      fee,
      wage: agentTerms.wage,
      length: isLoan ? 1 : lengthForTier(cand.tier),
      signingBonus: isLoan ? 0 : agentTerms.signingBonus,
      releaseClause: isLoan ? null : Math.round(fee * 1.5),
      performanceClauses: isLoan
        ? []
        : [{ trigger: 'goals' as const, threshold: 20, amount: Math.round(value * 0.02) }],
      clauseTriggered: false,
    });
  }

  return offers;
}

/**
 * Value-fit: how attractive the player's market value is relative to the bidding
 * tier's typical fee. A standardized [-1,1]-ish signal so it composes with form.
 */
function valueFit(
  player: Player,
  tier: number,
  form: number,
  peakAge: number,
  _world: WorldState,
): number {
  const value = computeMarketValue({ player, tier, form, peakAge });
  const band = TIER_SCALES[clampTier(tier)];
  const mid = (band.fee[0] + band.fee[1]) / 2;
  return clamp(-1, 1, (value - mid) / mid);
}

/** Deterministic contract length per bidding tier (giants offer longer deals). */
function lengthForTier(tier: number): number {
  if (tier <= 1) return 5;
  if (tier <= 2) return 4;
  if (tier <= 3) return 3;
  return 2;
}
