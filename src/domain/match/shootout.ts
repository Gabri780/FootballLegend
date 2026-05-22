import Prando from 'prando';
import { hashSeed } from '../rng';
import {
  resolvePenalty,
  resolveNpcPenalty,
  type PenaltyCorner,
  type PenaltyPower,
  type PenaltyOutcome,
} from './penalty';

/**
 * 05-03 (CAR-05 / D-14 / D-15 / D-16 — the pure kick-by-kick shootout).
 *
 * Mirrors `resolveKnockout`'s alternating-loop + early-exit shape: 5 kicks per side
 * alternating home/away, stop early when mathematically decided, then sudden-death
 * pairs until one side leads after equal kicks. The player takes a kick ONLY if
 * their slot comes up before the shootout is decided (D-15 — it can end first).
 *
 * Determinism (CR-01 fix): the shootout is resolved from a NUMERIC `seed` so the UI
 * can REPRODUCE it after the player records their `{corner, power}`. The NPC kicks
 * draw from one name-derived sub-stream (`${seed}:so-npc`) and the player's OWN kick
 * draws from a SEPARATE name-derived sub-stream (`${seed}:so-player`). Isolating the
 * player's kick stream means the player's choice (and the variable draw count
 * `resolvePenalty` consumes) NEVER shifts the NPC kick rolls — so the NPC sequence is
 * byte-identical whether the player picks the corner the keeper guessed or not, while
 * the player's make/miss genuinely depends on their recorded choice (D-16). Given the
 * same seed + the same recorded choice the whole resolution is reproducible (replay).
 *
 * In the pure domain a representative default choice is used when none is supplied so
 * the engine stays testable headlessly; the UI supplies the real choice at runtime.
 */

const STANDARD_KICKS_PER_SIDE = 5;
/** A representative default choice for headless/domain resolution (UI overrides). */
const DEFAULT_CHOICE: { corner: PenaltyCorner; power: PenaltyPower } = { corner: 'BL', power: 'firm' };
/** Generic NPC taker/keeper strengths (the shootout outcome is texture, not SC5). */
const NPC_TAKER_STRENGTH = 70;
const NPC_KEEPER_RATING = 68;

export interface ShootoutKickResult {
  index: number;
  takerSide: 'home' | 'away';
  /** True only for the player's own kick (the single input). */
  isPlayer: boolean;
  outcome: PenaltyOutcome;
  scored: boolean;
  /** Running tally AFTER this kick. */
  homeScore: number;
  awayScore: number;
}

export interface ShootoutContext {
  /** 1-based kick slot the player occupies on their side's order (1..5+). */
  playerSlot: number;
  playerSide: 'home' | 'away';
  takerStats: { penalties: number; composure: number };
  keeperRating: number;
  /** The player's recorded choice (UI supplies it; absent in headless domain). */
  playerChoice?: { corner: PenaltyCorner; power: PenaltyPower };
}

export interface ShootoutResolution {
  kicks: ShootoutKickResult[];
  winner: 'home' | 'away';
  playerKicked: boolean;
}

/**
 * Once both sides have taken `taken[side]` kicks (of `STANDARD_KICKS_PER_SIDE`),
 * is the shootout already mathematically decided? A side is uncatchable when its
 * lead exceeds the other side's remaining standard kicks.
 */
function decidedInStandard(
  homeScore: number,
  awayScore: number,
  homeTaken: number,
  awayTaken: number,
): boolean {
  const homeRemaining = STANDARD_KICKS_PER_SIDE - homeTaken;
  const awayRemaining = STANDARD_KICKS_PER_SIDE - awayTaken;
  if (homeScore > awayScore + awayRemaining) return true;
  if (awayScore > homeScore + homeRemaining) return true;
  return false;
}

/**
 * Resolve the shootout deterministically from a NUMERIC `seed` (CR-01). The NPC kicks
 * and the player's own kick draw from SEPARATE name-derived sub-streams so the
 * player's recorded choice can never perturb the NPC rolls (see the file header).
 * Given the same `(seed, ctx.playerChoice)` the resolution is byte-identical — which
 * is what lets the UI re-resolve once the player has actually chosen their corner.
 */
export function resolveShootout(ctx: ShootoutContext, seed: number): ShootoutResolution {
  const npcRng = new Prando(hashSeed(`${seed}:so-npc`));
  const playerRng = new Prando(hashSeed(`${seed}:so-player`));
  const kicks: ShootoutKickResult[] = [];
  let homeScore = 0;
  let awayScore = 0;
  let homeTaken = 0;
  let awayTaken = 0;
  let playerKicked = false;
  let index = 0;

  const choice = ctx.playerChoice ?? DEFAULT_CHOICE;

  /** Take one kick for `side`; record it and update the tally + slot bookkeeping. */
  function takeKick(side: 'home' | 'away'): void {
    index++;
    const sideTaken = side === 'home' ? homeTaken : awayTaken;
    const slot = sideTaken + 1; // 1-based slot for this side
    const isPlayer = side === ctx.playerSide && slot === ctx.playerSlot;

    let outcome: PenaltyOutcome;
    let scored: boolean;
    if (isPlayer) {
      playerKicked = true;
      // The player's OWN kick draws from its OWN stream so the recorded choice (and
      // the variable draw count resolvePenalty consumes) never shifts the NPC rolls.
      const r = resolvePenalty(
        {
          corner: choice.corner,
          power: choice.power,
          penalties: ctx.takerStats.penalties,
          composure: ctx.takerStats.composure,
          keeperRating: ctx.keeperRating,
        },
        playerRng,
      );
      outcome = r.outcome;
      scored = r.scored;
    } else {
      const r = resolveNpcPenalty(NPC_TAKER_STRENGTH, NPC_KEEPER_RATING, npcRng);
      outcome = r.outcome;
      scored = r.scored;
    }

    if (scored) {
      if (side === 'home') homeScore++;
      else awayScore++;
    }
    if (side === 'home') homeTaken++;
    else awayTaken++;

    kicks.push({ index, takerSide: side, isPlayer, outcome, scored, homeScore, awayScore });
  }

  // Standard 5-kick alternating order (home first), with early-exit when decided.
  for (let round = 0; round < STANDARD_KICKS_PER_SIDE; round++) {
    takeKick('home');
    if (decidedInStandard(homeScore, awayScore, homeTaken, awayTaken)) break;
    takeKick('away');
    if (decidedInStandard(homeScore, awayScore, homeTaken, awayTaken)) break;
  }

  // Sudden death: equal-count pairs until one side leads after both have kicked.
  // (Reached only when the standard 5 ended level with both sides at 5 kicks.)
  while (homeScore === awayScore && homeTaken === awayTaken) {
    takeKick('home');
    takeKick('away');
  }

  // After standard early-exit OR sudden death the scores are never equal.
  const winner: 'home' | 'away' = homeScore > awayScore ? 'home' : 'away';

  return { kicks, winner, playerKicked };
}
