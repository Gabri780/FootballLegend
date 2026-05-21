import type Prando from 'prando';
import { ALL_SUB_STAT_KEYS, type Position, type SubStatKey } from '../attributes/schema';
import { computeFaceFromSubStats, computeOvr, type Faces } from '../attributes/ovr';
import { derivePeakFromId } from '../progression/peakAge';
import type { NpcPlayer } from '../entities';

/**
 * D-07 — tier-banded deterministic NPC squad generation. A club's `tier` (1-5)
 * drives the target mean OVR; sub-stats are sampled from the seeded `rng.world`
 * stream around that mean. Fully reproducible: two calls with identical args
 * produce byte-identical squads (no Date.now, no Math.random — SC5).
 *
 * Mirrors 01-03a's generatePlayer baseline (BASE + per-position deltas + jitter),
 * shifted by the tier mean so a tier-1 club averages ~78 OVR and a tier-5 ~60.
 */

/** Per-tier target mean OVR (stddev ~5). */
const TIER_MEAN_OVR: Record<number, number> = { 1: 78, 2: 73, 3: 68, 4: 64, 5: 60 };
/** Per-tier mean age (older, more settled squads at the top). */
const TIER_MEAN_AGE: Record<number, number> = { 1: 26, 2: 25, 3: 24, 4: 23, 5: 22 };

/** Squad composition: 3 GK, 8 DEF, 8 MID, 6 ATT = 25. */
const SQUAD_POSITIONS: Position[] = [
  'GK', 'GK', 'GK',
  'CB', 'CB', 'CB', 'LB', 'LB', 'RB', 'RB', 'CDM',
  'CDM', 'CM', 'CM', 'CM', 'CAM', 'CAM', 'CM', 'CM',
  'LW', 'RW', 'ST', 'ST', 'LW', 'RW',
];

const FACES: (keyof Faces)[] = [
  'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical',
];

// Per-position emphasis so an NPC's OVR tracks its position (mirror 01-03a).
const POSITION_DELTAS: Record<Position, Partial<Record<SubStatKey, number>>> = {
  GK: { heading: 6, marking: 6, jumping: 6, strength: 6, reactions: 6 },
  CB: { heading: 10, marking: 10, standingTackle: 6, slidingTackle: 6, strength: 6 },
  LB: { acceleration: 6, sprintSpeed: 6, crossing: 6, slidingTackle: 6, marking: 6 },
  RB: { acceleration: 6, sprintSpeed: 6, crossing: 6, slidingTackle: 6, marking: 6 },
  CDM: { marking: 6, interceptions: 6, shortPassing: 6, stamina: 6, standingTackle: 6 },
  CM: { vision: 6, shortPassing: 6, longPassing: 6, ballControl: 6, stamina: 6 },
  CAM: { vision: 6, shortPassing: 6, ballControl: 6, agility: 6, composure: 6 },
  LW: { acceleration: 6, sprintSpeed: 6, agility: 6, crossing: 6, balance: 6 },
  RW: { acceleration: 6, sprintSpeed: 6, agility: 6, crossing: 6, balance: 6 },
  ST: { positioning: 6, finishing: 6, shotPower: 6, composure: 6, heading: 6 },
};

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Box-Muller-ish normal sample from a uniform Prando stream. Exported so the
 * 02-04 named-star + newgen generators REUSE this exact sampler (no second
 * Box-Muller implementation — the SC5 determinism + the acceptance grep).
 */
export function sampleNormal(rng: Prando, mean: number, stddev: number): number {
  const u1 = Math.max(1e-9, rng.next());
  const u2 = rng.next();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * stddev;
}

export interface GenerateClubSquadInput {
  clubId: string;
  tier: number;
  rng: Prando;
}

/**
 * Generate a 25-player squad for a club. Consumes `rng.world`. Deterministic.
 */
export function generateClubSquad({ clubId, tier, rng }: GenerateClubSquadInput): NpcPlayer[] {
  const tierMean = TIER_MEAN_OVR[tier] ?? 60;
  const meanAge = TIER_MEAN_AGE[tier] ?? 22;
  // BASE shifted so the position-weighted OVR centers on the tier mean. The
  // 60-baseline player-gen lands ~63 OVR; shift the per-sub-stat mean up so the
  // resulting OVR averages the tier mean.
  const subStatMean = tierMean;

  const squad: NpcPlayer[] = [];

  for (let i = 0; i < SQUAD_POSITIONS.length; i++) {
    const position = SQUAD_POSITIONS[i];
    const deltas = POSITION_DELTAS[position];

    let subStats: Record<string, number> = {};
    let ovr = 0;
    // Re-sample until OVR is within +-6 of the tier mean (cap 3 attempts) so the
    // band stays tight without an unbounded loop (T-04a-04 DoS mitigation).
    for (let attempt = 0; attempt < 4; attempt++) {
      const next: Record<string, number> = {};
      for (const key of ALL_SUB_STAT_KEYS) {
        const delta = deltas[key] ?? 0;
        const raw = sampleNormal(rng, subStatMean + delta * 0.4, 5);
        next[key] = Math.round(clamp(1, 99, raw));
      }
      const faces = {} as Faces;
      for (const face of FACES) {
        faces[face] = computeFaceFromSubStats(face, next);
      }
      const o = computeOvr(position, faces);
      subStats = next;
      ovr = o;
      if (Math.abs(o - tierMean) <= 6) break;
    }

    const faces = {} as Faces;
    for (const face of FACES) {
      faces[face] = computeFaceFromSubStats(face, subStats);
    }

    const age = Math.round(clamp(16, 36, sampleNormal(rng, meanAge, 3.5)));
    const yearsRemaining = 1 + Math.floor(rng.next() * 4); // 1..4
    const id = `npc.${clubId}.${i.toString().padStart(2, '0')}`;
    // D-33 / CD-06 — individual peak + retirement age from the id hash (NO rng
    // draw — keeps the world/match stream byte-identical for the SC5 golden).
    const { peakAge, retiresAtAge } = derivePeakFromId(position, id);

    squad.push({
      id,
      clubId,
      positionId: position,
      age,
      attributes: {
        pace: faces.pace,
        shooting: faces.shooting,
        passing: faces.passing,
        dribbling: faces.dribbling,
        defending: faces.defending,
        physical: faces.physical,
        subStats: subStats as NpcPlayer['attributes']['subStats'],
      },
      ovr,
      contract: { clubId, yearsRemaining },
      peakAge,
      retiresAtAge,
    });
  }

  return squad;
}
