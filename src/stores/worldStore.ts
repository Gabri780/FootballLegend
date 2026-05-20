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
   * Apply a matchday tick result — the tick already advanced the calendar,
   * updated the table, and appended history, so this just stores the new live
   * state.
   */
  applyTickResult: (tick: TickResult) => void;

  /** Clear the live world (career reset / new career). */
  clear: () => void;
}

export const useWorldStore = create<WorldStoreState>()((set) => ({
  live: null,
  setWorld: (world) => set({ live: world }),
  applyTickResult: (tick) => set({ live: tick.state }),
  clear: () => set({ live: null }),
}));
