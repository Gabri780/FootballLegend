import type Prando from 'prando';
import { ALL_SUB_STAT_KEYS, type Face } from '../attributes/schema';
import { computeFaceFromSubStats, computeOvr, type Faces } from '../attributes/ovr';
import type { Player } from '../entities';
import { ageCurve, positionGroup } from './peakAge';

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

// 02-04 (D-33 / CD-06) — the age curve was generalized from the Phase-1 hard-coded
// 28/30 bands into a per-position INDIVIDUAL peak curve. The implementation now
// lives in ./peakAge (ageCurve(age, peakAge, positionGroup)); it is re-exported
// here for the EOS body + callers. A player whose peakAge defaults to 28 with no
// past-peak decline (age<peak) yields the identical +1 growth factor the Phase-1
// fixture produced — the golden career stays byte-identical (SC5).
export { ageCurve } from './peakAge';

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
  // D-33 — per-position individual peak curve. `peakAge` is additive with a 28
  // default, so a Phase-1 fixture player (no peakAge) ages on a 28-peak curve;
  // below peak that yields the same +1 growth the old hard-coded band produced.
  const ageFactor = ageCurve(player.age, player.peakAge ?? 28, positionGroup(player.positionId));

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
