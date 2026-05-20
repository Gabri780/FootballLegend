// INFRA-04 — ID-only content with a dual-name build flag.
//
// The `./internal/realNames.json` import below is NOT bundled into public /
// release builds. metro.config.js installs a `resolver.resolveRequest` that, when
// EXPO_PUBLIC_USE_REAL_NAMES !== 'true', redirects ANY import resolving under
// src/content/internal/** to the empty stub src/content/emptyNames.js. So in a
// release build this import statically resolves to `{}` — Metro never reaches
// realNames.json, and no real club/league/player name enters the Hermes
// bytecode. (A runtime `process.env` branch alone is insufficient: Metro bundles
// every statically-resolvable import regardless of runtime flags, and Hermes
// does not obfuscate string literals.) In dev with the flag set to 'true', the
// redirect is inert and realNames.json loads normally.
//
// realNames.json is also gitignored (legal: real names never enter the repo);
// the same redirect resolves the import to the stub when the file is absent
// (e.g. a fresh `npm ci`), so public builds never crash on the missing file.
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
