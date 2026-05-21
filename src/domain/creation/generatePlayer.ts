import type { Rng } from '../rng';
import { ALL_SUB_STAT_KEYS, type Face, type Position, type SubStatKey } from '../attributes/schema';
import { computeFaceFromSubStats, computeOvr, type Faces } from '../attributes/ovr';
import { applySpecialty, type Specialty } from './specialty';
import { derivePeakFromId } from '../progression/peakAge';
import type { PlayerV1T } from '../../persistence/schema';

export interface GeneratePlayerInput {
  seed: string;
  position: Position;
  specialty: Specialty;
  countryId: string;
  clubId: string;
  rawName: string;
  /** The seeded Rng is passed IN — generatePlayer never creates one (T-03a-03). */
  rng: Rng;
}

/** Shared baseline for every sub-stat at the age-17 starting point. */
const BASE = 60;

/**
 * Per-position sub-stat deltas applied on top of BASE. Tune these (NOT the
 * jitter) if the harness shows OVR clustering too high/low — the jitter exists
 * purely to keep generated careers varied while staying deterministic (SC5).
 */
const POSITION_DELTAS: Record<Position, Partial<Record<SubStatKey, number>>> = {
  GK: { heading: 5, marking: 5, jumping: 5, strength: 5, reactions: 5 },
  CB: { heading: 10, marking: 10, standingTackle: 5, slidingTackle: 5, strength: 5 },
  LB: { acceleration: 5, sprintSpeed: 5, crossing: 5, slidingTackle: 5, marking: 5 },
  RB: { acceleration: 5, sprintSpeed: 5, crossing: 5, slidingTackle: 5, marking: 5 },
  CDM: { marking: 5, interceptions: 5, shortPassing: 5, stamina: 5, standingTackle: 5 },
  CM: { vision: 5, shortPassing: 5, longPassing: 5, ballControl: 5, stamina: 5 },
  CAM: { vision: 5, shortPassing: 5, ballControl: 5, agility: 5, composure: 5 },
  LW: { acceleration: 5, sprintSpeed: 5, agility: 5, crossing: 5, balance: 5 },
  RW: { acceleration: 5, sprintSpeed: 5, agility: 5, crossing: 5, balance: 5 },
  ST: { positioning: 5, finishing: 5, shotPower: 5, composure: 5, heading: 5 },
};

/** FNV-1a hash → stable hex id fragment (no RNG, deterministic on input). */
function hashId(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

const FACES: Face[] = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];

/**
 * CAR-01 — deterministic player generator. Same seed + same draft → byte-
 * identical PlayerV1. Consumes `rng.world` for small per-sub-stat jitter only
 * (preserves D-06 "no SCREEN rolls" while keeping SC5 determinism).
 */
export function generatePlayer(input: GeneratePlayerInput): PlayerV1T {
  const { position, specialty, countryId, clubId, rawName, rng } = input;

  // (1) position-banded base stats + small deterministic jitter.
  const deltas = POSITION_DELTAS[position];
  const subStats: Record<string, number> = {};
  for (const key of ALL_SUB_STAT_KEYS) {
    const delta = deltas[key] ?? 0;
    const jitter = Math.round(rng.world.next(-3, 3));
    const value = BASE + delta + jitter;
    subStats[key] = Math.max(1, Math.min(99, value));
  }

  // (2) specialty boost (purely additive, no RNG).
  const boosted = applySpecialty(subStats, specialty);

  // (3) compute the 6 faces from the boosted sub-stats.
  const faces = {} as Faces;
  for (const face of FACES) {
    faces[face] = computeFaceFromSubStats(face, boosted);
  }

  // (4) position-weighted OVR.
  const ovr = computeOvr(position, faces);

  // (5) assemble PlayerV1.
  const playerId = `player.user.${hashId(input.seed + rawName)}`;
  // D-33 / CD-06 — individual peak + retirement age, derived from the id hash so
  // NO rng.world draw is consumed (the golden match stream stays byte-identical).
  const { peakAge, retiresAtAge } = derivePeakFromId(position, playerId);
  return {
    id: playerId,
    nameKey: null,
    rawName,
    age: 17,
    countryId,
    positionId: position,
    attributes: {
      pace: faces.pace,
      shooting: faces.shooting,
      passing: faces.passing,
      dribbling: faces.dribbling,
      defending: faces.defending,
      physical: faces.physical,
      subStats: boosted as PlayerV1T['attributes']['subStats'],
    },
    ovr,
    specialty,
    contract: {
      clubId,
      yearsRemaining: 2,
      weeklyWage: 1000,
      // 02-02 (CAR-07) — the extended contract slots. A debut deal carries no
      // signing bonus, no release clause, and no performance clauses yet; these
      // are populated when the player accepts a transfer offer.
      signingBonus: 0,
      releaseClause: null,
      performanceClauses: [],
    },
    // D-19 (02-01) — accrued season minutes; 0 at career start, populated by
    // tickSeason from the player's squad role each season.
    minutesPlayed: 0,
    // 02-02 (CAR-08 / D-09) — debut agent quality (the default mid-tier agent).
    agentQuality: 0.5,
    // 02-04 (D-33 / CD-06) — individual peak + retirement age. The player does NOT
    // retire in Phase 2 (D-34); retiresAtAge is carried for parity + Phase 6.
    peakAge,
    retiresAtAge,
    // 02-GAP (SC3 / CR-02) — the player's Ballon d'Or recency ledger starts empty
    // at debut; tickSeason / advanceMatchday increment it on a win so the player is
    // subject to the same >3-consecutive rotation cap as NPC stars.
    ballonDorWins: 0,
    lastBallonDorSeason: 0,
    consecutiveBallonDor: 0,
  };
}
