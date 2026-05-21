import { ageCurve, positionGroup } from '../progression/peakAge';
import type { LeagueState, NamedStar, NpcPlayer, WorldState } from '../entities';

/**
 * 02-04 (WORLD-05 / D-32 / D-33) — age the whole world one season.
 *
 * Every NPC + named star ages +1 each season and drifts their OVR along the
 * per-position peak curve (growth below peak, decline past it). This is what
 * makes stars rise, peak, and decline into retirement (the precondition for the
 * newgen backfill + the SC4 "no active players >40 / avg age ∈ [24,30]"
 * invariants). The user player is aged by the existing endOfSeasonDelta path, NOT
 * here. Pure — NO RNG (a deterministic curve drift); does not perturb any stream.
 */

function clampInt(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

/** Drift an OVR by the age curve (small per-season step), clamped to [1,99]. */
function driftOvr(ovr: number, age: number, peakAge: number, group: ReturnType<typeof positionGroup>): number {
  // The curve returns roughly [-3, +1]; scale to a gentle per-season OVR step.
  const step = ageCurve(age, peakAge, group);
  return clampInt(1, 99, ovr + step);
}

/** Age every NPC in a squad +1 and drift their OVR along their peak curve. */
function ageSquad(squad: NpcPlayer[], playerId?: string): NpcPlayer[] {
  return squad.map((m) => {
    if (playerId !== undefined && m.id === playerId) return m; // user aged elsewhere
    const age = Math.min(45, m.age + 1);
    const ovr = driftOvr(m.ovr, age, m.peakAge, positionGroup(m.positionId));
    return { ...m, age, ovr };
  });
}

/** Age every named star +1 and drift their OVR (D-32/D-33). Pure, no RNG. */
export function ageNamedStars(stars: NamedStar[]): NamedStar[] {
  return stars.map((s) => {
    const age = Math.min(45, s.age + 1);
    const ovr = driftOvr(s.ovr, age, s.peakAge, positionGroup(s.positionId));
    return { ...s, age, ovr };
  });
}

/**
 * Age the entire world one season: every league squad's NPCs + the named-star
 * roster. Returns a NEW world. The user player is skipped (aged via the EOS
 * delta). Pure — no RNG, deterministic.
 */
export function ageWorld(world: WorldState, playerId?: string): WorldState {
  const leagues: Record<string, LeagueState> = {};
  for (const [lid, league] of Object.entries(world.leagues)) {
    const squads: Record<string, NpcPlayer[]> = {};
    for (const [clubId, squad] of Object.entries(league.squads)) {
      squads[clubId] = ageSquad(squad, playerId);
    }
    leagues[lid] = { ...league, squads };
  }
  return {
    ...world,
    leagues,
    namedStars: ageNamedStars(world.namedStars),
  };
}
