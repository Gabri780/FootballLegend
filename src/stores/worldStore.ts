import { create } from 'zustand';
import type { WorldState } from '@/domain/entities';
import type { TickResult } from '@/domain/time/tickMatchday';
import type { MatchResultV1T, WorldStateV2T } from '@/persistence/schema';

/**
 * In-memory LIVE world store (clubs/squads/calendar/table/matchHistory). The
 * `calendar` is a `Calendar` CLASS instance, so this store is NOT persisted
 * directly — the flattened plain shape is mirrored into the careerStore.world
 * field (which IS persisted via the MMKV adapter + survives the save envelope
 * round-trip). worldSerialization.ts owns the live<->plain conversion.
 *
 * The store is hydrated lazily: advanceMatchday rebuilds the live world from the
 * persisted careerStore.world (via toLiveWorld + Rng.fromSnapshot) on the first
 * tick, then keeps the live world here for subsequent ticks within a session.
 */
interface WorldStoreState {
  /** The live world, or null until the first hydrate from the persisted shape. */
  live: WorldState | null;

  /** Replace the live world wholesale (initial hydrate / season rollover). */
  setWorld: (world: WorldState) => void;

  /**
   * Apply a single-league matchday tick result (02-01): the tick advanced that
   * league's calendar + table, so splice the returned LeagueState back into the
   * live world by its id and append any player-relevant result to the world-level
   * matchHistory (D-35 — only the user's own matches are stored).
   */
  applyTickResult: (tick: TickResult, userPlayerId: string) => void;

  /** Clear the live world (career reset / new career). */
  clear: () => void;
}

export const useWorldStore = create<WorldStoreState>()((set) => ({
  live: null,
  setWorld: (world) => set({ live: world }),
  applyTickResult: (tick, userPlayerId) =>
    set((state) => {
      if (!state.live) return state;
      const playerMatches = tick.results.filter(
        (r) => r.playerLine && r.playerLine.playerId === userPlayerId,
      );
      return {
        live: {
          ...state.live,
          leagues: { ...state.live.leagues, [tick.league.leagueId]: tick.league },
          matchHistory: [...state.live.matchHistory, ...playerMatches],
        },
      };
    }),
  clear: () => set({ live: null }),
}));

/**
 * 04-07 (CD-06) — a CHEAP live-so-far scorer line for the PLAYER's own league.
 *
 * `world.matchHistory` stores ONLY the user-player's matches (D-35), so this is
 * the player's own running goals/assists tally for the requested season — the
 * live-so-far contribution the Liga scorer board surfaces for the player's league
 * WITHOUT building a new cross-league scorer engine (out of scope this phase). For
 * other leagues the Liga view shows the last-completed-season Golden Boot from the
 * season `awards` instead (the season-end source). Pure derivation, no new state.
 */
export interface LiveScorerLine {
  playerId: string;
  goals: number;
  assists: number;
}

export function selectLiveSoFarScorers(
  matchHistory: MatchResultV1T[],
  season: number,
): LiveScorerLine[] {
  const tally = new Map<string, LiveScorerLine>();
  for (const match of matchHistory) {
    if (match.season !== season) continue;
    const line = match.playerLine;
    if (!line) continue;
    const acc = tally.get(line.playerId) ?? { playerId: line.playerId, goals: 0, assists: 0 };
    acc.goals += line.goals;
    acc.assists += line.assists;
    tally.set(line.playerId, acc);
  }
  return [...tally.values()].sort((a, b) => b.goals - a.goals || b.assists - a.assists);
}

/**
 * Read-model: the last-completed-season Golden Boot winner from a world's append-only
 * `seasonAwards` log (the season-end source for OTHER leagues, CD-06). Returns the
 * most recent `goldenBoot` award, or null when none recorded yet. `winnerId` routes
 * through `displayName()` at the render site (INFRA-04) — never raw.
 */
export function selectLastGoldenBoot(
  world: WorldStateV2T,
): { winnerId: string; value: number; season: number } | null {
  let latest: { winnerId: string; value: number; season: number } | null = null;
  for (const a of world.seasonAwards) {
    if (a.kind !== 'goldenBoot') continue;
    if (!latest || a.season > latest.season) {
      latest = { winnerId: a.winnerId, value: a.value ?? 0, season: a.season };
    }
  }
  return latest;
}
