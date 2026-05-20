import type Prando from 'prando';
import type { Fixture, NpcPlayer, Player, PlayerLine } from '../entities';

/**
 * The user-player is inserted into their club's squad as a Player (not an
 * NpcPlayer). A squad is therefore a mixed array; we read the common
 * `attributes`/`positionId`/`id`/`clubId` surface that both share.
 */
export type SquadMember = NpcPlayer | Player;

/** Position groups used by the attack/defense aggregate (CD-04). */
const ATTACK_POSITIONS = new Set(['LW', 'RW', 'ST', 'CAM']);
const DEFENSE_POSITIONS = new Set(['GK', 'CB', 'LB', 'RB', 'CDM']);

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Mean attacking or defending face across the relevant position group.
 * - attack: mean of (Shooting + Dribbling) / 2 over forwards/CAM
 * - defense: mean of (Defending + Physical) / 2 over keepers/defenders/CDM
 * Falls back to the whole-squad mean if a group is empty (degenerate squad).
 */
export function avgFaceForPositionGroup(
  squad: SquadMember[],
  group: 'attack' | 'defense',
): number {
  const positions = group === 'attack' ? ATTACK_POSITIONS : DEFENSE_POSITIONS;
  const members = squad.filter((m) => positions.has(m.positionId));
  const pool = members.length > 0 ? members : squad;
  if (pool.length === 0) return 50;
  let sum = 0;
  for (const m of pool) {
    const a = m.attributes;
    sum += group === 'attack' ? (a.shooting + a.dribbling) / 2 : (a.defending + a.physical) / 2;
  }
  return sum / pool.length;
}

/**
 * Compute the user-player's line for this fixture, or `null` if the player is
 * not in either squad (the common case across a league round).
 *
 * Phase 1: minutes are always 90 (no rotation — D-14). Goals/assists are sampled
 * from binomial-ish rolls weighted by Finishing / Vision, capped by the team's
 * actual goals so the line never exceeds the scoreline. Rating is a 1-10 scale
 * derived from contributions vs a baseline. All rolls consume `rng.match` so the
 * line is part of the SC5-deterministic match outcome.
 */
export function resolvePlayerLine(
  f: Fixture,
  homeSquad: SquadMember[],
  awaySquad: SquadMember[],
  homeGoals: number,
  awayGoals: number,
  userPlayerId: string | null,
  rng: Prando,
): PlayerLine | null {
  if (userPlayerId === null) return null;

  const inHome = homeSquad.find((m) => m.id === userPlayerId);
  const inAway = awaySquad.find((m) => m.id === userPlayerId);
  const member = inHome ?? inAway;
  if (!member) return null;

  const teamGoals = inHome ? homeGoals : awayGoals;
  const finishing = member.attributes.subStats.finishing;
  const vision = member.attributes.subStats.vision;

  // Goals: each team goal has a per-goal chance of being the player's, weighted
  // by finishing (0..99 -> ~0..0.5).
  let goals = 0;
  const goalChance = clamp(0, 0.6, finishing / 200);
  for (let g = 0; g < teamGoals; g++) {
    if (rng.next() < goalChance) goals++;
  }
  // Assists: of the remaining team goals, a vision-weighted chance.
  let assists = 0;
  const assistChance = clamp(0, 0.5, vision / 220);
  for (let g = 0; g < teamGoals - goals; g++) {
    if (rng.next() < assistChance) assists++;
  }

  // Rating: 6.0 baseline + contribution bonus, clamped 1..10, one decimal.
  const rawRating = 6.0 + goals * 1.2 + assists * 0.7 + (rng.next() - 0.5) * 0.6;
  const rating = Math.round(clamp(1, 10, rawRating) * 10) / 10;

  return {
    playerId: userPlayerId,
    clubId: inHome ? f.homeId : f.awayId,
    minutes: 90,
    goals,
    assists,
    rating,
  };
}
