import type { WorldState, Player, NpcPlayer } from '../../src/domain/entities';

/**
 * Phase-1 smoke invariants (CD-05). The headless balance harness asserts these
 * after EVERY simulated season. Phase 2 (INFRA-05) tightens to the full set
 * (top-league avg age in [24,30], Ballon d'Or rotation plausibility, league
 * strength ordering preserved, no implausible-minnow continental wins).
 *
 * Verbatim intent from 01-PATTERNS.md L777-799 + 01-RESEARCH.md L791-807:
 *   1. No NaN / out-of-bound attributes on any active player (user + every NPC).
 *   2. Season counter increases monotonically by exactly 1 per loop iteration.
 *   3. The user-player always has a contract (contract.clubId !== null).
 *
 * Each invariant throws an Error whose message names the failing condition + the
 * year, so a CI failure points straight at the offending season + player.
 */

/** The 6 face values + every sub-stat must be a finite number in [1,99]. */
const FACE_KEYS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const;

function checkPlayerAttributes(p: Player | NpcPlayer, year: number): void {
  const attrs = p.attributes;
  // Face aggregates.
  for (const k of FACE_KEYS) {
    const v = attrs[k];
    if (typeof v !== 'number' || Number.isNaN(v)) {
      throw new Error(`NaN attr ${k} on ${p.id} year ${year}`);
    }
    if (v < 1 || v > 99) {
      throw new Error(`Attr out of bounds: ${p.id}.${k} = ${v}`);
    }
  }
  // Sub-stats.
  for (const [k, v] of Object.entries(attrs.subStats)) {
    if (typeof v !== 'number' || Number.isNaN(v)) {
      throw new Error(`NaN attr ${k} on ${p.id} year ${year}`);
    }
    if (v < 1 || v > 99) {
      throw new Error(`Attr out of bounds: ${p.id}.${k} = ${v}`);
    }
  }
}

/**
 * Assert the three Phase-1 smoke invariants. Called by the harness AFTER each
 * `tickSeason` call, where `year` is the 0-based harness loop index and `player`
 * is the (post-EOS-delta) user-player returned by that tick.
 *
 * Season semantics: `createWorld` initializes the calendar at season 1; each
 * `tickSeason` advances the calendar past week 34, rolling it to the next season.
 * So AFTER the year-`y` iteration the live world's calendar season is `y + 2`
 * (year 0 -> season 2, year 1 -> season 3, ...). The harness README documents
 * this off-by-two relationship explicitly.
 */
export function assertInvariants(state: WorldState, player: Player, year: number): void {
  // (1) No NaN / out-of-bound attributes on any active player across ALL leagues
  //     (02-01 multi-league generalization).
  checkPlayerAttributes(player, year);
  for (const league of Object.values(state.leagues)) {
    for (const squad of Object.values(league.squads)) {
      for (const npc of squad) {
        checkPlayerAttributes(npc, year);
      }
    }
  }

  // (2) Season counter monotonic: exactly one season advanced per iteration. Use
  //     the player's own league calendar (each league's calendar rolls in lockstep).
  const playerLeague = Object.values(state.leagues).find((l) =>
    l.clubs.includes(player.contract.clubId),
  );
  const season = playerLeague?.calendar.season ?? Object.values(state.leagues)[0]?.calendar.season;
  if (season !== year + 2) {
    throw new Error(`Season drift: expected ${year + 2}, got ${season}`);
  }

  // (3) Player always has a contract. Phase 1 has no transfer market (Phase 2
  // CAR-06), so the user stays at their initial club for every simulated year.
  if (!player.contract?.clubId) {
    throw new Error(`Player has no contract year ${year}`);
  }
}
