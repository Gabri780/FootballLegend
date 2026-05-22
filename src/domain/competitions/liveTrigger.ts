import type { BracketTieV2T, TournamentV2T } from '../../persistence/schema';

/**
 * 05-01 (CAR-03 — the LOCKED live-trigger ruleset) — the pure predicate that
 * locates the player's qualifying knockout tie within a resolved tournament.
 *
 * Trigger ruleset (D-01 / D-03, locked + test-verified):
 *  - continental club KO: ONLY from R16 onward (R16 / QF / SF / F). A pre-R16
 *    round (group stage already lives in `t.groups`, not `t.knockout`, but any
 *    non-qualifying KO label is filtered out) does NOT trigger live.
 *  - World Cup / Euros / Copa América: ANY knockout round the player's team
 *    appears in (these are already late-stage national knockouts).
 *
 * The D-04 player-must-play gate (injury / availability) is a SEPARATE
 * command-layer predicate (see watchLive.ts) — this function only locates the
 * tie; it knows nothing about fitness.
 *
 * Pure: no RNG, no side effects. Reads the already-resolved bracket tree the
 * aggregate resolver produced; NEVER recomputes a scoreline (D-05, SC5).
 */

/** The continental KO rounds that qualify for live presentation (R16 onward). */
const QUALIFYING_CONTINENTAL = new Set(['R16', 'QF', 'SF', 'F']);

/**
 * Return the FIRST knockout round (in bracket order) in which `teamId` appears as
 * home or away, with the matching tie — or null if the team is not in a qualifying
 * KO tie (→ the match resolves in aggregate, per D-04 fallthrough).
 *
 * For `kind === 'continental'` only QUALIFYING_CONTINENTAL rounds are considered;
 * for worldCup/euros/copa every `t.knockout` round counts (D-01/D-03). A
 * domesticCup never triggers live (no qualifying rounds → null).
 */
export function playerLiveTie(
  t: TournamentV2T,
  teamId: string,
  kind: TournamentV2T['kind'],
): { round: string; tie: BracketTieV2T } | null {
  const rounds =
    kind === 'continental'
      ? t.knockout.filter((r) => QUALIFYING_CONTINENTAL.has(r.round))
      : kind === 'worldCup' || kind === 'euros' || kind === 'copa'
        ? t.knockout
        : []; // domesticCup (or any other kind) never triggers live.

  for (const round of rounds) {
    const tie = round.ties.find((x) => x.homeId === teamId || x.awayId === teamId);
    if (tie) return { round: round.round, tie };
  }
  return null;
}
