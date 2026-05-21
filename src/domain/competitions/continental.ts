import type Prando from 'prando';
import type { WorldState } from '../entities';
import { deriveClubOveralls } from '../world/clubStrength';
import { FORMATS, resolveTournament, type TournamentTeam } from './tournament';
import type { TournamentV2T } from '../../persistence/schema';

/**
 * 02-03 (D-15 / WORLD-03) — the Champions-style continental club competition.
 *
 * Runs as a REAL aggregate tournament: qualification by league finish, then a
 * 32-team group + knockout (reusing the ONE shared bracket implementation in
 * tournament.ts). The continental champion is therefore always a plausible-tier
 * club — a tier-5 minnow can never win, which is the precondition for the
 * 02-05 INFRA-05 "no implausible-minnow continental win" invariant (SC4).
 *
 * Qualification (RESEARCH Open Q3 RESOLVED): slots are allocated by each league's
 * overall-derived STRENGTH (stronger leagues get more of the 32 slots); within a
 * league the top-N finishers (by final table) qualify. ROW clubs are EXCLUDED —
 * the rest-of-world pool is transfer-depth only (D-14).
 *
 * Consumes only `rng` (rng.cont — the dedicated continental sub-stream).
 */

const SLOT_TOTAL = FORMATS.continental.teamCount; // 32

/** Mean overall of a league's clubs (its strength signal for slot allocation). */
function leagueStrength(clubIds: string[], overalls: Record<string, number>): number {
  if (clubIds.length === 0) return 0;
  let sum = 0;
  let n = 0;
  for (const id of clubIds) {
    const o = overalls[id];
    if (o !== undefined) {
      sum += o;
      n++;
    }
  }
  return n === 0 ? 0 : sum / n;
}

/**
 * Allocate `SLOT_TOTAL` continental slots across the leagues proportionally to
 * each league's strength (largest-remainder method so the slots sum EXACTLY to
 * SLOT_TOTAL). Stronger leagues get more slots. Deterministic — no RNG. Each
 * league is capped at its own club count (can't field more entrants than clubs).
 */
export function allocateSlots(
  leagueIds: string[],
  strengths: Record<string, number>,
  clubCounts: Record<string, number>,
): Record<string, number> {
  const totalStrength = leagueIds.reduce((acc, id) => acc + (strengths[id] ?? 0), 0);
  if (totalStrength === 0) {
    // Degenerate fallback: even split.
    const each = Math.floor(SLOT_TOTAL / leagueIds.length);
    const out: Record<string, number> = {};
    for (const id of leagueIds) out[id] = Math.min(each, clubCounts[id] ?? each);
    return out;
  }

  const raw: Record<string, number> = {};
  const floors: Record<string, number> = {};
  let assigned = 0;
  for (const id of leagueIds) {
    raw[id] = (SLOT_TOTAL * (strengths[id] ?? 0)) / totalStrength;
    floors[id] = Math.min(Math.floor(raw[id]), clubCounts[id] ?? 0);
    assigned += floors[id];
  }

  // Distribute the remaining slots by largest fractional remainder (then id).
  let remaining = SLOT_TOTAL - assigned;
  const order = [...leagueIds].sort((a, b) => {
    const fa = raw[a] - Math.floor(raw[a]);
    const fb = raw[b] - Math.floor(raw[b]);
    if (fb !== fa) return fb - fa;
    return a < b ? -1 : 1;
  });
  let i = 0;
  while (remaining > 0) {
    const id = order[i % order.length];
    if (floors[id] < (clubCounts[id] ?? 0)) {
      floors[id]++;
      remaining--;
    }
    i++;
    // Guard against an impossible distribution (every league capped out).
    if (i > order.length * SLOT_TOTAL) break;
  }
  return floors;
}

/**
 * Resolve the continental club competition for a season. Builds the 32-team
 * entrant pool from the leagues' final tables (top finishers per allocated slot),
 * runs the standard group + KO via the shared tournament resolver, and returns
 * the full bracket tree + champion.
 */
export function resolveContinental(world: WorldState, season: number, rng: Prando): TournamentV2T {
  const overalls = deriveClubOveralls(world);
  const leagueIds = Object.keys(world.leagues);

  const strengths: Record<string, number> = {};
  const clubCounts: Record<string, number> = {};
  for (const id of leagueIds) {
    const league = world.leagues[id];
    strengths[id] = leagueStrength(league.clubs, overalls);
    clubCounts[id] = league.clubs.length;
  }

  const slots = allocateSlots(leagueIds, strengths, clubCounts);

  const entrants: TournamentTeam[] = [];
  for (const id of leagueIds) {
    const league = world.leagues[id];
    const n = slots[id] ?? 0;
    // Qualify by league finish: the top-N rows of the final table. Fall back to
    // overall-ranked clubs if the table is empty (a freshly-created world).
    const ranked =
      league.table.rows.length > 0
        ? league.table.rows.map((r) => r.clubId)
        : [...league.clubs].sort((a, b) => (overalls[b] ?? 0) - (overalls[a] ?? 0));
    for (let pos = 0; pos < n && pos < ranked.length; pos++) {
      const clubId = ranked[pos];
      entrants.push({ id: clubId, overall: overalls[clubId] ?? 50 });
    }
  }

  // The slot allocation sums to exactly SLOT_TOTAL across leagues that have at
  // least that many clubs; the shared resolver seeds + serpentines them.
  return resolveTournament(entrants, 'continental', FORMATS.continental, season, rng);
}
