import type { LeagueState, Player, WorldState } from '../entities';

/**
 * The 6 fully-modeled playable leagues (D-10): the Big-5 plus the retained
 * Eredivisie (NL1). Order is load-bearing for deterministic world construction.
 */
export const SIX_LEAGUE_IDS = ['NL1', 'ENG', 'ESP', 'ITA', 'GER', 'FRA'] as const;
export type ModeledLeagueId = (typeof SIX_LEAGUE_IDS)[number];

/** Find the LeagueState that contains a given club, or undefined. */
export function leagueOfClub(world: WorldState, clubId: string): LeagueState | undefined {
  for (const league of Object.values(world.leagues)) {
    if (league.clubs.includes(clubId)) return league;
  }
  return undefined;
}

/** The id of the league the player currently plays in (their contract club). */
export function playerLeagueId(world: WorldState, player: Player): string | undefined {
  return leagueOfClub(world, player.contract.clubId)?.leagueId;
}
