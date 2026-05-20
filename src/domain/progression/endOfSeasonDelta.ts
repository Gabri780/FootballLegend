import type Prando from 'prando';
import { ALL_SUB_STAT_KEYS, type Face } from '../attributes/schema';
import { computeFaceFromSubStats, computeOvr, type Faces } from '../attributes/ovr';
import type { Player } from '../entities';

/**
 * D-08 — end-of-season development. The ONLY attribute-progression hook in the
 * game: no in-season micro-adjustments. Inputs are minutes played + an
 * age-vs-peak curve; Phase 3 training intensity multiplies `minutesFactor`
 * through this same hook (no new code path).
 *
 * Pure + deterministic: consumes `rng.world`. Every resulting sub-stat is
 * clamped to [1,99] (T-04a-01 mitigation).
 */

const FACES: Face[] = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];

/** Full-season minutes for a 34-game season (≈ 90 * 38 with cups headroom). */
const FULL_SEASON_MINUTES = 3400;

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Age-vs-peak development direction:
 * - under 28: improving (+1 base)
 * - 28-30: plateau (0)
 * - over 30: declining, accelerating with age (-1 - (age-30)*0.2)
 */
export function ageCurve(age: number): number {
  if (age < 28) return 1;
  if (age <= 30) return 0;
  return -1 - (age - 30) * 0.2;
}

export interface EndOfSeasonDeltaInput {
  player: Player;
  seasonMinutes: number;
  rng: Prando;
}

export interface EndOfSeasonDeltaResult {
  deltas: Record<string, number>;
  newSubStats: Record<string, number>;
  newAttributes: Player['attributes'];
  newOvr: number;
}

export function endOfSeasonDelta({
  player,
  seasonMinutes,
  rng,
}: EndOfSeasonDeltaInput): EndOfSeasonDeltaResult {
  const minutesFactor = clamp(0, 1, seasonMinutes / FULL_SEASON_MINUTES);
  const ageFactor = ageCurve(player.age);

  const deltas: Record<string, number> = {};
  const newSubStats: Record<string, number> = {};

  for (const key of ALL_SUB_STAT_KEYS) {
    const current = player.attributes.subStats[key];
    // Magnitude scales with minutes + a small deterministic jitter; sign from age.
    const raw = minutesFactor * ageFactor * (1 + rng.next() * 0.5);
    const delta = Math.round(raw);
    const clamped = clamp(1, 99, current + delta);
    deltas[key] = clamped - current; // effective delta after clamping
    newSubStats[key] = clamped;
  }

  const faces = {} as Faces;
  for (const face of FACES) {
    faces[face] = computeFaceFromSubStats(face, newSubStats);
  }
  const newOvr = computeOvr(player.positionId, faces);

  const newAttributes: Player['attributes'] = {
    pace: faces.pace,
    shooting: faces.shooting,
    passing: faces.passing,
    dribbling: faces.dribbling,
    defending: faces.defending,
    physical: faces.physical,
    subStats: newSubStats as Player['attributes']['subStats'],
  };

  return { deltas, newSubStats, newAttributes, newOvr };
}
