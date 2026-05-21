import type { Rng } from '../rng';
import type { LeagueState, NpcPlayer, Player, RowClub, WorldState } from '../entities';
import { loadLeague, loadRowClubs } from '../../content/leagueProvider';
import { generateClubSquad } from '../npcs/generateClubSquad';
import { Calendar } from '../time/calendar';
import { emptyTable } from '../time/leagueTable';
import { SIX_LEAGUE_IDS } from './leagues';
import { generateNamedStars } from './namedStars';

export interface CreateWorldInput {
  rng: Rng;
}

/**
 * WORLD-01 (02-01) — build the initial live MULTI-LEAGUE WorldState for a new
 * career. Generalized from the Phase-1 single-league createWorld: loops the 6
 * modeled leagues (D-10), building a LeagueState per league (clubs + per-club
 * 25-NPC squad from `rng.world` + a double round-robin Calendar derived from the
 * club count + an empty table), then builds the rest-of-world pool (tier/overall
 * only — NO table/calendar/squads, D-14).
 *
 * Pure + deterministic: two `createWorld` calls with identically-seeded Rngs
 * produce byte-identical worlds (SC5). The per-league `clubs` list is the pool
 * the 02-03 domestic cup draws its knockout entrants from (D-13 precondition).
 */
export function createWorld({ rng }: CreateWorldInput): WorldState {
  const leagues: Record<string, LeagueState> = {};

  for (const leagueId of SIX_LEAGUE_IDS) {
    const league = loadLeague(`league.${leagueId}`);
    const clubIds = league.clubs.map((c) => c.id);

    const squads: Record<string, NpcPlayer[]> = {};
    for (const club of league.clubs) {
      squads[club.id] = generateClubSquad({ clubId: club.id, tier: club.tier, rng: rng.world });
    }

    leagues[leagueId] = {
      leagueId,
      clubs: clubIds,
      squads,
      calendar: new Calendar(clubIds),
      table: emptyTable(clubIds),
    };
  }

  const row: RowClub[] = loadRowClubs().clubs.map((c) => ({
    id: c.id,
    tier: c.tier,
    overall: c.overall,
  }));

  const baseWorld: WorldState = {
    leagues,
    row: { clubs: row },
    competitions: {},
    namedStars: [],
    clubOveralls: {},
    seasonAwards: [],
    matchHistory: [],
  };

  // 02-04 (WORLD-04 / D-31 / CD-01) — ship the ~120-star roster with the world so
  // the player can follow named stars from career start. Consumes ONLY rng.regen
  // (zero base draws — does not perturb the SC5 match/world golden stream).
  const namedStars = generateNamedStars(baseWorld, rng.regen);

  return { ...baseWorld, namedStars };
}

/**
 * Insert the user-player into their club's squad by REPLACING the lowest-OVR
 * NPC in the same position group (so the squad stays 25). Pure — returns a new
 * WorldState. The player's club may live in ANY of the 6 leagues; the league is
 * located by club membership. Used by the command layer AND the golden test.
 */
export function insertPlayerIntoSquad(
  state: WorldState,
  player: Player,
  clubId: string,
): WorldState {
  // Find the league whose squads contain this club.
  let targetLeagueId: string | undefined;
  for (const [lid, league] of Object.entries(state.leagues)) {
    if (league.squads[clubId]) {
      targetLeagueId = lid;
      break;
    }
  }
  if (targetLeagueId === undefined) return state;

  const league = state.leagues[targetLeagueId];
  const squad = league.squads[clubId];

  const samePos = squad.filter((m) => m.positionId === player.positionId);
  // Prefer replacing the weakest same-position NPC; fall back to the weakest NPC.
  const pool = samePos.length > 0 ? samePos : squad;
  let weakest = pool[0];
  for (const m of pool) {
    if (m.ovr < weakest.ovr) weakest = m;
  }

  // Stamp the inserting club's `clubId` onto the user-player slot (squads persist
  // as NpcPlayerV1[], which REQUIRES clubId). The match resolver reads
  // id/positionId/attributes only, so this is additive + determinism-neutral.
  const playerInSquad = { ...player, clubId } as NpcPlayer | Player;
  const nextSquad = squad.map((m) => (m.id === weakest.id ? playerInSquad : m));

  return {
    ...state,
    leagues: {
      ...state.leagues,
      [targetLeagueId]: {
        ...league,
        squads: { ...league.squads, [clubId]: nextSquad as NpcPlayer[] },
      },
    },
  };
}

/**
 * 02-02 (CAR-06) — remove the user-player from whatever squad they currently sit
 * in (used when a transfer moves them to a new club). Pure — returns a new
 * WorldState with the player filtered out of every squad they appear in. The
 * destination insert is done separately via insertPlayerIntoSquad after the
 * contract clubId is updated.
 */
export function removePlayerFromSquad(state: WorldState, playerId: string): WorldState {
  const leagues: Record<string, LeagueState> = {};
  for (const [lid, league] of Object.entries(state.leagues)) {
    let changed = false;
    const squads: Record<string, NpcPlayer[]> = {};
    for (const [clubId, squad] of Object.entries(league.squads)) {
      const filtered = squad.filter((m) => m.id !== playerId);
      if (filtered.length !== squad.length) changed = true;
      squads[clubId] = filtered;
    }
    leagues[lid] = changed ? { ...league, squads } : league;
  }
  return { ...state, leagues };
}
