/**
 * 03-04 Task 3 — the soft mental-health meter (D-24 / LIFE-HEALTH-03).
 *
 * A 0-100 stress/confidence meter that moves with life signals (divorce, scandal,
 * success, a good relationship) and SOFTLY nudges form — never athletically
 * determinant (D-24 closes the cascade without dominating it). Pure: no RNG, no
 * store/ui imports. Constants are tunable (CD-04).
 */

/** Tunable mental constants (CD-04) — small, bounded movements (D-24 soft). */
const MENTAL_CONSTANTS = {
  divorce: -22,
  scandal: -12,
  injury: -8,
  success: +14,
  relationship: +10,
  rest: +16,
  /** Max absolute form nudge from a full meter swing (soft — never determinant). */
  maxFormNudge: 0.1,
} as const;

/** The life signals that move the mental meter on a beat. */
export interface MentalSignals {
  divorce?: boolean;
  scandal?: boolean;
  injury?: boolean;
  success?: boolean;
  relationship?: boolean;
  rest?: boolean;
}

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Apply life signals to the 0-100 mental meter, returning the new (clamped) value.
 * Movements are SOFT and BOUNDED (D-24) — a single beat never swings the meter
 * wildly, and the result stays in [0,100].
 */
export function applyMental(mental: number, signals: MentalSignals): number {
  const c = MENTAL_CONSTANTS;
  let delta = 0;
  if (signals.divorce) delta += c.divorce;
  if (signals.scandal) delta += c.scandal;
  if (signals.injury) delta += c.injury;
  if (signals.success) delta += c.success;
  if (signals.relationship) delta += c.relationship;
  if (signals.rest) delta += c.rest;
  return clamp(0, 100, mental + delta);
}

/**
 * A thin, NON-DETERMINANT form nudge from the mental meter (D-24). Maps the 0-100
 * meter to a small signed multiplier-delta centered on the midpoint (50): a happy
 * player gets a tiny boost, a stressed one a tiny dip, bounded to ±maxFormNudge so
 * mental can never decide a match. The match engine adds this to form, it does not
 * gate it.
 */
export function formModifier(mental: number): number {
  const centered = (clamp(0, 100, mental) - 50) / 50; // [-1, 1]
  return centered * MENTAL_CONSTANTS.maxFormNudge;
}
