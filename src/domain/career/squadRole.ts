/**
 * D-19 — squad role from OVR-relative-to-same-position-teammates.
 *
 * The player's OVR vs the OVRs of their same-position teammates classifies them
 * as starter / rotation / benchwarmer, which drives minutes → form → call-ups.
 * This is the SINGLE minutes signal both loans (02-02 / D-04) and call-ups
 * (02-03 / CAR-09) consume.
 *
 * PURE + deterministic — a clamped percentile comparison, NO RNG, NO Date.now
 * (mirrors the oneShotResolver clamped-derivation discipline). Tune the
 * CONSTANTS below, never the algorithm.
 */

export type SquadRole = 'starter' | 'rotation' | 'benchwarmer';

/**
 * Percentile thresholds (fraction of same-position teammates the player must
 * out-rate). At/above STARTER_PCTL → starter; at/above ROTATION_PCTL → rotation;
 * below → benchwarmer. Starter constants — the harness is the tuning oracle.
 */
export const STARTER_PCTL = 0.6;
export const ROTATION_PCTL = 0.3;

/** Full-season minutes per role (D-19 → minutes). Starter constants. */
export const MINUTES_BY_ROLE: Record<SquadRole, number> = {
  starter: 3060, // ~90' across a 34-matchday season
  rotation: 1530, // ~half
  benchwarmer: 450, // sporadic cameos
};

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Classify the player's squad role from their OVR relative to their
 * same-position teammates' OVRs (the player's own OVR is NOT expected to be in
 * the list — pass teammates only). `samePositionSquadOvrs` may be empty (the
 * player is the only one in their position) → starter by default.
 */
export function computeSquadRole(playerOvr: number, samePositionSquadOvrs: number[]): SquadRole {
  if (samePositionSquadOvrs.length === 0) return 'starter';

  // Fraction of same-position teammates the player out-rates (>=, so ties count
  // in the player's favor — a player as good as all rivals is a starter).
  const beaten = samePositionSquadOvrs.filter((ovr) => playerOvr >= ovr).length;
  const percentile = clamp(0, 1, beaten / samePositionSquadOvrs.length);

  if (percentile >= STARTER_PCTL) return 'starter';
  if (percentile >= ROTATION_PCTL) return 'rotation';
  return 'benchwarmer';
}

/** Deterministic season minutes for a squad role (D-19). */
export function minutesForRole(role: SquadRole): number {
  return MINUTES_BY_ROLE[role];
}
