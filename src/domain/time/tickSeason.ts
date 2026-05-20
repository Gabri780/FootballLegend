import type { Rng } from '../rng';
import type { MatchResult, Player, WorldState } from '../entities';
import { loadLeague } from '../../content/leagueProvider';
import { tickMatchday } from './tickMatchday';
import { MATCHDAYS_PER_SEASON } from './calendar';
import { endOfSeasonDelta } from '../progression/endOfSeasonDelta';

export interface PlayerSeasonStats {
  appearances: number;
  goals: number;
  assists: number;
  avgRating: number;
  minutes: number;
}

export interface SeasonSummary {
  topScorerGoals: number;
  tableWinnerId: string;
  playerSeasonStats: PlayerSeasonStats;
  deltaCallouts: string[];
  /** Mean age across ALL tier-1 club squads — 01-05's harness CSV column. */
  avgAgeTopLeague: number;
}

export interface TickSeasonResult {
  state: WorldState;
  player: Player;
  summary: SeasonSummary;
  results: MatchResult[];
}

/** Mean age across the squads of every tier-1 club (consumed by 01-05's CSV). */
function computeAvgAgeTopLeague(state: WorldState): number {
  const league = loadLeague('league.NL1');
  const tier1 = new Set(league.clubs.filter((c) => c.tier === 1).map((c) => c.id));
  let sum = 0;
  let count = 0;
  for (const [clubId, squad] of Object.entries(state.squads)) {
    if (!tier1.has(clubId)) continue;
    for (const m of squad) {
      sum += m.age;
      count++;
    }
  }
  return count === 0 ? 0 : Math.round((sum / count) * 100) / 100;
}

/**
 * Compose 34 matchday ticks into a full season, then apply the end-of-season
 * delta to the user-player (D-08), decrement the contract, and roll the calendar
 * over. Pure + deterministic (consumes rng.match per matchday, rng.world for the
 * EOS delta). The summary feeds SC2 (the season ranking card) and 01-05's CSV.
 */
export function tickSeason(
  initialState: WorldState,
  player: Player,
  rng: Rng,
): TickSeasonResult {
  let state = initialState;
  const allResults: MatchResult[] = [];

  let appearances = 0;
  let goals = 0;
  let assists = 0;
  let minutes = 0;
  let ratingSum = 0;

  for (let md = 0; md < MATCHDAYS_PER_SEASON; md++) {
    const tick = tickMatchday(state, rng, player.id);
    state = tick.state;
    allResults.push(...tick.results);
    for (const r of tick.results) {
      if (r.playerLine && r.playerLine.playerId === player.id) {
        appearances++;
        goals += r.playerLine.goals;
        assists += r.playerLine.assists;
        minutes += r.playerLine.minutes;
        ratingSum += r.playerLine.rating;
      }
    }
  }

  // Top scorer (Phase 1 tracks only the user-player's individual goals; NPC
  // scorers aren't individually modelled, so this reports the user's tally).
  const topScorerGoals = Math.max(goals, 0);

  const tableWinnerId = state.table.rows[0]?.clubId ?? '';

  // End-of-season delta on the user-player (D-08).
  const eos = endOfSeasonDelta({ player, seasonMinutes: minutes, rng: rng.world });
  const deltaCallouts: string[] = [];
  for (const [key, d] of Object.entries(eos.deltas)) {
    if (d !== 0) deltaCallouts.push(`${key}:${d > 0 ? '+' : ''}${d}`);
  }

  const newPlayer: Player = {
    ...player,
    attributes: eos.newAttributes,
    ovr: eos.newOvr,
    contract: {
      ...player.contract,
      yearsRemaining: player.contract.yearsRemaining - 1,
    },
  };

  const avgAgeTopLeague = computeAvgAgeTopLeague(state);

  // Reset the table for the new season (calendar already rolled past week 34).
  const summary: SeasonSummary = {
    topScorerGoals,
    tableWinnerId,
    playerSeasonStats: {
      appearances,
      goals,
      assists,
      minutes,
      avgRating: appearances > 0 ? Math.round((ratingSum / appearances) * 100) / 100 : 0,
    },
    deltaCallouts,
    avgAgeTopLeague,
  };

  return { state, player: newPlayer, summary, results: allResults };
}
