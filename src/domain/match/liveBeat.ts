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
  // 05-03 (D-14) — an auto-resolved shootout kick (NPC, either side). Display-only;
  // the player's OWN shootout kick is the separate `player-penalty` input beat.
  | 'shootout-kick'
  | 'player-penalty';

/** The visual tier (intensity via layout/glyph/color/motion, not new type). */
export type BeatTier = 'standard' | 'big';

/** Which side the beat belongs to (for tinting + scoreline attribution). */
export type BeatSide = 'home' | 'away' | 'neutral';

/**
 * 05-03 — the running shootout state attached to a shootout-kick / player-penalty
 * beat so the tally + per-kick chips can render without recomputation. `outcome`
 * is undefined on the player's pending kick until the chooser resolves it.
 */
export interface ShootoutKickState {
  /** 1-based kick index across both teams (alternating order). */
  index: number;
  /** Which team took this kick. */
  takerSide: 'home' | 'away';
  /** Resolved outcome (undefined only for the player's not-yet-taken kick). */
  outcome?: 'scored' | 'saved' | 'missed';
  /** Running tally AFTER this kick (for the player-penalty beat: BEFORE). */
  homeScore: number;
  awayScore: number;
}

/** The taker context the player-penalty beat carries so the chooser can resolve. */
export interface PlayerPenaltyContext {
  penalties: number;
  composure: number;
  keeperRating: number;
}

/** The fields shared by EVERY beat (display-only surface). */
interface BeatBase {
  id: string;
  minute: number;
  copyKey: string;
  copyVars: Record<string, string | number>;
  side: BeatSide;
  ratingDelta?: number;
  tier: BeatTier;
  /** Present on shootout-kick + player-penalty beats (05-03). */
  shootout?: ShootoutKickState;
}

/** Every NON-penalty beat. Display-only — structurally NO input field (CD-06). */
export interface DisplayBeat extends BeatBase {
  kind: Exclude<BeatKind, 'player-penalty'>;
}

/**
 * The player's OWN penalty — the SOLE in-match input (D-16). The `needsInput: true`
 * literal is the structural marker that gates the chooser; no other beat carries it.
 * It carries the taker context the chooser feeds into `resolvePenalty`.
 */
export interface LivePenaltyBeat extends BeatBase {
  kind: 'player-penalty';
  needsInput: true;
  penalty: PlayerPenaltyContext;
}

/** The discriminated beat union. */
export type LiveBeat = DisplayBeat | LivePenaltyBeat;

/**
 * 05-03 — the shootout summary appended to a drawn-KO timeline. `winner` is the
 * side that won the shootout; `playerKicked` is true only if the player's slot came
 * up before the shootout was decided (D-15 — it can end before their turn).
 *
 * CR-01: `seed` + `context` let the UI RE-RESOLVE the shootout deterministically once
 * the player has recorded their `{corner, power}` (the timeline pre-resolves with a
 * representative default for the pre-input NPC reveal; the real choice decides the
 * player's kick and everything downstream of it). The NPC kicks are byte-identical
 * across the re-resolve because they draw from an isolated sub-stream.
 */
export interface ShootoutSummary {
  winner: 'home' | 'away';
  playerKicked: boolean;
  /** The numeric seed the shootout was resolved from (CR-01 — UI re-resolution). */
  seed: number;
  /** The taker/slot context the UI feeds back into resolveShootout with the choice. */
  context: {
    playerSlot: number;
    playerSide: 'home' | 'away';
    takerStats: { penalties: number; composure: number };
    keeperRating: number;
  };
}

/**
 * A fully-built live timeline: the resolved tie (read-only, never recomputed), the
 * competition + round context, the ordered beats, the synthesized player line the
 * beats embed, and `drawnKO` (true for a level KO tie → the shootout append point).
 * `shootout` is present only when `drawnKO` (05-03 appends the kick beats + summary).
 */
export interface LiveTimeline {
  tie: BracketTieV2T;
  competitionKey: string;
  round: string;
  beats: LiveBeat[];
  line: PlayerLineV1T;
  drawnKO: boolean;
  shootout?: ShootoutSummary;
}
