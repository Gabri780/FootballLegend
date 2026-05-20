import names from './randomNames.json';
import type { Rng } from '@/domain/rng';

const FIRST = names.first as string[];
const LAST = names.last as string[];

/**
 * Pick a fictional "First Last" name from the curated pool, consuming two draws
 * from the seeded world stream (rng.world). The pool contains NO active
 * footballer names (T-03b-02) — Plan 02's real-name sweep verifies the bundle.
 *
 * Takes the Rng so the suggestion is deterministic + reproducible from a seed.
 */
export function pickRandomName(rng: Rng): string {
  const first = FIRST[Math.floor(rng.world.next(0, FIRST.length))] ?? FIRST[0];
  const last = LAST[Math.floor(rng.world.next(0, LAST.length))] ?? LAST[0];
  return `${first} ${last}`;
}
