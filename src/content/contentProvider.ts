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

const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';

const realDict = realNames as Record<string, string>;
const fictionalDict = fictionalNames as Record<string, string>;

// Use real names only when explicitly enabled AND the real dictionary actually
// resolved to content (in release builds it is the empty `{}` stub). Falling
// back to fictionalNames whenever the real dict is empty keeps displayName()
// and countryIds() correct even if a build flag and bundle disagree.
const dict: Record<string, string> =
  USE_REAL && Object.keys(realDict).length > 0 ? realDict : fictionalDict;

/** Resolve a content ID to its display name. Never crashes — shows the ID on miss. */
export function displayName(id: string): string {
  return dict[id] ?? id;
}

/**
 * All country IDs present in the active name dictionary (dev real-names or
 * release fictional-names), sorted by display name. The Origin funnel screen
 * (01-01b) lists these; 01-03a fills the full ~30-40 country baseline.
 */
export function countryIds(): string[] {
  return Object.keys(dict)
    .filter((id) => id.startsWith('country.'))
    .sort((a, b) => displayName(a).localeCompare(displayName(b)));
}
