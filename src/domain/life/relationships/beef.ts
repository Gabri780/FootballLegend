import type Prando from 'prando';
import type { NamedStarV2T } from '@/persistence/schema';

/**
 * 03-04 Task 2 — beef = a STATEFUL ARC bound to a NAMED rival (D-15 / D-31 /
 * LIFE-IMG-05).
 *
 * A beef binds a rival id from the LIVE `world.namedStars` roster (D-31 reuse —
 * never invents an NPC) and recurs across beats: escalate/cool transitions move
 * an `intensity` stored in the arc's `data`, and an escalation surfaces a
 * reputation delta (the recurring media event, LIFE-IMG-05). The arc itself
 * lives in `life.arcs.beef` (the generic arc mechanism from 03-02); this module
 * is the pure math the arc effects call.
 *
 * Pure: no store/ui imports; RNG injected (the command layer passes a sub-stream
 * — `rng.lifeRoll` — never `rng.world`, to keep the SC5 match stream untouched).
 * `arcData` values are numbers only, matching ArcStateV3.data
 * (`Record<string, number>`); the rival id is returned alongside for binding.
 */

/** Tunable beef constants (CD-04). */
const BEEF_CONSTANTS = {
  /** Intensity an escalation adds per beat. */
  escalateStep: 1,
  /** Intensity a cool removes per beat. */
  coolStep: 1,
  /** Starting intensity when a beef begins. */
  startIntensity: 1,
  /** Reputation moved by an escalation (a media spat — small + signed). */
  escalateReputationDelta: -4,
} as const;

/** The numeric arc data a beef carries (fits ArcStateV3.data Record<string,number>). */
export interface BeefArcData {
  /** Current beef heat — escalates/cools across beats (D-15 stateful arc). */
  intensity: number;
  /** Index into world.namedStars of the bound rival (the id is re-derivable). */
  rivalIndex: number;
}

export interface StartBeefResult {
  /** The bound rival's id (a member of the passed roster — D-31 reuse). */
  rivalId: string;
  /** The arc data to stamp on life.arcs.beef.data. */
  arcData: BeefArcData;
}

export interface EscalateResult {
  arcData: BeefArcData;
  /** Reputation delta the recurring media event applies (LIFE-IMG-05). */
  reputationDelta: number;
}

/**
 * Start a beef: pick a rival deterministically from the live `world.namedStars`
 * roster and return the arc data. Reuses the roster (binds by id) — never
 * generates a new NPC (D-31).
 */
export function startBeef(namedStars: NamedStarV2T[], rng: Prando): StartBeefResult {
  if (namedStars.length === 0) {
    // Defensive: no roster -> a beef cannot bind a real rival.
    return { rivalId: '', arcData: { intensity: 0, rivalIndex: -1 } };
  }
  const rivalIndex = Math.floor(rng.next(0, namedStars.length));
  const rival = namedStars[rivalIndex] ?? namedStars[0];
  return {
    rivalId: rival.id,
    arcData: { intensity: BEEF_CONSTANTS.startIntensity, rivalIndex },
  };
}

/**
 * Escalate the beef: raise intensity and surface a reputation delta (the
 * recurring media event — LIFE-IMG-05). A hotter beef costs more reputation as
 * the spat amplifies, but the per-step media delta is bounded (D-00 realism).
 */
export function escalateBeef(arcData: BeefArcData): EscalateResult {
  return {
    arcData: { ...arcData, intensity: arcData.intensity + BEEF_CONSTANTS.escalateStep },
    reputationDelta: BEEF_CONSTANTS.escalateReputationDelta,
  };
}

/** Cool the beef: lower intensity toward (and never below) zero. */
export function coolBeef(arcData: BeefArcData): BeefArcData {
  return {
    ...arcData,
    intensity: Math.max(0, arcData.intensity - BEEF_CONSTANTS.coolStep),
  };
}
