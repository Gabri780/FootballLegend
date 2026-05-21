import type Prando from 'prando';
import { ALL_SUB_STAT_KEYS, type Position, type SubStatKey } from '../attributes/schema';
import { computeFaceFromSubStats, computeOvr, type Faces } from '../attributes/ovr';
import { derivePeakAge, deriveRetiresAtAge } from '../progression/peakAge';
import { sampleNormal } from '../npcs/generateClubSquad';
import { loadLeague, loadRowClubs } from '../../content/leagueProvider';
import { SIX_LEAGUE_IDS } from './leagues';
import type { NamedStar, WorldState } from '../entities';

/**
 * 02-04 (WORLD-04 / WORLD-05 / D-31 / CD-01) — generate the persistent named-star
 * roster the player follows across decades. Stars age on per-position peak curves
 * (D-33), transfer, win awards (recency-penalty rotation, awards.ts) and retire
 * (replaced by newgens, newgen.ts).
 *
 * Distribution (CD-01, ~120 total): 3 stars per tier-1 club + 1 per tier-2 club
 * across the 6 modeled leagues + ~12 rest-of-world internationals. Each star is a
 * top-quality player (OVR sampled high above the squad-NPC band) with an
 * individual peak + retirement age.
 *
 * Pure + deterministic: consumes ONLY `rng.regen` (the dedicated name-derived
 * sub-stream — zero base draws, so it never perturbs match/world/the SC5 golden).
 */

const FACES: (keyof Faces)[] = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];

// A star's position is drawn from a spread so the roster covers every line. The
// list is weighted toward attacking positions (more marketable "stars") but every
// position appears so newgen backfill never depopulates a line.
const STAR_POSITIONS: Position[] = [
  'GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST',
];

// Per-position emphasis (mirror generateClubSquad) so a star's OVR tracks its
// position rather than being a flat all-rounder.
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
 * Build a single named star. `meanOvr` sets the quality band (tier-1 stars are
 * world-class ~84, tier-2 ~80). Consumes `rng.regen`. The country is taken from
 * the league's country (modeled leagues) or supplied (ROW).
 */
export function makeNamedStar(
  rng: Prando,
  id: string,
  clubId: string,
  leagueId: string,
  countryId: string,
  meanOvr: number,
  ageMean = 25,
): NamedStar {
  const position = STAR_POSITIONS[Math.floor(rng.next(0, STAR_POSITIONS.length)) % STAR_POSITIONS.length];
  const deltas = POSITION_DELTAS[position];

  const subStats: Record<string, number> = {};
  let ovr = 0;
  for (let attempt = 0; attempt < 4; attempt++) {
    const next: Record<string, number> = {};
    for (const key of ALL_SUB_STAT_KEYS) {
      const delta = deltas[key] ?? 0;
      next[key] = Math.round(clamp(1, 99, sampleNormal(rng, meanOvr + delta * 0.4, 4)));
    }
    const faces = {} as Faces;
    for (const face of FACES) faces[face] = computeFaceFromSubStats(face, next);
    ovr = computeOvr(position, faces);
    Object.assign(subStats, next);
    if (Math.abs(ovr - meanOvr) <= 5) break;
  }

  const faces = {} as Faces;
  for (const face of FACES) faces[face] = computeFaceFromSubStats(face, subStats);

  const age = Math.round(clamp(18, 34, sampleNormal(rng, ageMean, 3)));
  const peakAge = derivePeakAge(position, rng);
  const retiresAtAge = deriveRetiresAtAge(position, peakAge, rng);

  return {
    id,
    clubId,
    leagueId,
    countryId,
    positionId: position,
    attributes: {
      pace: faces.pace,
      shooting: faces.shooting,
      passing: faces.passing,
      dribbling: faces.dribbling,
      defending: faces.defending,
      physical: faces.physical,
      subStats: subStats as NamedStar['attributes']['subStats'],
    },
    ovr,
    age,
    peakAge,
    retiresAtAge,
    ballonDorWins: 0,
    lastBallonDorSeason: 0,
    consecutiveBallonDor: 0,
  };
}

/**
 * Generate the full ~120-star roster (CD-01). Iterates the 6 modeled leagues in a
 * stable id order, then the ROW pool, so the rng.regen draw sequence is
 * reproducible (SC5). Consumes ONLY `rng.regen`.
 */
export function generateNamedStars(world: WorldState, rng: Prando): NamedStar[] {
  const stars: NamedStar[] = [];
  let counter = 0;

  for (const leagueId of SIX_LEAGUE_IDS) {
    const meta = loadLeague(`league.${leagueId}`);
    const countryId = meta.country;
    for (const club of meta.clubs) {
      // 3 stars per tier-1 club, 2 per tier-2 club, none below (CD-01). Tier-1
      // total ≈ 57 + tier-2 ≈ 40 + ~18 ROW ≈ 115 — within the ~120 realism band.
      const n = club.tier === 1 ? 3 : club.tier === 2 ? 2 : 0;
      const meanOvr = club.tier === 1 ? 84 : 80;
      for (let k = 0; k < n; k++) {
        const id = `star.${counter.toString().padStart(3, '0')}`;
        stars.push(makeNamedStar(rng, id, club.id, leagueId, countryId, meanOvr));
        counter++;
      }
    }
  }

  // ~18 rest-of-world internationals attached to the strongest ROW clubs (D-14):
  // they give the awards national-ranking + transfer market international depth.
  const rowClubs = [...loadRowClubs().clubs].sort((a, b) => b.overall - a.overall).slice(0, 18);
  for (const club of rowClubs) {
    const id = `star.${counter.toString().padStart(3, '0')}`;
    // ROW country derived from the club id suffix (e.g. club.row.POR → country.POR).
    const suffix = club.id.split('.').pop() ?? 'ROW';
    stars.push(makeNamedStar(rng, id, club.id, 'ROW', `country.${suffix}`, Math.min(85, club.overall + 4)));
    counter++;
  }

  return stars;
}
