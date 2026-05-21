import type Prando from 'prando';
import { ALL_SUB_STAT_KEYS, type Position, type SubStatKey } from '../attributes/schema';
import { computeFaceFromSubStats, computeOvr, type Faces } from '../attributes/ovr';
import { derivePeakAge, deriveRetiresAtAge } from '../progression/peakAge';
import { sampleNormal } from '../npcs/generateClubSquad';
import { makeNamedStar } from './namedStars';
import type { LeagueState, NamedStar, NpcPlayer, WorldState } from '../entities';

/**
 * 02-04 (WORLD-05 / CD-02) — per-club youth-academy backfill.
 *
 * When an NPC or named star reaches `retiresAtAge` it is removed; a 16-19yo
 * replacement of the SAME position is generated for the SAME club so per-position
 * squad counts stay stable and the world never depopulates as stars retire.
 * ~10-15% of newgens are "wonderkids" (a higher OVR ceiling — future stars).
 *
 * Pure + deterministic: consumes ONLY `rng.regen` (the dedicated name-derived
 * sub-stream, zero base draws — never perturbs match/world/the SC5 golden). The
 * user player is NEVER touched (they do not retire in Phase 2, D-34).
 */

const FACES: (keyof Faces)[] = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];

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

/** Fraction of newgens that are wonderkids (CD-02: ~10-15%). */
export const WONDERKID_RATE = 0.12;

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Generate a 16-19yo academy newgen for `clubId` at `position`. `tierMean` sets
 * the base band; a wonderkid rolls a higher ceiling. Consumes `rng.regen`.
 */
function makeNewgenNpc(
  rng: Prando,
  id: string,
  clubId: string,
  position: Position,
  tierMean: number,
): NpcPlayer {
  const wonderkid = rng.next() < WONDERKID_RATE;
  // Newgens debut below the senior band; a wonderkid starts notably higher (the
  // ceiling they grow into via the EOS curve over the coming seasons).
  const mean = wonderkid ? tierMean + 2 : tierMean - 6;
  const deltas = POSITION_DELTAS[position];

  const subStats: Record<string, number> = {};
  for (const key of ALL_SUB_STAT_KEYS) {
    const delta = deltas[key] ?? 0;
    subStats[key] = Math.round(clamp(1, 99, sampleNormal(rng, mean + delta * 0.4, 5)));
  }
  const faces = {} as Faces;
  for (const face of FACES) faces[face] = computeFaceFromSubStats(face, subStats);
  const ovr = computeOvr(position, faces);

  const age = Math.round(clamp(16, 19, sampleNormal(rng, 17.5, 1)));
  const peakAge = derivePeakAge(position, rng);
  const retiresAtAge = deriveRetiresAtAge(position, peakAge, rng);
  const yearsRemaining = 2 + Math.floor(rng.next() * 3); // 2..4

  return {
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
  };
}

/** Tier-mean OVR a club's newgens center on (mirror generateClubSquad bands). */
const TIER_MEAN_OVR: Record<number, number> = { 1: 78, 2: 73, 3: 68, 4: 64, 5: 60 };

export interface BackfillResult {
  world: WorldState;
  /** Ids of NPCs/stars that retired this season (the D-30 headline source). */
  retired: string[];
  /** Ids of newgens generated this season. */
  newgens: string[];
}

/**
 * Retire every NPC + named star at/over `retiresAtAge`, generate same-club,
 * same-position replacements, and return the updated world. The user player is
 * skipped (they never retire in Phase 2, D-34 — and they are not stored in
 * namedStars). Iterates leagues in a stable id order so the rng.regen draw
 * sequence is reproducible (SC5).
 */
export function backfillNewgens(world: WorldState, rng: Prando, playerId?: string): BackfillResult {
  const retired: string[] = [];
  const newgens: string[] = [];
  let serial = 0;

  // --- league squads ---
  const leagues: Record<string, LeagueState> = {};
  for (const lid of Object.keys(world.leagues).sort()) {
    const league = world.leagues[lid];
    const meta = league.clubs;
    const squads: Record<string, NpcPlayer[]> = {};
    for (const clubId of meta) {
      const squad = league.squads[clubId] ?? [];
      const survivors: NpcPlayer[] = [];
      const replacements: NpcPlayer[] = [];
      for (const npc of squad) {
        const isUser = playerId !== undefined && npc.id === playerId;
        if (!isUser && npc.age >= npc.retiresAtAge) {
          retired.push(npc.id);
          // Tier inferred from the club's current squad mean band: keep it simple
          // and reuse a tier-3-ish mean unless we can read the league meta tier.
          const id = `newgen.${lid}.${clubId}.${(serial++).toString(36)}`;
          const tierMean = squadTierMean(squad);
          replacements.push(makeNewgenNpc(rng, id, clubId, npc.positionId, tierMean));
          newgens.push(id);
        } else {
          survivors.push(npc);
        }
      }
      squads[clubId] = [...survivors, ...replacements];
    }
    leagues[lid] = { ...league, squads };
  }

  // --- named stars ---
  const survivingStars: NamedStar[] = [];
  const newStars: NamedStar[] = [];
  for (const star of world.namedStars) {
    if (star.age >= star.retiresAtAge) {
      retired.push(star.id);
      const id = `star.new.${(serial++).toString(36)}`;
      // A newgen star debuts at a solid-but-not-elite band; it grows via the EOS
      // curve. Same club so the club keeps its star count.
      const meanOvr = star.leagueId === 'ROW' ? 78 : 79;
      newStars.push(makeNamedStar(rng, id, star.clubId, star.leagueId, star.countryId, meanOvr, 18));
      newgens.push(id);
    } else {
      survivingStars.push(star);
    }
  }

  return {
    world: {
      ...world,
      leagues,
      namedStars: [...survivingStars, ...newStars],
    },
    retired,
    newgens,
  };
}

/** Estimate a squad's tier-mean band from its current mean OVR (no content read). */
function squadTierMean(squad: NpcPlayer[]): number {
  if (squad.length === 0) return TIER_MEAN_OVR[3];
  const mean = squad.reduce((a, m) => a + m.ovr, 0) / squad.length;
  // Snap to the nearest tier band.
  let best = 3;
  let bestDist = Infinity;
  for (const [tier, tm] of Object.entries(TIER_MEAN_OVR)) {
    const d = Math.abs(mean - tm);
    if (d < bestDist) {
      bestDist = d;
      best = Number(tier);
    }
  }
  return TIER_MEAN_OVR[best];
}
