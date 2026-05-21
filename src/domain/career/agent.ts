/**
 * CD-08 / D-09 — agent quality. A better agent raises wage/bonus terms and
 * attracts more interested clubs (a higher offer-count weight), and takes a
 * commission. PURE modifier mirroring applySpecialty — NO RNG, NO Date.now.
 *
 * `applyAgentQuality(terms, agentQuality)` returns NEW terms (does not mutate)
 * with the wage/bonus/offer-count uplift applied and the commission computed.
 * A higher-quality agent yields strictly better NET terms (gross uplift minus
 * commission) than a lower one for the same base offer.
 *
 * STARTER constants — the harness is the tuning oracle.
 */

/** The terms an agent modifies. `offerCountWeight` scales how many clubs bid. */
export interface OfferTerms {
  wage: number;
  signingBonus: number;
  offerCountWeight: number;
}

export interface AgentResult {
  wage: number;
  signingBonus: number;
  offerCountWeight: number;
  /** The agent's commission (deducted from the player's net), in raw €. */
  commission: number;
}

/**
 * Max fractional uplift a top agent (quality 1) adds to wage/bonus over a base
 * agent (quality 0). Quality 0.5 (the default) sits at half this uplift.
 */
export const MAX_TERMS_UPLIFT = 0.4;
/** Max fractional boost to the offer-count weight (more interested clubs). */
export const MAX_OFFER_COUNT_BOOST = 1.0;
/** Commission as a fraction of the (uplifted) wage; scales DOWN with quality so
 *  a better agent is also a more efficient one — the net stays monotone. */
export const MAX_COMMISSION_RATE = 0.06;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function applyAgentQuality(terms: OfferTerms, agentQuality: number): AgentResult {
  const q = clamp01(agentQuality);

  const upliftFactor = 1 + MAX_TERMS_UPLIFT * q;
  const wage = Math.round(terms.wage * upliftFactor);
  const signingBonus = Math.round(terms.signingBonus * upliftFactor);
  const offerCountWeight = terms.offerCountWeight * (1 + MAX_OFFER_COUNT_BOOST * q);

  // Commission rate DECREASES with quality (a top agent negotiates a leaner cut
  // relative to the bigger pie he secures), so net wage is strictly monotone in
  // quality: net = wage·(1 − rate(q)), both factors rising with q.
  const commissionRate = MAX_COMMISSION_RATE * (1 - 0.5 * q);
  const commission = Math.round(wage * commissionRate);

  return { wage, signingBonus, offerCountWeight, commission };
}
