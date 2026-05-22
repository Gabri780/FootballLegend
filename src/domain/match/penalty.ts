import type Prando from 'prando';

/**
 * 05-03 (D-16 / CD-03 — the penalty-resolution math).
 *
 * The player's OWN penalty is the SOLE in-match input of the entire game. The
 * outcome blends the player's RECORDED choice (corner + power) with their
 * penalties/composure stat and the keeper's reaction into a balanced make/miss —
 * a good choice is NEVER a guaranteed goal (D-16). This module is pure: all
 * randomness comes from the passed `rng` (the command supplies a `liveMatch`
 * sub-stream), so the kick is deterministic given the recorded choice + seed.
 *
 * Security V5 (T-05-07): the `{corner, power}` input crosses a trust boundary
 * (UI → domain). `resolvePenalty` validates the corner ∈ PENALTY_CORNERS (6) and
 * the power ∈ PENALTY_POWERS (3) against the allow-list and THROWS on anything
 * else BEFORE resolving — a tampered enum value can never reach the math.
 *
 * Determinism note: the keeper's guessed corner is drawn from the passed rng
 * INDEPENDENTLY of the player's choice (the choice matters but is never
 * telegraphed to the keeper's roll).
 */

/** The 6 corner options (Security V5 allow-list). TL/TC/TR/BL/BC/BR. */
export const PENALTY_CORNERS = ['TL', 'TC', 'TR', 'BL', 'BC', 'BR'] as const;
/** The 3 power steps (Security V5 allow-list). */
export const PENALTY_POWERS = ['placed', 'firm', 'power'] as const;

export type PenaltyCorner = (typeof PENALTY_CORNERS)[number];
export type PenaltyPower = (typeof PENALTY_POWERS)[number];

export type PenaltyOutcome = 'scored' | 'saved' | 'missed';

export interface PenaltyResult {
  scored: boolean;
  outcome: PenaltyOutcome;
}

export interface PenaltyInput {
  corner: PenaltyCorner;
  power: PenaltyPower;
  /** Player shooting-face `penalties` sub-stat (0..99). */
  penalties: number;
  /** Player dribbling-face `composure` sub-stat (0..99). */
  composure: number;
  /** Opponent keeper aggregate rating (0..99). */
  keeperRating: number;
}

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * (V5 / T-05-07) Validate a `{corner, power}` choice against the allow-list at a
 * TRUST BOUNDARY (e.g. the navigation route param / a deserialized save), narrowing
 * the untrusted input to the enum types. THROWS on anything off the allow-list so a
 * tampered enum value is rejected at the boundary — not only deep inside
 * `resolvePenalty`. Returns the validated choice for ergonomic call sites.
 */
export function validatePenaltyChoice(choice: {
  corner: unknown;
  power: unknown;
}): { corner: PenaltyCorner; power: PenaltyPower } {
  if (!PENALTY_CORNERS.includes(choice.corner as PenaltyCorner)) {
    throw new Error(`invalid penalty corner: ${String(choice.corner)}`);
  }
  if (!PENALTY_POWERS.includes(choice.power as PenaltyPower)) {
    throw new Error(`invalid penalty power: ${String(choice.power)}`);
  }
  return { corner: choice.corner as PenaltyCorner, power: choice.power as PenaltyPower };
}

/**
 * Locked balance constants (A2 tuning targets). The 0.97 ceiling on `pScore`
 * GUARANTEES a good choice is never a certain goal (D-16); the 0.30 floor keeps a
 * poor choice from ever being hopeless.
 */
const PSCORE_FLOOR = 0.3;
const PSCORE_CEIL = 0.97;
const BASE_FLOOR = 0.55;
const BASE_CEIL = 0.92;
/** A keeper-guessed corner is harder, NOT impossible. */
const KEEPER_GUESSED_FACTOR = 0.62;
/** Per-power multipliers; 'power' trades a touch more conversion for a mishit risk. */
const POWER_FACTOR: Record<PenaltyPower, number> = {
  placed: 0.95,
  firm: 1.0,
  power: 1.05,
};
/** Independent mishit (blazed over) chance when going for raw power. */
const POWER_MISHIT_CHANCE = 0.08;

/**
 * Resolve the player's own penalty. Validates the enum input (V5) then blends the
 * choice + penalties/composure vs the keeper into a balanced make/miss.
 */
export function resolvePenalty(input: PenaltyInput, rng: Prando): PenaltyResult {
  // (V5 / T-05-07) Validate the untrusted enum input against the allow-list FIRST.
  if (!PENALTY_CORNERS.includes(input.corner)) {
    throw new Error(`invalid penalty corner: ${String(input.corner)}`);
  }
  if (!PENALTY_POWERS.includes(input.power)) {
    throw new Error(`invalid penalty power: ${String(input.power)}`);
  }

  const { corner, power, penalties, composure, keeperRating } = input;

  // Base conversion from the taker's penalty/composure mean (0.55..0.92).
  const skill = (penalties + composure) / 2 / 100;
  const base = clamp(BASE_FLOOR, BASE_CEIL, BASE_FLOOR + skill * 0.4);

  // The keeper guesses a corner INDEPENDENTLY of the player's choice (drawn first
  // so the choice never telegraphs the roll). A keeper-rating nudge makes a strong
  // keeper slightly more likely to read the corner via the cornerKeeperFactor below.
  const keeperGuess = PENALTY_CORNERS[Math.floor(rng.next() * PENALTY_CORNERS.length)];
  const guessedRight = keeperGuess === corner;
  // A stronger keeper presses a guessed corner harder; capped so it never zeroes out.
  const keeperPressure = guessedRight
    ? clamp(0.5, KEEPER_GUESSED_FACTOR + 0.1, KEEPER_GUESSED_FACTOR + (50 - keeperRating) / 500)
    : 1.0;

  const powerFactor = POWER_FACTOR[power];

  // Going for raw power carries an independent mishit (blazed over) short-circuit.
  if (power === 'power' && rng.next() < POWER_MISHIT_CHANCE) {
    return { scored: false, outcome: 'missed' };
  }

  const pScore = clamp(PSCORE_FLOOR, PSCORE_CEIL, base * keeperPressure * powerFactor);

  if (rng.next() < pScore) {
    return { scored: true, outcome: 'scored' };
  }
  // A non-goal splits into saved (keeper got there) vs missed (off target). A
  // guessed-right keeper skews toward a save; otherwise it skews toward a miss.
  const saveShare = guessedRight ? 0.7 : 0.4;
  return rng.next() < saveShare
    ? { scored: false, outcome: 'saved' }
    : { scored: false, outcome: 'missed' };
}

/**
 * Resolve an NPC kick (either team) — no input parameter. Centers ~0.75 conversion
 * modulated by the taker-vs-keeper differential, clamped to a realistic band.
 */
export function resolveNpcPenalty(
  takerStrength: number,
  keeperRating: number,
  rng: Prando,
): PenaltyResult {
  const diff = clamp(-0.15, 0.15, (takerStrength - keeperRating) / 200);
  const pScore = clamp(0.55, 0.92, 0.75 + diff);
  if (rng.next() < pScore) {
    return { scored: true, outcome: 'scored' };
  }
  return rng.next() < 0.55
    ? { scored: false, outcome: 'saved' }
    : { scored: false, outcome: 'missed' };
}
