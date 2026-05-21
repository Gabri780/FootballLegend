import type Prando from 'prando';

/**
 * 03-04 Task 1 — the affair-discovery risk curve (D-14 / RESEARCH Pitfall 4).
 *
 * Discovery is a CUMULATIVE EXPOSURE roll rolled each monthly beat: the risk
 * RISES with the player's fame, the affair's recklessness, how long it has been
 * hidden (duration), and the partner's HIDDEN jealousy (a jealous partner
 * catches you sooner). It is grounded in real attributes (D-05 organic, never
 * arcade) and deterministic from the seeded `rng.affairRisk` sub-stream
 * (INFRA-02). Being discreet (low recklessness) or ending the affair (the arc
 * stops rolling) lowers exposure.
 *
 * Pure: no store/ui imports; RNG injected. Constants are tunable (the
 * football-sim TIER_SCALES discipline — tune the CONSTANTS, never the formula).
 */

/** Tunable weights for the cumulative discovery formula (CD-04). */
const RISK_CONSTANTS = {
  /** Floor risk per beat once an affair is active. */
  base: 0.02,
  /** Fame contribution: a famous player is photographed more (paparazzi). */
  fameWeight: 0.0025, // *fame[0..100] -> up to +0.25
  /** Recklessness: indiscretion (public dates, careless contact). */
  recklessnessWeight: 0.003, // *recklessness[0..100] -> up to +0.30
  /** Duration: the longer it runs, the likelier a slip. Per beat hidden. */
  durationWeight: 0.02, // *beatsHidden -> grows over time
  /** Partner jealousy: a suspicious partner actively watches. */
  jealousyWeight: 0.0022, // *jealousy[0..100] -> up to +0.22
} as const;

export interface AffairArcData {
  /** Beats the affair has gone undiscovered (duration). */
  beatsHidden: number;
  /** 0-100 indiscretion level; lower = discreet, lower exposure. */
  recklessness: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Cumulative affair-discovery risk for THIS beat, in [0,1]. Rises monotonically
 * with EACH of fame, recklessness, beatsHidden and partnerJealousy (D-14).
 */
export function discoveryRisk(
  arc: AffairArcData,
  fame: number,
  partnerJealousy: number,
): number {
  const k = RISK_CONSTANTS;
  const risk =
    k.base +
    fame * k.fameWeight +
    arc.recklessness * k.recklessnessWeight +
    arc.beatsHidden * k.durationWeight +
    partnerJealousy * k.jealousyWeight;
  return clamp01(risk);
}

/**
 * Roll discovery for this beat from the seeded `rng.affairRisk` stream.
 * Deterministic: the same seed + risk reproduces the same outcome (Pitfall 4).
 */
export function rollDiscovery(risk: number, rng: Prando): boolean {
  return rng.next() < clamp01(risk);
}

/**
 * Lower the affair's exposure: ending or being discreet drops recklessness
 * toward a floor (the player chose to cool the affair). Returns updated arc
 * data; the caller persists it via `set_arc_data` (D-04 stateful arc).
 */
export function beDiscreet(arc: AffairArcData): AffairArcData {
  return { ...arc, recklessness: Math.max(0, arc.recklessness - 25) };
}
