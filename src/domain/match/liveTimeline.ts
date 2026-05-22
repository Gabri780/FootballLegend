import type Prando from 'prando';
import type { BracketTieV2T, PlayerLineV1T } from '../../persistence/schema';
import type { BeatKind, BeatSide, BeatTier, LiveBeat, LiveTimeline } from './liveBeat';

/**
 * 05-01 (CD-01 — the pure CAR-04 texture core).
 *
 * `buildLiveTimeline` READS the aggregate tie's resolved scoreline and adds
 * texture — it NEVER recomputes a scoreline (D-05, SC5 by construction). It does
 * not import the SC5 attribute-weight constants from oneShotResolver — the texture
 * layer must never touch the outcome math. All randomness comes from the passed
 * `rng` (the command supplies `rng.liveMatch`), so the timeline is deterministic
 * for a given (tie, line, seed).
 *
 * Algorithm (CD-01, locked constants):
 *  1. goalBeats = homeGoals + awayGoals; assign each a distinct ascending minute
 *     in [1,90] (draw → scale → de-dup), tag the scoring side.
 *  2. Pick N in [max(8, goalBeats+2), 15] deterministically.
 *  3. Fill the N - goalBeats - 1 non-goal beats by line-weighted category sampling.
 *  4. Classify goal beats: up to line.goals on the player's side become
 *     'player-goal'; remaining player-side goals 'teammate-goal'; opponent-side
 *     goals 'goal-conceded' — NEVER more player-goal beats than line.goals.
 *  5. Always append a 'final-whistle' beat at minute 90.
 *  6. drawnKO = (homeGoals === awayGoals) (the shootout append point, 05-03).
 *
 * Pure: imports ONLY prando + the liveBeat / PlayerLineV1 types.
 */

const MIN_BEATS = 8;
const MAX_BEATS = 15;
const FINAL_MINUTE = 90;

/** The non-goal categories the texture sampler draws from (D-18, sans goals). */
const NON_GOAL_CATEGORIES = [
  'chance-missed',
  'save',
  'foul-card',
  'injury',
  'substitution',
  'tension',
] as const;
type NonGoalCategory = (typeof NON_GOAL_CATEGORIES)[number];

/** The big-tier beat kinds (heightened intensity). */
const BIG_KINDS = new Set<BeatKind>([
  'player-goal',
  'teammate-goal',
  'goal-conceded',
  'red-card',
  'injury',
  'final-whistle',
  'player-penalty',
]);

/** copyKey pool prefix per category (the live.json namespaced key). */
const COPY_POOL: Record<BeatKind, string> = {
  'player-goal': 'live:beats.playerGoal',
  'teammate-goal': 'live:beats.teammateGoal',
  'goal-conceded': 'live:beats.goalConceded',
  'chance-missed': 'live:beats.chanceMissed',
  save: 'live:beats.save',
  'foul-card': 'live:beats.foulCard',
  'red-card': 'live:beats.redCard',
  injury: 'live:beats.injury',
  substitution: 'live:beats.substitution',
  tension: 'live:beats.tension',
  'final-whistle': 'live:beats.finalWhistle',
  'player-penalty': 'live:beats.playerPenalty',
};

/** The number of authored variants per category in live.json (CD-01 index range). */
const VARIANT_COUNTS: Record<BeatKind, number> = {
  'player-goal': 3,
  'teammate-goal': 3,
  'goal-conceded': 3,
  'chance-missed': 3,
  save: 3,
  'foul-card': 3,
  'red-card': 3,
  injury: 3,
  substitution: 3,
  tension: 3,
  'final-whistle': 3,
  'player-penalty': 3,
};

function tierOf(kind: BeatKind): BeatTier {
  return BIG_KINDS.has(kind) ? 'big' : 'standard';
}

/** Pick a 1-based variant index deterministically (mirrors advanceMatchday flavor). */
function pickVariant(kind: BeatKind, rng: Prando): number {
  const count = VARIANT_COUNTS[kind];
  return rng.nextInt(1, count);
}

interface BuildCtx {
  teamId: string;
  competitionKey: string;
  round: string;
  line: PlayerLineV1T;
}

/** A goal slot before classification — minute + which physical side scored. */
interface GoalSlot {
  minute: number;
  /** True when the player's team scored this goal. */
  playerSide: boolean;
}

