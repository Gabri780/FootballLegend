import type { Rng } from '../rng';
import type { Award, LeagueState, MatchResult, Player, WorldState } from '../entities';
import { loadLeague } from '../../content/leagueProvider';
import { tickMatchday } from './tickMatchday';
import { endOfSeasonDelta } from '../progression/endOfSeasonDelta';
import { computeSquadRole, minutesForRole, type SquadRole } from '../career/squadRole';
import { leagueOfClub } from '../world/leagues';
import { resolveDomesticCup } from '../competitions/domesticCup';
import { tournamentForSeason } from '../competitions/worldClock';
import { deriveClubOveralls } from '../world/clubStrength';
import { computeAwards, synthesizeStarStats, type AwardCandidate } from '../world/awards';
import { evolveClubOverall } from '../world/clubOverall';
import { backfillNewgens } from '../world/newgen';
import { ageWorld } from '../world/agingWorld';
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
  /**
   * 02-04 (WORLD-04 / D-27/D-28) — the season's four award classes. The gala card
   * lists these winners and highlights when the player (or a close rival) wins.
   */
  awards: Award[];
  /**
   * 02-04 (WORLD-04 / D-13) — the league champion club id per league (the other
   * half of the titles-won signal, paired with domesticCupChampions).
   */
  leagueChampions: Record<string, string>;
  /**
   * 02-04 (D-30) — notable NPC-world headlines (legend retirements, breakouts).
   * Headlines only — routine churn stays in the background (no full feed).
   */
  headlines: string[];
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

  // 02-04 (WORLD-04 / D-13) — the league champion per league = the table winner.
  const leagueChampions: Record<string, string> = {};
  for (const [lid, t] of Object.entries(leagueTables)) {
    if (t.rows[0]) leagueChampions[lid] = t.rows[0].clubId;
  }

  // 02-04 (WORLD-04 / D-28/D-29) — compute the four awards. Candidates = every
  // named star (synthetic season stats from rng.award) + the user player (real
  // season goals/assists). The titles-won score reads BOTH the league champions
  // AND the domestic-cup champions (D-13). rng.award is used for tie-breaks +
  // the deterministic stat synthesis; candidates iterated in a stable id order.
  const sortedStars = [...initialState.namedStars].sort((a, b) => a.id.localeCompare(b.id));
  const candidates: AwardCandidate[] = sortedStars.map((s) => {
    const { goals: sg, assists: sa } = synthesizeStarStats(s, rng.award);
    return {
      id: s.id,
      clubId: s.clubId,
      leagueId: s.leagueId,
      countryId: s.countryId,
      positionId: s.positionId,
      ovr: s.ovr,
      goals: sg,
      assists: sa,
      ballonDorWins: s.ballonDorWins,
      consecutiveBallonDor: s.consecutiveBallonDor,
      lastBallonDorSeason: s.lastBallonDorSeason,
    };
  });
  // The player joins the pool with the SAME scoring (aspirational-but-real, D-29).
  candidates.push({
    id: newPlayer.id,
    clubId: newPlayer.contract.clubId,
    leagueId: playerLeagueId ?? '',
    countryId: newPlayer.countryId,
    positionId: newPlayer.positionId,
    ovr: newPlayer.ovr,
    goals,
    assists,
    // 02-GAP (SC3 / CR-02) — read the player's ACCRUED Ballon d'Or ledger so the
    // recency-penalty rotation applies to the player exactly as it does to NPC
    // stars. Previously hardcoded to 0, which exempted the player from the
    // >3-consecutive cap (SC3 violated for an elite player).
    ballonDorWins: newPlayer.ballonDorWins,
    consecutiveBallonDor: newPlayer.consecutiveBallonDor,
    lastBallonDorSeason: newPlayer.lastBallonDorSeason,
  });
  const awardResult = computeAwards({
    candidates,
    leagueChampions,
    domesticCupChampions,
    season: cupSeason,
    rng: rng.award,
  });
  const awards: Award[] = awardResult.awards;

  // 02-GAP (SC3 / CR-02) — apply the SAME Ballon d'Or recency-ledger update to the
  // player as the named-star loop below applies to NPC winners: if the player won
  // this season's Ballon d'Or, increment lifetime wins, stamp the season, and
  // extend (or reset to 1) the consecutive streak. Threaded into the returned
  // player so next season's candidate carries the accrued penalty.
  const playerWithLedger: Player =
    awardResult.ballonDorWinnerId === newPlayer.id
      ? {
          ...newPlayer,
          ballonDorWins: newPlayer.ballonDorWins + 1,
          lastBallonDorSeason: cupSeason,
          consecutiveBallonDor:
            newPlayer.lastBallonDorSeason === cupSeason - 1
              ? newPlayer.consecutiveBallonDor + 1
              : 1,
        }
      : newPlayer;

  // 02-04 (WORLD-05 / D-16 / CD-05) — evolve every modeled club's overall (inertia
  // + mean-reversion toward squad strength), then update world.clubOveralls + the
  // derived discrete tier. The results signal = league finish vs mid-table; finance
  // signal is a stable tier proxy. Consumes ONLY rng.clubeval. Iterate clubs in a
  // stable id order so the rng.clubeval draw sequence is reproducible (SC5).
  const squadMeans = deriveClubOveralls(nextState);
  const nextClubOveralls: Record<string, number> = { ...nextState.clubOveralls };
  for (const lid of Object.keys(nextLeagues).sort()) {
    const league = nextLeagues[lid];
    const rows = league.table.rows;
    const n = rows.length || 1;
    for (const clubId of [...league.clubs].sort()) {
      const squadStrength = squadMeans[clubId] ?? 60;
      const current = nextState.clubOveralls[clubId] ?? squadStrength;
      // Finish position → results signal in [-1,1] (1st = +1, last = -1).
      const pos = rows.findIndex((r) => r.clubId === clubId);
      const resultsSignal = pos < 0 ? 0 : 1 - (2 * pos) / (n - 1 || 1);
      // Finance proxy: stronger squads have bigger budgets (stable, slow).
      const financeSignal = (squadStrength - 70) / 30;
      const evolved = evolveClubOverall({
        overall: current,
        squadStrength,
        resultsSignal,
        financeSignal: Math.max(-1, Math.min(1, financeSignal)),
        rng: rng.clubeval,
      });
      nextClubOveralls[clubId] = evolved;
    }
  }

  // 02-04 (WORLD-05 / D-32/D-33) — age the whole world (NPCs + stars drift along
  // their peak curves), then backfill retirees with academy newgens (CD-02). The
  // user player is skipped (aged via the EOS delta; never retires, D-34).
  const agedState: WorldState = {
    ...nextState,
    clubOveralls: nextClubOveralls,
    namedStars: nextState.namedStars,
  };
  const aged = ageWorld(agedState, newPlayer.id);
  const backfill = backfillNewgens(aged, rng.regen, newPlayer.id);
  const worldAfterAging = backfill.world;

  // 02-04 (D-30) — notable-move headlines: legend retirements + a young breakout.
  // Headlines only — routine churn (the rest of the retirees) stays background.
  const headlines: string[] = [];
  for (const retiredId of backfill.retired.slice(0, 3)) {
    headlines.push(`headline.retirement:${retiredId}`);
  }
  if (awardResult.ballonDorWinnerId) {
    headlines.push(`headline.ballonDor:${awardResult.ballonDorWinnerId}`);
  }

  // Update the named-star Ballon d'Or ledger for the recency-penalty rotation: the
  // winning star's consecutive count increments; everyone else's resets.
  const starsWithLedger = worldAfterAging.namedStars.map((s) => {
    if (s.id === awardResult.ballonDorWinnerId) {
      return {
        ...s,
        ballonDorWins: s.ballonDorWins + 1,
        lastBallonDorSeason: cupSeason,
        consecutiveBallonDor: s.lastBallonDorSeason === cupSeason - 1 ? s.consecutiveBallonDor + 1 : 1,
      };
    }
    // Reset consecutive streak if they didn't win this season.
    return s.consecutiveBallonDor > 0 && s.lastBallonDorSeason < cupSeason
      ? { ...s, consecutiveBallonDor: 0 }
      : s;
  });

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
    awards,
    leagueChampions,
    headlines,
    events,
  };

  // Final world: the aged + newgen-backfilled world, with the evolved club
  // overalls, the Ballon d'Or ledger update, the resolved cup bracket trees stored
  // on competitions (D-23), and the season's awards appended (the gala reads them).
  const stateWithCups: WorldState = {
    ...worldAfterAging,
    namedStars: starsWithLedger,
    clubOveralls: nextClubOveralls,
    seasonAwards: [...nextState.seasonAwards, ...awards],
    competitions: {
      ...worldAfterAging.competitions,
      ...Object.fromEntries(
        Object.entries(domesticCups).map(([lid, cup]) => [`domesticCup.${lid}.s${cup.season}`, cup]),
      ),
    },
  };

  return { state: stateWithCups, player: playerWithLedger, summary, results: allResults };
}
