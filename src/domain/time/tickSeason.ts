import type { Rng } from '../rng';
import type { LeagueState, MatchResult, Player, WorldState } from '../entities';
import { loadLeague } from '../../content/leagueProvider';
import { tickMatchday } from './tickMatchday';
import { endOfSeasonDelta } from '../progression/endOfSeasonDelta';
import { computeSquadRole, minutesForRole, type SquadRole } from '../career/squadRole';
import { leagueOfClub } from '../world/leagues';
import { resolveDomesticCup } from '../competitions/domesticCup';
import { tournamentForSeason } from '../competitions/worldClock';
import { deriveClubOveralls } from '../world/clubStrength';
import type { TournamentTeam } from '../competitions/tournament';
import type { TournamentV2T } from '../../persistence/schema';

export interface PlayerSeasonStats {
  appearances: number;
  goals: number;
  assists: number;
  avgRating: number;
  minutes: number;
  /** D-19 — minutes derived from the player's squad role (the loans/call-ups signal). */
  minutesPlayed: number;
  /** D-19 — the role that produced minutesPlayed (starter/rotation/benchwarmer). */
  squadRole: SquadRole;
}

/**
 * 02-02 — season-boundary events the command layer reacts to. tickSeason does NOT
 * generate transfer offers itself (offers are command-driven, like advanceMatchday
 * — D-01); it only SIGNALS that the summer window is open and whether the player's
 * contract has expired (the CAR-07 EOS decision flow). The careerStore command
 * layer interrupts on these.
 */
export type SeasonEvent =
  | { kind: 'transfer-window-open'; window: 'summer' }
  | { kind: 'contract-expiry' }
  // 02-03 (D-25/D-26) — the summer between seasons hosts an international
  // tournament when the world clock says so. Batched at this milestone, NOT
  // interleaved as per-match FIFA breaks (D-26). The command layer reacts by
  // evaluating a call-up + running qualifiers + the tournament.
  | { kind: 'summer-tournament'; tournaments: ('worldCup' | 'euros' | 'copa')[] }
  // 02-03 — every summer is an international WINDOW the call-up flow consults
  // (qualifiers run even in an off-tournament summer, D-24).
  | { kind: 'intl-window' };

export interface SeasonSummary {
  topScorerGoals: number;
  tableWinnerId: string;
  playerSeasonStats: PlayerSeasonStats;
  deltaCallouts: string[];
  /** Mean age across ALL tier-1 club squads — the harness CSV column. */
  avgAgeTopLeague: number;
  /** Per-league final tables (winner = rows[0]) keyed by league id. */
  leagueTables: Record<string, { rows: { clubId: string; points: number }[] }>;
  /**
   * 02-03 (D-13 / WORLD-01) — the domestic-cup champion club id for EACH of the
   * 6 modeled leagues, keyed by league id. Recorded every season as a title the
   * 02-04 awards engine reads for the "titles won" signal + the player's palmarès
   * (and the contract's 'title' performance-clause trigger, D-07).
   */
  domesticCupChampions: Record<string, string>;
  /**
   * 02-03 — the full resolved domestic-cup bracket trees per league (D-23 — the
   * structure Phase 5 reuses for live KO presentation). Keyed by league id.
   */
  domesticCups: Record<string, TournamentV2T>;
  /** 02-02 — season-boundary events (summer window open; contract expiry). */
  events: SeasonEvent[];
}

export interface TickSeasonResult {
  state: WorldState;
  player: Player;
  summary: SeasonSummary;
  results: MatchResult[];
}

/**
 * Mean age across the squads of every tier-1 club, scanned across ALL modeled
 * leagues (02-01 generalization — relaxed from the hard-coded NL1-only scan).
 */
function computeAvgAgeTopLeague(state: WorldState): number {
  let sum = 0;
  let count = 0;
  for (const leagueId of Object.keys(state.leagues)) {
    const meta = loadLeague(`league.${leagueId}`);
    const tier1 = new Set(meta.clubs.filter((c) => c.tier === 1).map((c) => c.id));
    const squads = state.leagues[leagueId].squads;
    for (const [clubId, squad] of Object.entries(squads)) {
      if (!tier1.has(clubId)) continue;
      for (const m of squad) {
        sum += m.age;
        count++;
      }
    }
  }
  return count === 0 ? 0 : Math.round((sum / count) * 100) / 100;
}

