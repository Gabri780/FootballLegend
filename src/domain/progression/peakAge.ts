import type Prando from 'prando';
import type { Position } from '../attributes/schema';

/**
 * 02-04 (WORLD-05 / D-33 / CD-06) — per-position individual peak-age model.
 *
 * Every player (user + NPC + named star) gets an INDIVIDUAL peak age derived
 * deterministically from their position archetype + a small seeded jitter
 * (±1.5). Keepers peak late and decline slowly; pace-reliant wingers/forwards
 * peak early and decline faster as the physical face drops. The league-average
 * age invariant (SC4: top-league avg ∈ [24,30]) becomes EMERGENT from the
 * distribution of these individual peaks rather than a forced clamp.
 *
 * Pure: the only randomness is the caller-supplied seeded `rng` (jitter). No
 * Date.now / Math.random (SC5).
 */

/** Position archetype groups (CD-06) — drives BOTH the peak band and the decline rate. */
export type PositionGroup = 'GK' | 'CB_MID' | 'FB_CAM' | 'W_ST';

/** Map a position to its CD-06 archetype group. */
export function positionGroup(position: Position): PositionGroup {
  switch (position) {
    case 'GK':
      return 'GK';
    case 'CB':
    case 'CDM':
    case 'CM':
      return 'CB_MID';
    case 'LB':
    case 'RB':
    case 'CAM':
      return 'FB_CAM';
    case 'LW':
    case 'RW':
    case 'ST':
      return 'W_ST';
  }
}

/** Per-group mean peak age (CD-06: GK 32 / CB-MID 29 / FB-CAM 28 / W-ST 27). */
const PEAK_MEAN: Record<PositionGroup, number> = {
  GK: 32,
  CB_MID: 29,
  FB_CAM: 28,
  W_ST: 27,
};

/**
 * Per-group post-peak decline RATE multiplier (CD-06). A GK loses far less per
 * year past peak than a winger (physical-reliant). Larger = steeper decline.
 */
const DECLINE_RATE: Record<PositionGroup, number> = {
  GK: 0.08,
  CB_MID: 0.14,
  FB_CAM: 0.18,
  W_ST: 0.24,
};

/** Jitter half-range applied to the peak mean (CD-06: ±1.5). */
export const PEAK_JITTER = 1.5;

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/** FNV-1a hash → uint32, deterministic on input (no RNG, no Date.now). */
function hashStr(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Derive peakAge + retiresAtAge from a STABLE id hash — consuming ZERO RNG draws.
 *
 * Used for entities generated inside the rng.world world-build path (the user
 * player + NPC squads): drawing from rng.world to pick a peak would perturb the
 * match/NPC stream and break the SC5 golden. Hashing the id keeps every existing
 * draw byte-identical while still giving each entity an individual peak (D-33).
 */
export function derivePeakFromId(position: Position, id: string): {
  peakAge: number;
  retiresAtAge: number;
} {
  const grp = positionGroup(position);
  const mean = PEAK_MEAN[grp];
  const h = hashStr(`${id}:peak`);
  // Map the hash to a jitter in [−PEAK_JITTER, +PEAK_JITTER].
  const jitter = ((h % 1000) / 999) * (2 * PEAK_JITTER) - PEAK_JITTER;
  const peakAge = Math.round(clamp(24, 35, mean + jitter));
  const baseGap = grp === 'GK' ? 9 : grp === 'CB_MID' ? 8 : grp === 'FB_CAM' ? 7 : 6;
  const h2 = hashStr(`${id}:retire`);
  const retireJitter = (h2 % 4) - 1; // -1..2
  const retiresAtAge = Math.round(clamp(30, 45, peakAge + baseGap + retireJitter));
  return { peakAge, retiresAtAge };
}

/**
 * Derive an INDIVIDUAL peak age = round(positionMean + jitter ∈ [−1.5, 1.5]).
 * Consumes ONE draw from the caller's seeded stream. Clamped to [24,35] to match
 * the persisted schema bound.
 */
export function derivePeakAge(position: Position, rng: Prando): number {
  const mean = PEAK_MEAN[positionGroup(position)];
  const jitter = rng.next(-PEAK_JITTER, PEAK_JITTER);
  return Math.round(clamp(24, 35, mean + jitter));
}

/**
 * Derive a retirement age from the peak age: stars hang on roughly 6-9 years past
 * peak (keepers longer). Consumes ONE draw. Clamped to [30,45] (schema bound).
 */
export function deriveRetiresAtAge(position: Position, peakAge: number, rng: Prando): number {
  const grp = positionGroup(position);
  // GKs retire latest; pace-reliant attackers earliest. Base gap past peak.
  const baseGap = grp === 'GK' ? 9 : grp === 'CB_MID' ? 8 : grp === 'FB_CAM' ? 7 : 6;
  const jitter = Math.round(rng.next(-1, 2)); // -1..2
  return Math.round(clamp(30, 45, peakAge + baseGap + jitter));
}

/**
 * Age-vs-peak development direction (D-32 / D-33 / CD-06), generalized from the
 * Phase-1 hard-coded bands to a per-position peak curve:
 *  - below (peak − 1): improving, scaled by distance to peak (max +1).
 *  - within ±1 of peak: plateau (~0).
 *  - past peak: declining, accelerating with age at the per-group DECLINE_RATE,
 *    so a GK declines slower than a winger at the same age past peak.
 *
 * Returns a signed factor the EOS delta multiplies by minutes + jitter.
 */
export function ageCurve(age: number, peakAge: number, group: PositionGroup): number {
  if (age < peakAge - 1) {
    // Younger players grow; growth tapers as they approach peak (cap +1).
    const yearsToPeak = peakAge - age;
    return clamp(0, 1, yearsToPeak * 0.35);
  }
  if (age <= peakAge + 1) return 0; // plateau around the peak
  // Decline accelerates with years past peak at the per-group rate.
  const yearsPast = age - peakAge;
  return -DECLINE_RATE[group] * yearsPast - 0.5;
}
