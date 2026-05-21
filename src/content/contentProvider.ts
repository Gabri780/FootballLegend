// INFRA-04 — ID-only content with a dual-name build flag (stubs + sidecars).
//
// `./internal/realNames.json` is a TRACKED, real-name-FREE stub: `{}`. It is in
// git, so this import always resolves on a clean checkout (CI / fresh `npm ci`) —
// lint, tsc, jest, and `expo export` all succeed — and a public/release build
// bundles only `{}`, so no real club/league/player name enters the Hermes
// bytecode. (A runtime `process.env` branch alone is insufficient: Metro bundles
// every statically-resolvable import regardless of runtime flags, and Hermes does
// not obfuscate string literals.)
//
// The real names live in the gitignored sidecar `./internal/realNames.private.json`
// (NEVER in git — legal release blocker). When EXPO_PUBLIC_USE_REAL_NAMES === 'true'
// AND that sidecar exists, metro.config.js (and jest's moduleNameMapper) redirect
// this `realNames.json` import → `realNames.private.json`, so dev/internal builds
// load real names from disk. With the flag off (or the sidecar absent) the import
// stays on the committed `{}` stub. Either way, real names never enter git or a
// public bundle.
import realNames from './internal/realNames.json';
import fictionalNames from './public/fictionalNames.json';
// 02-04 — named-star display names follow the SAME dual-name pattern: a tracked
// ID-only `namedStars.real.json` stub (+ gitignored sidecar redirected by
// metro/jest when EXPO_PUBLIC_USE_REAL_NAMES) and a public fictional mirror.
import realStarNames from './internal/namedStars.real.json';
import fictionalStarNames from './public/namedStars.public.json';

const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';

const realDict = realNames as Record<string, string>;
const fictionalDict = fictionalNames as Record<string, string>;
const realStarDict = realStarNames as Record<string, string>;
const fictionalStarDict = fictionalStarNames as Record<string, string>;

// Use real names only when explicitly enabled AND the real dictionary actually
// resolved to content (in release builds it is the empty `{}` stub). Falling
// back to fictionalNames whenever the real dict is empty keeps displayName()
// and countryIds() correct even if a build flag and bundle disagree. Star names
// merge the same way; the star keys (`star.NNN`) never collide with the club /
// league / country keys, so a single flat dict resolves them all.
const baseDict: Record<string, string> =
  USE_REAL && Object.keys(realDict).length > 0 ? realDict : fictionalDict;
const starDict: Record<string, string> =
  USE_REAL && Object.keys(realStarDict).length > 0 ? realStarDict : fictionalStarDict;
const dict: Record<string, string> = { ...baseDict, ...starDict };

/** Resolve a content ID to its display name. Never crashes — shows the ID on miss. */
export function displayName(id: string): string {
  return dict[id] ?? id;
}

/**
 * Player-origin/nationality country IDs, sorted by display name. The Origin funnel
 * screen (01-01b) lists these; 01-03a fills the full ~30-40 country baseline.
 *
 * Restricted to the 2-letter ISO origin scheme (`country.GB`, `country.AR`, …).
 * The dictionary also holds non-origin country IDs that must NOT appear in the
 * picker: the 3-letter league/national-team nations (`country.ENG`, `country.ESP`,
 * …), synthetic tournament fillers (`country.NAT00`…), and ROW star nationalities
 * derived from club suffixes (`country.POR`…). Those resolve via displayName() but
 * are not selectable origins, so we match exactly two uppercase letters here.
 */
const ORIGIN_COUNTRY_RE = /^country\.[A-Z]{2}$/;
export function countryIds(): string[] {
  return Object.keys(dict)
    .filter((id) => ORIGIN_COUNTRY_RE.test(id))
    .sort((a, b) => displayName(a).localeCompare(displayName(b)));
}