/**
 * Tick a single league through its full season (its own matchday count, derived
 * from its club count). Folds any player-relevant result into the world history.
 * Returns the league's final state + the player's accumulated match stats.
 */
function tickLeagueSeason(
  league: LeagueState,
  rng: Rng,
  playerId: string,
): {
  league: LeagueState;
  results: MatchResult[];
  playerMatches: { appearances: number; goals: number; assists: number; minutes: number; ratingSum: number };
} {
  let current = league;
  const results: MatchResult[] = [];
  const pm = { appearances: 0, goals: 0, assists: 0, minutes: 0, ratingSum: 0 };

  const matchdays = league.calendar.matchdaysPerSeason;
  for (let md = 0; md < matchdays; md++) {
    const tick = tickMatchday(current, rng, playerId);
    current = tick.league;
    results.push(...tick.results);
    for (const r of tick.results) {
      if (r.playerLine && r.playerLine.playerId === playerId) {
        pm.appearances++;
        pm.goals += r.playerLine.goals;
        pm.assists += r.playerLine.assists;
        pm.minutes += r.playerLine.minutes;
        pm.ratingSum += r.playerLine.rating;
      }
    }
  }

  return { league: current, results, playerMatches: pm };
}

/**
 * Compose a full season across ALL modeled leagues (02-01 multi-league
 * generalization), then apply the end-of-season delta to the user-player (D-08),
 * decrement the contract, and roll calendars over. The player's own league is
 * the league of their contract club; their squad-role minutes (D-19) are derived
 * there. Pure + deterministic (consumes rng.match per matchday, rng.world for
 * the EOS delta).
 *
 * Phase-1 NL1 behavior is preserved: a player in NL1 ticks the same 34 matchdays
 * through the same resolver as before. The squad-role minutes write is additive.
 */
