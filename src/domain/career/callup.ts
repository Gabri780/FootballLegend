import type Prando from 'prando';
import type { Player } from '../entities';
import { MINUTES_BY_ROLE } from './squadRole';
import { buildGroups, resolveAggregateMatch, type TournamentTeam } from '../competitions/tournament';
import type { TournamentGroupV2T } from '../../persistence/schema';

/**
 * 02-03 (CAR-09 / D-20 / D-21 / D-24) — national-team call-up logic.
 *
 * The player can be called up to the SINGLE national team derived from their
 * origin country (D-21 — no multi-eligibility) as a decision event they accept or
 * decline (D-20). Call-up odds respond to:
 *   - player FORM (the season form derived from minutesPlayed — the D-19
 *     squad-role → minutes → form chain established in 02-01/02-02; the caller
 *     passes the already-derived form, we do NOT re-derive a hedge here), and
 *   - the manager's preference (a stable per-player weight), and
 *   - whether the international WINDOW is active.
 *
 * Mirrors the playerLine clamped-chance pattern: a base probability nudged by
 * form, rolled once against rng.callup. PURE given the rng stream — consumes
 * exactly one rng.callup draw for the selection.
 */

/** An international window: whether a call-up is even on the table this cycle. */
export interface IntlWindow {
  /** True when the international break/tournament window is active (D-24/D-26). */
  active: boolean;
  /** Optional label of the competition this window feeds (qualifier/tournament). */
  competition?: 'qualifier' | 'worldCup' | 'euros' | 'copa';
}

export interface CallupResult {
  called: boolean;
  /** i18n reason key the UI surfaces (form-driven / squad-rotation / window-shut). */
  reasonKey: string;
  /** The nation the player would represent (their origin country, D-21). */
  nationId: string;
}

/**
 * Map a player's accrued season minutes to a centered FORM signal in roughly
 * [-1, 1]: a full starter season → ~+1, a benchwarmer season → ~-1. This is the
 * D-19 minutes chain (NO hedge / fallback derivation — minutesPlayed is the
 * single signal). A pure helper the command layer uses to feed `evaluateCallup`.
 */
export function formFromMinutes(minutesPlayed: number): number {
  const starter = MINUTES_BY_ROLE.starter;
  const bench = MINUTES_BY_ROLE.benchwarmer;
  const mid = (starter + bench) / 2;
  const span = (starter - bench) / 2;
  if (span === 0) return 0;
  return Math.max(-1, Math.min(1, (minutesPlayed - mid) / span));
}

/**
 * A stable manager-preference weight in [0,1] derived deterministically from the
 * player's id + ovr (NO RNG, NO Date.now) — a higher-OVR player is intrinsically
 * more attractive to the national-team manager. This is a fixed per-player bias,
 * not a per-cycle roll, so a strong player is consistently more likely called.
 */
export function managerPreference(player: Player): number {
  // OVR contributes the bulk; a small id-derived jitter breaks ties stably.
  const ovrPart = Math.max(0, Math.min(1, (player.ovr - 55) / 40)); // 55→0, 95→1
  let h = 0;
  for (let i = 0; i < player.id.length; i++) h = (h * 31 + player.id.charCodeAt(i)) >>> 0;
  const jitter = (h % 1000) / 1000; // [0,1)
  return Math.max(0, Math.min(1, ovrPart * 0.8 + jitter * 0.2));
}

/**
 * Decide whether the player is called up this international window.
 *
 * @param player  the user-player (nation = player.countryId, D-21)
 * @param form    the season form derived from minutesPlayed (D-19 chain) — caller-supplied
 * @param window  the international window (must be active to be called)
 * @param rng     rng.callup — the dedicated selection sub-stream
 */
export function evaluateCallup(
  player: Player,
  form: number,
  window: IntlWindow,
  rng: Prando,
): CallupResult {
  const nationId = player.countryId;

  if (!window.active) {
    return { called: false, reasonKey: 'career.callup.reason.windowShut', nationId };
  }

  const pref = managerPreference(player);
  // Base chance from manager preference, lifted/lowered by form. A high-form,
  // high-preference player is near-certain; a low-form benchwarmer is unlikely.
  const chance = Math.max(0.02, Math.min(0.98, 0.15 + pref * 0.6 + form * 0.25));
  const roll = rng.next(); // single rng.callup draw
  const called = roll < chance;

  const reasonKey = called
    ? form >= 0
      ? 'career.callup.reason.formStrong'
      : 'career.callup.reason.managerFaith'
    : form < 0
      ? 'career.callup.reason.lowMinutes'
      : 'career.callup.reason.squadDepth';

  return { called, reasonKey, nationId };
}

/** A qualifier opponent: a national team id + its aggregate overall strength. */
export interface QualifierGroupResult {
  /** The full group-stage standings (the player's nation + its rivals). */
  group: TournamentGroupV2T;
  /** The player's nation's individual stat line across the qualifier matches. */
  playerLine: { appearances: number; goals: number; assists: number; avgRating: number };
}

/**
 * Run the qualifiers as a GROUP MINI-LEAGUE the player's nation competes in
 * (D-24 — not a pass/fail aggregate). Reuses the shared `buildGroups` helper
 * (the ONE group-stage implementation), consuming rng.intl. The player gets a
 * stat line across the matches their nation plays (aggregate fidelity, D-22):
 * goals/assists are sampled per nation goal weighted by the player's finishing /
 * vision, mirroring resolvePlayerLine but at the aggregate (nation) level.
 */
export function runQualifiers(
  nation: TournamentTeam,
  rivals: TournamentTeam[],
  player: Player,
  rng: Prando,
): QualifierGroupResult {
  // A single qualifying group: the nation + its rivals, one round-robin.
  const teams = [nation, ...rivals];
  const groups = buildGroups(teams, 1, rng);
  const group = groups[0];

  // The player's stat line across their nation's matches. Re-resolve each of the
  // nation's matches at aggregate fidelity to count nation goals, then attribute
  // a share to the player by finishing/vision (the resolvePlayerLine pattern).
  const finishing = player.attributes.subStats.finishing;
  const vision = player.attributes.subStats.vision;
  const goalShare = Math.max(0, Math.min(0.6, finishing / 200));
  const assistShare = Math.max(0, Math.min(0.5, vision / 220));

  let appearances = 0;
  let goals = 0;
  let assists = 0;
  let ratingSum = 0;
  for (const rival of rivals) {
    const { homeGoals } = resolveAggregateMatch(nation, rival, rng);
    appearances++;
    let myGoals = 0;
    for (let g = 0; g < homeGoals; g++) {
      if (rng.next() < goalShare) myGoals++;
    }
    let myAssists = 0;
    for (let g = 0; g < homeGoals - myGoals; g++) {
      if (rng.next() < assistShare) myAssists++;
    }
    goals += myGoals;
    assists += myAssists;
    ratingSum += Math.max(1, Math.min(10, 6 + myGoals * 1.2 + myAssists * 0.7));
  }

  return {
    group,
    playerLine: {
      appearances,
      goals,
      assists,
      avgRating: appearances > 0 ? Math.round((ratingSum / appearances) * 100) / 100 : 0,
    },
  };
}
