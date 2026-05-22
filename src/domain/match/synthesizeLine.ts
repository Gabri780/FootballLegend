import type Prando from 'prando';
import type { BracketTieV2T, PlayerLineV1T } from '../../persistence/schema';

/**
 * 05-01 (CD-02 / D-09) — synthesize the player's individual line for a
 * continental / national knockout TIE, which carries only a team scoreline (no
 * per-player squad). The player IS the protagonist (the D-04 gate guarantees they
 * played), so `teamGoals` is sourced from the resolved tie's scoreline (the
 * player's side), NOT a fixture squad.
 *
 * Mirrors `resolvePlayerLine`'s discipline (cap-by-team-goals + 6.0-baseline
 * rating, one decimal, clamp 1..10) so the synthesized line is statistically
 * consistent with the aggregate league path (SC5). The ONLY differences:
 *  - it reads `rng.liveMatch` (passed in), never `rng.match`;
 *  - it adds a broad position-aware contribution term (D-09) so a GK/CB/LB/RB/CDM
 *    sees their rating move from their OWN context (a clean sheet, a defensive
 *    night) — not only from goals. The output stays a valid `PlayerLineV1`.
 *
 * Domain-only: imports ONLY prando types + the PlayerLineV1 type. No SQLite, no UI.
 */

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Positions whose rating is driven by defensive contribution (D-09). */
const DEFENSIVE_POSITIONS = new Set(['GK', 'CB', 'LB', 'RB', 'CDM']);

/** The player's attribute surface the synthesized line needs (CD-02). */
export interface SynthesizeAttrs {
  finishing: number;
  vision: number;
  positionId: string;
  /** Defending sub-stat mean (or face) — drives the D-09 defensive rating term. */
  defending?: number;
  /** Physical contribution (optional, small term). */
  physical?: number;
}

/**
 * Synthesize a `PlayerLineV1` for `teamId` from the resolved tie + the player's
 * attributes, consuming the passed `rng` (the command supplies `rng.liveMatch`).
 * Identical (tie, teamId, attrs, playerId, seed) → identical line (deterministic).
 */
export function synthesizeLine(
  tie: BracketTieV2T,
  teamId: string,
  attrs: SynthesizeAttrs,
  playerId: string,
  rng: Prando,
): PlayerLineV1T {
  const inHome = tie.homeId === teamId;
  const teamGoals = inHome ? tie.homeGoals : tie.awayGoals;
  const oppGoals = inHome ? tie.awayGoals : tie.homeGoals;

  // Goals: each team goal has a per-goal finishing-weighted chance of being the
  // player's — capped by teamGoals so the line never exceeds the scoreline.
  let goals = 0;
  const goalChance = clamp(0, 0.6, attrs.finishing / 200);
  for (let g = 0; g < teamGoals; g++) {
    if (rng.next() < goalChance) goals++;
  }
  // Assists: of the remaining team goals, a vision-weighted chance.
  let assists = 0;
  const assistChance = clamp(0, 0.5, attrs.vision / 220);
  for (let g = 0; g < teamGoals - goals; g++) {
    if (rng.next() < assistChance) assists++;
  }

  // Rating: 6.0 baseline + attacking contribution + a broad position-aware term
  // (D-09). For a defensive position the rating moves on their own context — a
  // clean-sheet bonus when the opponent scored 0, plus a small defending-scaled
  // term — so a CB/GK is not pinned at 6.0 by a goalless line. A small jitter
  // (from rng) keeps lines varied without breaking determinism.
  const defending = attrs.defending ?? 50;
  const isDefensive = DEFENSIVE_POSITIONS.has(attrs.positionId);
  let defensiveTerm = 0;
  if (isDefensive) {
    // Clean-sheet bonus + a defending-scaled night, scaled DOWN if conceding.
    const cleanSheet = oppGoals === 0 ? 0.9 : 0;
    const concededPenalty = oppGoals * 0.35;
    defensiveTerm = cleanSheet + defending / 200 - concededPenalty;
  }

  const rawRating =
    6.0 + goals * 1.2 + assists * 0.7 + defensiveTerm + (rng.next() - 0.5) * 0.6;
  const rating = Math.round(clamp(1, 10, rawRating) * 10) / 10;

  return {
    playerId,
    clubId: teamId,
    minutes: 90,
    goals,
    assists,
    rating,
  };
}
