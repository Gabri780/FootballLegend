import { z } from 'zod';

/**
 * CD-02 / CD-03 — the FIFA-style 6-face / 28-sub-stat attribute schema.
 *
 * The 28 sub-stats grouped under the 6 main faces. This constant is the SINGLE
 * source of truth for the sub-stat key set — `subStatsZodObject()` (below),
 * `computeFaceFromSubStats` (ovr.ts), `generatePlayer`, and the persistence
 * schema all derive their key list from here.
 *
 * NOTE (deviation from PLAN/RESEARCH verbatim — see SUMMARY): the canonical
 * 28-key set is anchored to the committed forward-compat fixture
 * `tests/fixtures/golden-career-v1.json`, which threat T-03a-04 requires to keep
 * validating against the tightened schema. That fixture uses `marking` for the
 * defending-awareness sub-stat and does NOT carry a `dribbling` sub-stat under
 * the dribbling face. The PLAN's prose listed 29 keys (an internal doc bug:
 * `pace 2 + shooting 6 + passing 6 + dribbling 6 + defending 5 + physical 4 = 29`),
 * so this schema drops the duplicate `dribbling` sub-stat (the `dribbling` FACE
 * remains) and keeps `marking`, landing on exactly 28 keys that match the golden
 * fixture. Specialty boosts referencing `defAwareness` map to `marking`.
 */
export const SUB_STATS_BY_FACE = {
  pace: ['acceleration', 'sprintSpeed'],
  shooting: ['positioning', 'finishing', 'shotPower', 'longShots', 'volleys', 'penalties'],
  passing: ['vision', 'crossing', 'freeKick', 'shortPassing', 'longPassing', 'curve'],
  dribbling: ['agility', 'balance', 'reactions', 'ballControl', 'composure'],
  defending: ['interceptions', 'heading', 'marking', 'standingTackle', 'slidingTackle'],
  physical: ['jumping', 'stamina', 'strength', 'aggression'],
} as const;

/** The 6 main attribute faces. */
export type Face = keyof typeof SUB_STATS_BY_FACE;

/** The 10 Phase-1 outfield/keeper positions (CD-02). */
export type Position = 'GK' | 'CB' | 'LB' | 'RB' | 'CDM' | 'CM' | 'CAM' | 'LW' | 'RW' | 'ST';

/** Flat list of every sub-stat key, derived from the constant. */
type SubStatKeysByFace = (typeof SUB_STATS_BY_FACE)[Face][number];
export type SubStatKey = SubStatKeysByFace;

/** The flat 28-key list at runtime (single source of truth). */
export const ALL_SUB_STAT_KEYS: readonly SubStatKey[] = Object.values(SUB_STATS_BY_FACE).flat() as SubStatKey[];

/**
 * Build the strict Zod object for the 28 sub-stats from the SUB_STATS_BY_FACE
 * constant — `{ <key>: z.number().int().min(1).max(99) }`. Keeps the persistence
 * schema's sub-stats shape locked to the one canonical key set.
 */
export function subStatsZodObject(): z.ZodObject<Record<SubStatKey, z.ZodNumber>> {
  const shape = {} as Record<SubStatKey, z.ZodNumber>;
  for (const key of ALL_SUB_STAT_KEYS) {
    shape[key] = z.number().int().min(1).max(99);
  }
  return z.object(shape);
}
