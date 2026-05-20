// INFRA-04 — league metadata with the dual-name build flag, mirroring
// contentProvider.ts (stubs + sidecars). `./internal/leagues/eredivisie.real.json`
// is a TRACKED, ID-only stub (no real league/club display names — `name` is the ID
// `league.NL1`); it exists in git so this import resolves on a clean checkout. The
// real-name variant lives in the gitignored sidecar `eredivisie.real.private.json`,
// to which metro/jest redirect only when EXPO_PUBLIC_USE_REAL_NAMES === 'true' and
// the sidecar exists. Release builds (flag off) load the public/ mirror via the
// USE_REAL branch below, so the internal stub is never even read at runtime there.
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
