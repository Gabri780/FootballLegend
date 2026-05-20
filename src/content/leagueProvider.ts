// INFRA-04 — league metadata with the dual-name build flag, mirroring
// contentProvider.ts. The internal/ (real) league file is dev-only; release
// builds (EXPO_PUBLIC_USE_REAL_NAMES !== 'true') load the public/ mirror.
// Club + league display NAMES are resolved separately via contentProvider —
// this module returns ID-only structural metadata (calendar, tiers, club IDs).
import { z } from 'zod';
import realEredivisie from './internal/leagues/eredivisie.real.json';
import publicEredivisie from './public/leagues/eredivisie.public.json';

const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';

const LeagueClub = z.object({
  id: z.string(),
  tier: z.number().int().min(1).max(5),
});

const LeagueMeta = z.object({
  id: z.literal('league.NL1'),
  name: z.string(),
  country: z.string(),
  tier: z.number().int().min(1).max(5),
  calendar: z.object({
    type: z.literal('double-round-robin'),
    matchdays: z.number().int().positive(),
  }),
  clubs: z.array(LeagueClub).length(18),
});

export type LeagueMetaT = z.infer<typeof LeagueMeta>;

// Phase 1 supports exactly one league. Both dictionaries share the same key set.
const LEAGUES: Record<string, unknown> = {
  'league.NL1': USE_REAL ? realEredivisie : publicEredivisie,
};

/**
 * Load a league's structural metadata by ID. Zod-validates the bundled JSON.
 * Throws on an unknown ID — Phase 1 supports only `league.NL1`.
 */
export function loadLeague(id: string): LeagueMetaT {
  const raw = LEAGUES[id];
  if (raw === undefined) {
    throw new Error(`Unknown league id: ${id}`);
  }
  return LeagueMeta.parse(raw);
}
