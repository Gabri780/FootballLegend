import { useCareerStore, type GalaView } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { Rng } from '@/domain/rng';
import { leagueOfClub } from '@/domain/world/leagues';
import { deriveClubOveralls } from '@/domain/world/clubStrength';
import { resolveDomesticCup } from '@/domain/competitions/domesticCup';
import { computeAwards, synthesizeStarStats, type AwardCandidate } from '@/domain/world/awards';
import type { TournamentTeam } from '@/domain/competitions/tournament';
import type { Player, WorldState } from '@/domain/entities';

/**
 * 02-04 (WORLD-04 / D-27/D-28/D-30) — compute the end-of-season gala card for the
 * LIVE app EOS flow and store it on the careerStore (the gala screen renders it).
 *
 * The live advanceMatchday EOS path does NOT call tickSeason (it applies the EOS
 * delta directly), so the gala is computed HERE from the live world: league
 * champions from each league's final table, domestic-cup champions resolved the
 * same way tickSeason does (rng.cont over each league's clubs), then computeAwards
 * over the named-star roster + the user player (real season goals/assists).
 *
 * Consumes rng.award (awards) + rng.cont (cup resolution) from a snapshot-resumed
 * Rng, mirroring the deterministic command-layer pattern. The UI never touches RNG.
 */
export function computeSeasonGala(player: Player, finishedSeason: number): GalaView | null {
  const live = useWorldStore.getState().live;
  if (!live) return null;
  const career = useCareerStore.getState();
  const rngState = career.rngState;
  if (!rngState) return null;
  const rng = Rng.fromSnapshot(rngState);

  const world: WorldState = live;

  // League champions = each league's final-table winner.
  const leagueChampions: Record<string, string> = {};
  for (const [lid, league] of Object.entries(world.leagues)) {
    const winner = league.table.rows[0]?.clubId;
    if (winner) leagueChampions[lid] = winner;
  }

  // Domestic-cup champions (rng.cont over each league's clubs) — the D-13 title
  // signal that feeds the awards score + the player's palmarès.
  const overalls = deriveClubOveralls(world);
  const domesticCupChampions: Record<string, string> = {};
  for (const lid of Object.keys(world.leagues).sort()) {
    const league = world.leagues[lid];
    const entrants: TournamentTeam[] = league.clubs.map((clubId) => ({
      id: clubId,
      overall: overalls[clubId] ?? 50,
    }));
    const cup = resolveDomesticCup(lid, entrants, finishedSeason, rng.cont);
    domesticCupChampions[lid] = cup.champion;
  }

  // Candidates: every named star (synthetic season stats) + the user player.
  const sortedStars = [...world.namedStars].sort((a, b) => a.id.localeCompare(b.id));
  const candidates: AwardCandidate[] = sortedStars.map((s) => {
    const { goals, assists } = synthesizeStarStats(s, rng.award);
    return {
      id: s.id,
      clubId: s.clubId,
      leagueId: s.leagueId,
      countryId: s.countryId,
      positionId: s.positionId,
      ovr: s.ovr,
      goals,
      assists,
      ballonDorWins: s.ballonDorWins,
      consecutiveBallonDor: s.consecutiveBallonDor,
      lastBallonDorSeason: s.lastBallonDorSeason,
    };
  });
  const playerLeagueId = leagueOfClub(world, player.contract.clubId)?.leagueId ?? '';
  candidates.push({
    id: player.id,
    clubId: player.contract.clubId,
    leagueId: playerLeagueId,
    countryId: player.countryId,
    positionId: player.positionId,
    ovr: player.ovr,
    goals: career.playerSeasonStats.goals,
    assists: career.playerSeasonStats.assists,
    ballonDorWins: 0,
    consecutiveBallonDor: 0,
    lastBallonDorSeason: 0,
  });

  const { awards } = computeAwards({
    candidates,
    leagueChampions,
    domesticCupChampions,
    season: finishedSeason,
    rng: rng.award,
  });

  const playerWon = awards.some((a) => a.winnerId === player.id);

  return {
    season: finishedSeason,
    awards: awards.map((a) => ({
      kind: a.kind,
      winnerId: a.winnerId,
      leagueId: a.leagueId,
      value: a.value,
    })),
    domesticCupChampions,
    playerWon,
    headlines: playerWon ? [`headline.ballonDor:${player.id}`] : [],
  };
}
