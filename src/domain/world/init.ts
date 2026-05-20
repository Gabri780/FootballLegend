import type { Rng } from '../rng';
import type { NpcPlayer, Player, WorldState } from '../entities';
import { loadLeague } from '../../content/leagueProvider';
import { generateClubSquad } from '../npcs/generateClubSquad';
import { Calendar } from '../time/calendar';
import { emptyTable } from '../time/leagueTable';

export interface CreateWorldInput {
  leagueId: 'NL1';
  rng: Rng;
}

/**
 * WORLD-02 — build the initial live WorldState for a new career.
 *
 * Loads the league's structural metadata (18 clubs + tiers), generates each
 * club's 25-player NPC squad from `rng.world` (D-07), builds the 34-matchday
 * double round-robin calendar, and starts an empty 18-row table. Pure +
 * deterministic: two `createWorld` calls with identically-seeded Rngs produce
 * byte-identical worlds (SC5).
 *
 * The user-player is inserted by 01-04b's createCareer via
 * `insertPlayerIntoSquad` (below) — kept here so the command layer and 01-05's
 * golden test call the SAME insertion function.
 */
export function createWorld({ leagueId, rng }: CreateWorldInput): WorldState {
  const league = loadLeague(`league.${leagueId}`);
  const clubIds = league.clubs.map((c) => c.id);

  const squads: Record<string, NpcPlayer[]> = {};
  for (const club of league.clubs) {
    squads[club.id] = generateClubSquad({ clubId: club.id, tier: club.tier, rng: rng.world });
  }

  return {
    leagueId,
    clubs: clubIds,
    squads,
    calendar: new Calendar(clubIds),
    table: emptyTable(clubIds),
    matchHistory: [],
  };
}

/**
 * Insert the user-player into their club's squad by REPLACING the lowest-OVR
 * NPC in the same position group (so the squad stays 25). Pure — returns a new
 * WorldState. Used by 01-04b's createCareer AND 01-05's golden test.
 */
export function insertPlayerIntoSquad(
  state: WorldState,
  player: Player,
  clubId: string,
): WorldState {
  const squad = state.squads[clubId];
  if (!squad) return state;

  const samePos = squad.filter((m) => m.positionId === player.positionId);
  // Prefer replacing the weakest same-position NPC; fall back to the weakest NPC.
  const pool = samePos.length > 0 ? samePos : squad;
  let weakest = pool[0];
  for (const m of pool) {
    if (m.ovr < weakest.ovr) weakest = m;
  }

  // Stamp the inserting club's `clubId` onto the user-player slot. The user
  // `Player` type carries `contract.clubId` but no TOP-LEVEL `clubId`; squads are
  // persisted as `NpcPlayerV1[]`, which REQUIRES `clubId`. Without it the
  // serialized world fails `SaveEnvelope.parse` on load (and the SC5 golden
  // snapshot can't validate). The match resolver reads `id`/`positionId`/
  // `attributes` only (never the member's `clubId` — it uses the fixture's
  // home/away ids), so this is purely additive and determinism-neutral.
  const playerInSquad = { ...player, clubId } as NpcPlayer | Player;
  const nextSquad = squad.map((m) => (m.id === weakest.id ? playerInSquad : m));
  return {
    ...state,
    squads: { ...state.squads, [clubId]: nextSquad as NpcPlayer[] },
  };
}
