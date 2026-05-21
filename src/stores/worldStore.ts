import { create } from 'zustand';
import type { WorldState } from '@/domain/entities';
import type { TickResult } from '@/domain/time/tickMatchday';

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
