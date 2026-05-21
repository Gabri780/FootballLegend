import type { WorldState } from '../entities';

/**
 * Derive a per-club "overall" from squad mean OVR when the world's persistent
 * `clubOveralls` record is not yet populated (it lands as a placeholder `{}` in
 * 02-01 and the WORLD-05 evolving-overall model is 02-04's job — D-16).
 *
 * 02-02 needs club overalls NOW so offer generation can derive market tiers and
 * filter bidders by ±1 tier (CD-03). This is a deterministic squad-mean fallback
 * (NO RNG): the mean of every squad member's OVR, rounded. When `clubOveralls`
 * IS populated (02-04+), the persisted value wins; this only fills the gaps.
 *
 * Pure — returns a NEW record keyed by club id across every modeled league.
 */
export function deriveClubOveralls(world: WorldState): Record<string, number> {
  const out: Record<string, number> = { ...world.clubOveralls };
  for (const league of Object.values(world.leagues)) {
    for (const [clubId, squad] of Object.entries(league.squads)) {
      if (out[clubId] !== undefined) continue; // persisted value wins (D-16)
      if (squad.length === 0) continue;
      const sum = squad.reduce((acc, m) => acc + m.ovr, 0);
      out[clubId] = Math.round(sum / squad.length);
    }
  }
  return out;
}
