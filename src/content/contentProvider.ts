// INFRA-04 — ID-only content with a dual-name build flag.
// realNames.json is dev-only (gitignored; build-time excluded when
// EXPO_PUBLIC_USE_REAL_NAMES !== 'true'). Public/release builds resolve names
// from fictionalNames.json so no real club/league/player name ships to stores.
import realNames from './internal/realNames.json';
import fictionalNames from './public/fictionalNames.json';

const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';

const dict: Record<string, string> = USE_REAL
  ? (realNames as Record<string, string>)
  : (fictionalNames as Record<string, string>);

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