export function tickSeason(
  initialState: WorldState,
  player: Player,
  rng: Rng,
): TickSeasonResult {
  const playerLeague = leagueOfClub(initialState, player.contract.clubId);
  const playerLeagueId = playerLeague?.leagueId;

  const nextLeagues: Record<string, LeagueState> = {};
  const allResults: MatchResult[] = [];
  const leagueTables: SeasonSummary['leagueTables'] = {};

  let appearances = 0;
  let goals = 0;
  let assists = 0;
  let minutes = 0;
  let ratingSum = 0;

  for (const [lid, league] of Object.entries(initialState.leagues)) {
    const ticked = tickLeagueSeason(league, rng, player.id);
    nextLeagues[lid] = ticked.league;
    allResults.push(...ticked.results);
    leagueTables[lid] = {
      rows: ticked.league.table.rows.map((r) => ({ clubId: r.clubId, points: r.points })),
    };
    if (lid === playerLeagueId) {
      appearances += ticked.playerMatches.appearances;
      goals += ticked.playerMatches.goals;
      assists += ticked.playerMatches.assists;
      minutes += ticked.playerMatches.minutes;
      ratingSum += ticked.playerMatches.ratingSum;
    }
  }

  // D-19 — squad role from the player's OVR vs same-position teammates in their
  // own club's squad → minutesPlayed (the single signal loans + call-ups read).
  let squadRole: SquadRole = 'starter';
  if (playerLeague) {
    const squad = playerLeague.squads[player.contract.clubId] ?? [];
    const samePositionOvrs = squad
      .filter((m) => m.positionId === player.positionId && m.id !== player.id)
      .map((m) => m.ovr);
    squadRole = computeSquadRole(player.ovr, samePositionOvrs);
  }
  const minutesPlayed = minutesForRole(squadRole);

  // Player-relevant match history (D-35) — only the user's own matches.
  const playerHistory = allResults.filter(
    (r) => r.playerLine && r.playerLine.playerId === player.id,
  );

  // Top scorer (Phase 1 tracks only the user-player's individual goals).
  const topScorerGoals = Math.max(goals, 0);

  // Winner of the player's own league table (or the first league if none).
  const winnerTable = playerLeagueId
    ? nextLeagues[playerLeagueId].table
    : Object.values(nextLeagues)[0]?.table;
  const tableWinnerId = winnerTable?.rows[0]?.clubId ?? '';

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
    minutesPlayed,
    contract: {
      ...player.contract,
      yearsRemaining: player.contract.yearsRemaining - 1,
    },
  };

  const nextState: WorldState = {
    ...initialState,
    leagues: nextLeagues,
    matchHistory: [...initialState.matchHistory, ...playerHistory],
  };

  const avgAgeTopLeague = computeAvgAgeTopLeague(nextState);

  // 02-03 (D-13 / WORLD-01) — resolve each modeled league's domestic cup at the
  // season boundary, after the league tables are final. A single-league aggregate
  // KNOCKOUT over that league's clubs (reusing the ONE shared bracket helper),
  // consuming ONLY rng.cont (the shared club-competition stream). Every league
  // gets a deterministic champion recorded in the summary so 02-04's awards
  // "titles won" signal + the player's palmarès can consume it. Iterate leagues
  // in a stable id order so the rng.cont draw sequence is reproducible (SC5).
  const cupOveralls = deriveClubOveralls(nextState);
  const domesticCupChampions: Record<string, string> = {};
  const domesticCups: Record<string, TournamentV2T> = {};
  // The season that JUST finished — read from the INITIAL leagues (the next
  // leagues already rolled their calendar to season+1). The summer/world-clock
  // event keys off this finished season.
  const cupSeason = Object.values(initialState.leagues)[0]?.calendar.season ?? 1;
  for (const lid of Object.keys(nextLeagues).sort()) {
    const league = nextLeagues[lid];
    const entrants: TournamentTeam[] = league.clubs.map((clubId) => ({
      id: clubId,
      overall: cupOveralls[clubId] ?? 50,
    }));
    const cup = resolveDomesticCup(lid, entrants, cupSeason, rng.cont);
    domesticCups[lid] = cup;
    domesticCupChampions[lid] = cup.champion;
  }

  // 02-02 — season-boundary events: the summer transfer window opens between
  // seasons (D-26), and the contract-expiry event fires when the just-decremented
  // contract has reached 0 years (the CAR-07 EOS decision flow). Offers are NOT
  // generated here — the command layer reacts to the window-open signal.
  const events: SeasonEvent[] = [{ kind: 'transfer-window-open', window: 'summer' }];
  if (newPlayer.contract.yearsRemaining <= 0) {
    events.push({ kind: 'contract-expiry' });
  }
  // 02-03 (D-25/D-26) — the summer after this season is always an international
  // window (qualifiers, D-24); when the world clock schedules a tournament for
  // this season's summer, also emit the summer-tournament event. Batched here at
  // the season boundary, NOT interleaved per matchday.
  events.push({ kind: 'intl-window' });
  const summerTournaments = tournamentForSeason(cupSeason);
  if (summerTournaments.length > 0) {
    events.push({ kind: 'summer-tournament', tournaments: summerTournaments });
  }

  const summary: SeasonSummary = {
    topScorerGoals,
    tableWinnerId,
    playerSeasonStats: {
      appearances,
      goals,
      assists,
      minutes,
      minutesPlayed,
      squadRole,
      avgRating: appearances > 0 ? Math.round((ratingSum / appearances) * 100) / 100 : 0,
    },
    deltaCallouts,
    avgAgeTopLeague,
    leagueTables,
    domesticCupChampions,
    domesticCups,
    events,
  };

  // Store the resolved domestic-cup bracket trees on the world's competitions
  // (the structure Phase 5 reuses for live presentation, D-23) under a stable
  // per-league key. Additive — the prior competitions placeholder is preserved.
  const stateWithCups: WorldState = {
    ...nextState,
    competitions: {
      ...nextState.competitions,
      ...Object.fromEntries(
        Object.entries(domesticCups).map(([lid, cup]) => [`domesticCup.${lid}.s${cup.season}`, cup]),
      ),
    },
  };

  return { state: stateWithCups, player: newPlayer, summary, results: allResults };
}
