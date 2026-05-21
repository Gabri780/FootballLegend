// INFRA-04 — league metadata with the dual-name build flag, mirroring
// contentProvider.ts (stubs + sidecars). Each `./internal/leagues/<lg>.real.json`
// is a TRACKED, ID-only stub (no real league/club display names — `name` is the
// league ID); it exists in git so these imports resolve on a clean checkout. The
// real-name variants live in gitignored sidecars `<lg>.real.private.json`, to
// which metro/jest redirect only when EXPO_PUBLIC_USE_REAL_NAMES === 'true' and
// the sidecar exists. Release builds (flag off) load the public/ mirror via the
// USE_REAL branch below, so the internal stubs are never even read at runtime there.
// Club + league display NAMES are resolved separately via contentProvider —
// this module returns ID-only structural metadata (calendar, tiers, club IDs).
import { z } from 'zod';
import realEredivisie from './internal/leagues/eredivisie.real.json';
import publicEredivisie from './public/leagues/eredivisie.public.json';
import realEng from './internal/leagues/eng.real.json';
import publicEng from './public/leagues/eng.public.json';
import realEsp from './internal/leagues/esp.real.json';
import publicEsp from './public/leagues/esp.public.json';
import realIta from './internal/leagues/ita.real.json';
import publicIta from './public/leagues/ita.public.json';
import realGer from './internal/leagues/ger.real.json';
import publicGer from './public/leagues/ger.public.json';
import realFra from './internal/leagues/fra.real.json';
import publicFra from './public/leagues/fra.public.json';
import realRowClubs from './internal/rowClubs.real.json';
import publicRowClubs from './public/rowClubs.public.json';

const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';

const LeagueClub = z.object({
  id: z.string(),
  tier: z.number().int().min(1).max(5),
});

// 02-01 (WORLD-01) — the id literal relaxed from `z.literal('league.NL1')` to a
// string so the 6 modeled leagues validate, and the club count relaxed from
// `.length(18)` to `.min(16).max(20)` for real even rosters (D-11 / Pitfall 3).
const LeagueMeta = z.object({
  id: z.string(),
  name: z.string(),
  country: z.string(),
  tier: z.number().int().min(1).max(5),
  calendar: z.object({
    type: z.literal('double-round-robin'),
    matchdays: z.number().int().positive(),
  }),
  clubs: z.array(LeagueClub).min(16).max(20),
});

export type LeagueMetaT = z.infer<typeof LeagueMeta>;

/** A rest-of-world club — tier/overall only, NO table/calendar/squads (D-14). */
const RowClubMeta = z.object({
  id: z.string(),
  tier: z.number().int().min(1).max(5),
  overall: z.number().int().min(1).max(99),
});
const RowPoolMeta = z.object({ clubs: z.array(RowClubMeta) });
export type RowPoolMetaT = z.infer<typeof RowPoolMeta>;

// 02-01 — the 6 fully-modeled playable leagues (D-10): Big-5 + retained NL1.
const LEAGUES: Record<string, unknown> = {
  'league.NL1': USE_REAL ? realEredivisie : publicEredivisie,
  'league.ENG': USE_REAL ? realEng : publicEng,
  'league.ESP': USE_REAL ? realEsp : publicEsp,
  'league.ITA': USE_REAL ? realIta : publicIta,
  'league.GER': USE_REAL ? realGer : publicGer,
  'league.FRA': USE_REAL ? realFra : publicFra,
};

/**
 * Load a league's structural metadata by ID. Zod-validates the bundled JSON.
 * Throws on an unknown ID. Phase 2 supports the 6 modeled leagues.
 */
export function loadLeague(id: string): LeagueMetaT {
  const raw = LEAGUES[id];
  if (raw === undefined) {
    throw new Error(`Unknown league id: ${id}`);
  }
  return LeagueMeta.parse(raw);
}

/** Load the rest-of-world club pool (tier/overall only, D-14). */
export function loadRowClubs(): RowPoolMetaT {
  return RowPoolMeta.parse(USE_REAL ? realRowClubs : publicRowClubs);
}
