import type { BracketTieV2T, PlayerLineV1T } from '../../persistence/schema';

/**
 * 05-01 (D-18 / CD-06) — the live-match beat type system.
 *
 * A live timeline is an ordered list of `LiveBeat`s the screen replays. Each beat
 * is display-only EXCEPT the single `player-penalty` variant, which is the SOLE
 * in-match input of the entire game (D-16). The structural guard (CD-06) lives in
 * the type: ONLY `LivePenaltyBeat` carries `needsInput: true`; no other beat kind
 * has any input/onChoice/choice field, so the codebase cannot grow a chooser on a
 * non-penalty beat.
 */

/** The beat categories (D-18). One pool of locale-key copy variants per category. */
export type BeatKind =
  | 'player-goal'
  | 'teammate-goal'
  | 'goal-conceded'
  | 'chance-missed'
  | 'save'
  | 'foul-card'
  | 'red-card'
  | 'injury'
  | 'substitution'
  | 'tension'
  | 'final-whistle'
  | 'player-penalty';

/** The visual tier (intensity via layout/glyph/color/motion, not new type). */
export type BeatTier = 'standard' | 'big';

/** Which side the beat belongs to (for tinting + scoreline attribution). */
export type BeatSide = 'home' | 'away' | 'neutral';

/** The fields shared by EVERY beat (display-only surface). */
interface BeatBase {
  id: string;
  minute: number;
  copyKey: string;
  copyVars: Record<string, string | number>;
  side: BeatSide;
  ratingDelta?: number;
  tier: BeatTier;
}

/** Every NON-penalty beat. Display-only — structurally NO input field (CD-06). */
export interface DisplayBeat extends BeatBase {
  kind: Exclude<BeatKind, 'player-penalty'>;
}

/**
 * The player's OWN penalty — the SOLE in-match input (D-16). The `needsInput: true`
 * literal is the structural marker that gates the chooser; no other beat carries it.
 */
export interface LivePenaltyBeat extends BeatBase {
  kind: 'player-penalty';
  needsInput: true;
}

/** The discriminated beat union. */
export type LiveBeat = DisplayBeat | LivePenaltyBeat;

/**
 * A fully-built live timeline: the resolved tie (read-only, never recomputed), the
 * competition + round context, the ordered beats, the synthesized player line the
 * beats embed, and `drawnKO` (true for a level KO tie → the shootout append point,
 * wired in 05-03, NOT here).
 */
export interface LiveTimeline {
  tie: BracketTieV2T;
  competitionKey: string;
  round: string;
  beats: LiveBeat[];
  line: PlayerLineV1T;
  drawnKO: boolean;
}
