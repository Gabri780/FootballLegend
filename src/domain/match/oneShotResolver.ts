import type Prando from 'prando';
import type { Fixture, MatchResult, NpcPlayer, Player } from '../entities';
import { samplePoissonInt } from './poisson';
import { avgFaceForPositionGroup, resolvePlayerLine, type SquadMember } from './playerLine';

// CD-04 one-shot match math. These are STARTER constants (RESEARCH.md A5/L958);
// 01-05's headless harness verifies the season table (top ~70-80 pts, bottom
// ~20-30 pts) and tunes them. Tune the CONSTANTS, never the algorithm.
export const HOME_ADVANTAGE_GOALS = 0.3;
export const BASELINE_XG = 1.3;
export const DIFF_SCALE = 30;

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface ResolveMatchContext {
  /** Squad per club id (mixed NpcPlayer + the user Player). */
  squads: Record<string, SquadMember[]>;
  /** The user-player id, or null if not playing this season. */
  userPlayerId: string | null;
}

/**
 * Resolve a single fixture to a deterministic MatchResult (CD-04).
 *
 * Consumes `rng.match` ONLY — the home Poisson draw, then the away Poisson draw,
 * then the player-line rolls, all sequentially from the same `match` stream.
 * Flavor lines (01-04b) are drawn LATER from `rng.flavor` so they never perturb
 * the scoreline (RESEARCH.md L958). Two identically-seeded careers therefore
 * produce byte-identical match outcomes (SC5 — see match.golden.test.ts).
 */
export function resolveMatch(
  f: Fixture,
  ctx: ResolveMatchContext,
  rng: Prando,
): MatchResult {
  const homeSquad = ctx.squads[f.homeId] ?? [];
  const awaySquad = ctx.squads[f.awayId] ?? [];

  const hAtk = avgFaceForPositionGroup(homeSquad, 'attack');
  const hDef = avgFaceForPositionGroup(homeSquad, 'defense');
  const aAtk = avgFaceForPositionGroup(awaySquad, 'attack');
  const aDef = avgFaceForPositionGroup(awaySquad, 'defense');

  const hxG = clamp(0, 5, (hAtk - aDef) / DIFF_SCALE + BASELINE_XG + HOME_ADVANTAGE_GOALS);
  const axG = clamp(0, 5, (aAtk - hDef) / DIFF_SCALE + BASELINE_XG);

  // Order is load-bearing for determinism: home then away then player line.
  const homeGoals = samplePoissonInt(rng, hxG);
  const awayGoals = samplePoissonInt(rng, axG);

  const playerLine = resolvePlayerLine(
    f,
    homeSquad,
    awaySquad,
    homeGoals,
    awayGoals,
    ctx.userPlayerId,
    rng,
  );

  return {
    fixtureId: f.id,
    season: f.season,
    week: f.week,
    homeId: f.homeId,
    awayId: f.awayId,
    homeGoals,
    awayGoals,
    playerLine,
  };
}

// Re-export so callers can build the squad context from typed players.
export type { NpcPlayer, Player };
