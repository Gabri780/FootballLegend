import type Prando from 'prando';
import names from '@/content/randomNames.json';
import type { PartnerV3T } from '@/persistence/schema';

/**
 * 03-04 Task 1 — procedural partner generation (D-12 / LIFE-REL-01).
 *
 * A partner has 5 VISIBLE attrs (affection / fame / spend / personality /
 * wantsChildren) + 2 HIDDEN attrs (jealousy / loyalty) that drive the
 * affair-discovery risk (D-14) and divorce dynamics (D-16). The schema is
 * gender-neutral (no orientation field) per the deferred-ideas list.
 *
 * Pure + deterministic: ALL randomness flows from the PASSED Prando sub-stream
 * (the command layer hands in `rng.lifeRoll`). NEVER samples `rng.world` — that
 * would perturb the SC5-pinned match stream (RESEARCH Pitfall 1). The name pool
 * is the existing fictional, sweep-verified `randomNames.json` (dual-name
 * discipline — no raw real-name text), but read directly with the passed
 * sub-stream rather than via `pickRandomName` (which forces `rng.world`).
 */

const FIRST = names.first as string[];
const LAST = names.last as string[];

const PERSONALITIES = ['homebody', 'partyLover', 'ambitious', 'jealous'] as const;
type Personality = (typeof PERSONALITIES)[number];

/** Pick a "First Last" fictional name from the curated pool via a passed stream. */
function pickName(rng: Prando): string {
  const first = FIRST[Math.floor(rng.next(0, FIRST.length))] ?? FIRST[0];
  const last = LAST[Math.floor(rng.next(0, LAST.length))] ?? LAST[0];
  return `${first} ${last}`;
}

/**
 * Generate a procedural partner from a seeded sub-stream. Every attribute is
 * deterministic given the stream position, so the same seed reproduces the same
 * partner (INFRA-02).
 */
export function generatePartner(rng: Prando): PartnerV3T {
  const rawName = pickName(rng);
  const affection = Math.round(rng.next(40, 90));
  const fame = Math.round(rng.next(0, 100));
  const spend = Math.round(rng.next(10, 90));
  const personality: Personality =
    PERSONALITIES[Math.floor(rng.next(0, PERSONALITIES.length))] ?? 'homebody';
  const wantsChildren = rng.next() < 0.55;
  // Hidden modulators. A 'jealous' personality skews jealousy high.
  const jealousyBase = personality === 'jealous' ? rng.next(55, 100) : rng.next(0, 70);
  const jealousy = Math.round(jealousyBase);
  const loyalty = Math.round(rng.next(30, 95));

  return {
    nameKey: null,
    rawName,
    affection,
    fame,
    spend,
    personality,
    wantsChildren,
    jealousy,
    loyalty,
  };
}
