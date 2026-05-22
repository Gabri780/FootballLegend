import { useCareerStore, persistCareerNow } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { Rng } from '@/domain/rng';
import { synthesizeLine } from '@/domain/match/synthesizeLine';
import { buildLiveTimeline } from '@/domain/match/liveTimeline';
import { SUB_STATS_BY_FACE } from '@/domain/attributes/schema';
import { navigateTo } from '@/platform/navigationRef';
import type { BracketTieV2T, MatchResultV1T, TournamentV2T } from '@/persistence/schema';
import type { WorldState } from '@/domain/entities';

/**
 * 05-01 (CAR-04 — the live-match command). Mirrors acceptCallup / advanceMatchday:
 * resume the deterministic stream from the persisted snapshot, build ALL texture in
 * the command layer from `rng.liveMatch` (never in render — the Phase-1 lesson),
 * persist the synthesized player line through the SAME history seam league matches
 * use, re-snapshot the Rng, then navigate to the dedicated LiveMatch route with the
 * static timeline as a route param.
 *
 * Boundary: imports stores/domain/platform only — never `src/ui/*` (navigateTo is
 * the platform seam). The opt-in (D-02/CD-05) flags the SAME resolved outcome
 * through LiveMatch WITHOUT altering the scoreline — the tie is read, never
 * recomputed (D-05, SC5).
 */

/** Mean of a face's sub-stats for the player (the defending-night signal, D-09). */
function faceMean(subStats: Record<string, number>, face: keyof typeof SUB_STATS_BY_FACE): number {
  const keys = SUB_STATS_BY_FACE[face];
  let sum = 0;
  for (const k of keys) sum += subStats[k] ?? 50;
  return sum / keys.length;
}

export function watchLive(
  tie: BracketTieV2T,
  opts: { teamId: string; competitionKey: string; round: string; kind: TournamentV2T['kind'] },
): void {
  const career = useCareerStore.getState();
  const { player, rngState } = career;
  if (!player || !rngState) return;

  const rng = Rng.fromSnapshot(rngState);
  const subStats = player.attributes.subStats as unknown as Record<string, number>;

  // Synthesize the player's line for this tie from rng.liveMatch (CD-02 / D-09).
  const line = synthesizeLine(
    tie,
    opts.teamId,
    {
      finishing: subStats.finishing ?? 50,
      vision: subStats.vision ?? 50,
      positionId: player.positionId,
      defending: faceMean(subStats, 'defending'),
      physical: faceMean(subStats, 'physical'),
    },
    player.id,
    rng.liveMatch,
  );

  // 05-03 (D-14/D-15) — on a level KO that needs a winner, supply the shootout
  // context so buildLiveTimeline appends the kick-by-kick shootout. The player's
  // slot is derived from their finishing-confidence (a deterministic, simple
  // mapping into the standard 1..5 order); a league opt-in (drawnKO=false) never
  // appends a shootout regardless. The keeper rating uses the opponent's aggregate
  // defending-night signal.
  const playerIsHome = tie.homeId === opts.teamId;
  const penalties = subStats.penalties ?? 50;
  const composure = subStats.composure ?? 50;
  // A confident taker takes earlier (slot 1-2); a less confident one later (4-5).
  const playerSlot = composure >= 75 ? 1 : composure >= 60 ? 2 : composure >= 45 ? 4 : 5;
  const timeline = buildLiveTimeline(
    tie,
    {
      teamId: opts.teamId,
      competitionKey: opts.competitionKey,
      round: opts.round,
      line,
      shootout: {
        playerSlot,
        playerSide: playerIsHome ? 'home' : 'away',
        takerStats: { penalties, composure },
        keeperRating: 68,
      },
    },
    rng.liveMatch,
  );

  // Persist the synthesized line through the SAME path league matches use: fold it
  // into the season stats tally (drives avg rating + the EOS flush) AND append a
  // MatchResultV1 to the live world's matchHistory so flushClosedSeasonToHistory
  // writes it to the player_match SQLite table (D-35, append-only). The domain
  // stays SQLite-free — persistence happens here in the command layer (Pitfall 5).
  useCareerStore.getState().applyMatchResult(line);
  const live = useWorldStore.getState().live;
  if (live) {
    const result: MatchResultV1T = {
      fixtureId: `${opts.competitionKey}.${opts.round}`,
      season: career.currentDate.season,
      week: career.currentDate.week,
      homeId: tie.homeId,
      awayId: tie.awayId,
      homeGoals: tie.homeGoals,
      awayGoals: tie.awayGoals,
      playerLine: line,
    };
    const updated: WorldState = { ...live, matchHistory: [...live.matchHistory, result] };
    useWorldStore.getState().setWorld(updated);
    useCareerStore.getState().setWorldPersisted(toPersistedWorld(updated));
  }

  useCareerStore.getState().setRngState(rng.snapshot());
  void persistCareerNow();

  navigateTo('LiveMatch', { timeline });
}
