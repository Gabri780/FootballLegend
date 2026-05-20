/**
 * D-06 — specialty boosts. Each specialty adds +3 to exactly 3 sub-stats.
 * Purely additive — NO RNG consumption (D-06: "no random rolls in character
 * creation").
 *
 * NOTE: the canonical sub-stat key set uses `marking` for defensive awareness
 * (see src/domain/attributes/schema.ts deviation note), so Wall/Sweeper boost
 * `marking` rather than the PLAN's `defAwareness`.
 */
export const SPECIALTY_BOOSTS = {
  Finisher: { finishing: 3, positioning: 3, composure: 3 },
  Playmaker: { vision: 3, shortPassing: 3, longPassing: 3 },
  Speedster: { acceleration: 3, sprintSpeed: 3, agility: 3 },
  Wall: { standingTackle: 3, slidingTackle: 3, marking: 3 },
  Sweeper: { interceptions: 3, marking: 3, reactions: 3 },
} as const;

export type Specialty = keyof typeof SPECIALTY_BOOSTS;

/**
 * Returns a NEW sub-stats object with the specialty's target keys +3 (capped at
 * 99). Does not mutate the input.
 */
export function applySpecialty(
  subStats: Record<string, number>,
  specialty: Specialty,
): Record<string, number> {
  const next = { ...subStats };
  for (const [key, boost] of Object.entries(SPECIALTY_BOOSTS[specialty])) {
    next[key] = Math.min(99, (next[key] ?? 0) + boost);
  }
  return next;
}
