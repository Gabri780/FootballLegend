/**
 * 03-03 (D-10 / D-11 / LIFE-IMG-01/03/04) — the single 0-100 public-reputation
 * score that gates sponsor tiers.
 *
 * Reputation moves on bounded signals (on-pitch performance, sponsor presence,
 * social activity) and is dragged down by FAME-AMPLIFIED scandals — a bigger
 * star takes a bigger hit for the same wrongdoing (D-10). The 0-100 score maps
 * to four tiers that gate which sponsorships a player can attract (D-11/D-20).
 *
 * Deterministic — no RNG (the movement is a pure formula; randomness lives in
 * the events that supply the severity/signals upstream). All constants are
 * tunable in the scales.ts discipline: tune the CONSTANTS, never the algorithm.
 *
 * Pure boundary: NO store / ui / persistence-runtime imports.
 */

/** Per-signal weights — how much each beat signal nudges reputation. */
export const REPUTATION_WEIGHTS = {
  performance: 6,
  sponsorPresence: 4,
  socialActivity: 5,
} as const;

/** Max absolute reputation movement in a single beat (anti-slam clamp). */
export const MAX_BEAT_MOVE = 20;

/**
 * Scandal tuning: a base hit scaled by severity, then fame-amplified. The hit is
 * `baseHit * severity * (1 + fame/100 * FAME_AMP_K)` — at fame 0 the hit is the
 * raw base*severity; at fame 100 it is amplified by (1 + FAME_AMP_K)x (D-10).
 */
export const SCANDAL_BASE_HIT = 25;
export const FAME_AMP_K = 1.5;

/** The reputation thresholds gating sponsor tiers 1-4 (D-11). */
export const REPUTATION_TIER_THRESHOLDS = {
  tier4: 75,
  tier3: 55,
  tier2: 35,
} as const;

/** Clamp a reputation value into the schema-mandated [0,100] range. */
function clampRep(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export interface ReputationSignals {
  /** On-pitch performance signal, roughly [-1, 1]. */
  performance?: number;
  /** Visible sponsor presence signal, roughly [0, 1]. */
  sponsorPresence?: number;
  /** Social-media activity signal, roughly [-1, 1]. */
  socialActivity?: number;
  /** An optional scandal this beat — routed through the fame-amplified hit. */
  scandal?: { fame: number; severity: number };
}

/**
 * Move reputation by the weighted, per-beat-bounded sum of the signals, then
 * subtract any scandal hit, clamped to [0,100]. The non-scandal movement is
 * capped at ±MAX_BEAT_MOVE so no single beat slams the meter; a scandal can
 * exceed that cap (a career-defining event is allowed to swing harder).
 */
export function applyReputation(rep: number, signals: ReputationSignals): number {
  const raw =
    (signals.performance ?? 0) * REPUTATION_WEIGHTS.performance +
    (signals.sponsorPresence ?? 0) * REPUTATION_WEIGHTS.sponsorPresence +
    (signals.socialActivity ?? 0) * REPUTATION_WEIGHTS.socialActivity;

  const bounded = Math.max(-MAX_BEAT_MOVE, Math.min(MAX_BEAT_MOVE, raw));
  let next = rep + bounded;

  if (signals.scandal) {
    next = applyScandal(next, signals.scandal.fame, signals.scandal.severity);
    return next; // applyScandal already clamps.
  }
  return clampRep(next);
}

/**
 * Apply a fame-amplified scandal hit. The hit grows with both `severity`
 * (0-1 magnitude of the wrongdoing) and `fame` (0-100) — a higher-fame player
 * loses MORE reputation for the same severity (D-10 / LIFE-IMG-04). Clamped to
 * [0,100].
 */
export function applyScandal(rep: number, fame: number, severity: number): number {
  const amplification = 1 + (fame / 100) * FAME_AMP_K;
  const hit = SCANDAL_BASE_HIT * severity * amplification;
  return clampRep(rep - hit);
}

/**
 * Map the 0-100 reputation score to a sponsor tier 1-4 (D-11/D-20). Threshold
 * bands: ≥75→4, ≥55→3, ≥35→2, else 1.
 */
export function reputationTier(rep: number): 1 | 2 | 3 | 4 {
  if (rep >= REPUTATION_TIER_THRESHOLDS.tier4) return 4;
  if (rep >= REPUTATION_TIER_THRESHOLDS.tier3) return 3;
  if (rep >= REPUTATION_TIER_THRESHOLDS.tier2) return 2;
  return 1;
}