export function buildLiveTimeline(tie: BracketTieV2T, ctx: BuildCtx, rng: Prando): LiveTimeline {
  const playerIsHome = tie.homeId === ctx.teamId;
  const homeGoals = tie.homeGoals;
  const awayGoals = tie.awayGoals;
  const goalBeats = homeGoals + awayGoals;
  const playerSideGoals = playerIsHome ? homeGoals : awayGoals;

  // (1) Assign each goal a distinct ascending minute in [1, FINAL_MINUTE-1].
  const minutes = pickDistinctMinutes(goalBeats, rng);
  const goalSlots: GoalSlot[] = [];
  // Tag the first `playerSideGoals` minutes to the player's side, the rest to the
  // opponent — minute assignment itself is order-agnostic (all sorted), so this is
  // a stable, deterministic split of which goals belong to which team.
  for (let i = 0; i < minutes.length; i++) {
    goalSlots.push({ minute: minutes[i], playerSide: i < playerSideGoals });
  }

  // (2) Choose N deterministically in [max(8, goalBeats+2), 15] (guaranteed texture).
  const floor = Math.max(MIN_BEATS, goalBeats + 2);
  const eventfulness = floor + Math.floor(rng.next() * 5);
  const nTotal = Math.min(MAX_BEATS, Math.max(floor, eventfulness));
  // nTotal includes the final-whistle beat; non-goal + goal beats fill the rest.
  const nonGoalCount = Math.max(0, nTotal - goalBeats - 1);

  // (3) Build the goal beats (classified — cap player-goal at line.goals).
  let playerGoalsUsed = 0;
  const goalBeatModels: { minute: number; kind: BeatKind; side: BeatSide }[] = [];
  for (const slot of goalSlots) {
    let kind: BeatKind;
    let side: BeatSide;
    if (slot.playerSide) {
      if (playerGoalsUsed < ctx.line.goals) {
        kind = 'player-goal';
        playerGoalsUsed++;
      } else {
        kind = 'teammate-goal';
      }
      side = playerIsHome ? 'home' : 'away';
    } else {
      kind = 'goal-conceded';
      side = playerIsHome ? 'away' : 'home';
    }
    goalBeatModels.push({ minute: slot.minute, kind, side });
  }

  // (4) Build the non-goal beats — line-weighted category sampling + distinct minutes.
  const nonGoalMinutes = pickDistinctMinutes(nonGoalCount, rng, new Set(minutes));
  const nonGoalModels: { minute: number; kind: BeatKind; side: BeatSide }[] = [];
  for (let i = 0; i < nonGoalCount; i++) {
    const kind = sampleNonGoalCategory(ctx.line, rng);
    nonGoalModels.push({ minute: nonGoalMinutes[i], kind, side: 'neutral' });
  }

  // (5) Interleave goal + non-goal beats by minute (ascending), then append whistle.
  const merged = [...goalBeatModels, ...nonGoalModels].sort((a, b) => a.minute - b.minute);
  const beats: LiveBeat[] = merged.map((m, i) => makeBeat(`beat-${i}`, m.minute, m.kind, m.side, ctx, rng));
  beats.push(makeBeat(`beat-final`, FINAL_MINUTE, 'final-whistle', resultSide(tie, ctx.teamId), ctx, rng));

  return {
    tie,
    competitionKey: ctx.competitionKey,
    round: ctx.round,
    beats,
    line: ctx.line,
    drawnKO: homeGoals === awayGoals,
  };
}

/** Build one display beat (no input field — the union excludes it for non-penalty). */
function makeBeat(
  id: string,
  minute: number,
  kind: BeatKind,
  side: BeatSide,
  ctx: BuildCtx,
  rng: Prando,
): LiveBeat {
  const variant = pickVariant(kind, rng);
  const copyKey = `${COPY_POOL[kind]}.${variant}`;
  // The engine emits ID-only interpolation vars (INFRA-04). The UI resolves the
  // actual scoreline + names from the timeline's tie via displayName(id), so the
  // engine carries only the stable club id here — never a raw name, never a leaked
  // scoreline that could drift from the resolved tie.
  const copyVars: Record<string, string | number> = {
    club: ctx.teamId,
  };
  // Non-penalty beats are display-only (DisplayBeat — no needsInput field).
  return {
    id,
    minute,
    kind: kind as Exclude<BeatKind, 'player-penalty'>,
    copyKey,
    copyVars,
    side,
    tier: tierOf(kind),
  };
}

/** Which side to tint the final whistle by, from the player's perspective. */
function resultSide(tie: BracketTieV2T, teamId: string): BeatSide {
  const playerIsHome = tie.homeId === teamId;
  return playerIsHome ? 'home' : 'away';
}

/**
 * Pick `count` distinct ascending integer minutes in [1, FINAL_MINUTE-1], avoiding
 * any minutes in `taken`. Re-draws on collision with a bounded attempt cap; falls
 * back to a deterministic linear fill if the space is exhausted.
 */
function pickDistinctMinutes(count: number, rng: Prando, taken: Set<number> = new Set()): number[] {
  const out: number[] = [];
  const used = new Set<number>(taken);
  let attempts = 0;
  const maxAttempts = count * 20 + 50;
  while (out.length < count && attempts < maxAttempts) {
    attempts++;
    const m = 1 + Math.floor(rng.next() * (FINAL_MINUTE - 1));
    if (!used.has(m)) {
      used.add(m);
      out.push(m);
    }
  }
  // Deterministic linear fill for any remaining slots (collision cap hit).
  for (let m = 1; out.length < count && m < FINAL_MINUTE; m++) {
    if (!used.has(m)) {
      used.add(m);
      out.push(m);
    }
  }
  return out.sort((a, b) => a - b);
}

/**
 * Sample a non-goal beat category, biased by the embedded line (D-08 earned
 * prominence — a high-rating / involved line skews toward player-action beats like
 * chances + saves). Deterministic from the passed rng.
 */
function sampleNonGoalCategory(line: PlayerLineV1T, rng: Prando): BeatKind {
  // Weight player-action categories up when the player was involved (rating > 6.5
  // or any goal/assist); keep the rest at a baseline so a quiet game still has
  // fouls / tension (D-08 realism: prominence is earned, not forced).
  const involved = line.rating >= 6.5 || line.goals > 0 || line.assists > 0;
  const weights: Record<NonGoalCategory, number> = {
    'chance-missed': involved ? 4 : 2,
    save: involved ? 3 : 2,
    'foul-card': 2,
    injury: 1,
    substitution: 2,
    tension: 3,
  };
  const total = NON_GOAL_CATEGORIES.reduce((acc, c) => acc + weights[c], 0);
  let roll = rng.next() * total;
  for (const c of NON_GOAL_CATEGORIES) {
    roll -= weights[c];
    if (roll < 0) return c;
  }
  return 'tension';
}
