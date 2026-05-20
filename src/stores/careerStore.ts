import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkvZustandStorage } from './persistence';
import type {
  PlayerV1T,
  PlayerDraftV1T,
  WorldStateV1T,
  RngStateT,
} from '@/persistence/schema';

interface CurrentDate {
  season: number;
  week: number;
}

interface CareerState {
  // In-funnel draft (pre-commit). Persists directly via Zustand+MMKV, NOT
  // through the SaveEnvelope path.
  playerDraft: PlayerDraftV1T;
  // Committed career state.
  player: PlayerV1T | null;
  world: WorldStateV1T | null;
  currentDate: CurrentDate;
  rngSeed: string | null;
  // Deterministic-resume state — persisted after EACH tick (INFRA-02).
  // Shape EXACTLY matches Rng.snapshot() / the Zod RngStateV1 schema.
  rngState: RngStateT | null;

  // Funnel actions (01-03b expands semantics).
  setDraftCountry: (id: string) => void;
  setDraftPosition: (id: string) => void;
  setDraftSpecialty: (s: PlayerDraftV1T['specialty']) => void;
  setDraftClub: (id: string) => void;
  setDraftName: (name: string) => void;
  commitDraft: () => void;

  // 01-03b — materialize the funnel draft into a committed career (createCareer
  // command calls this). Writes player/world/seed/rngState, resets currentDate,
  // and clears the draft atomically.
  commitCareer: (payload: {
    seed: string;
    player: PlayerV1T;
    world: WorldStateV1T;
    rngState: RngStateT;
  }) => void;

  // Season loop (01-04a wires; stub returns state unchanged for the skeleton).
  advanceMatchday: () => void;

  // RNG resume wiring.
  setRngState: (s: RngStateT) => void;

  // Hydration from a migrated save payload.
  rehydrateFromPayload: (payload: {
    player: PlayerV1T;
    world: WorldStateV1T;
    currentDate: CurrentDate;
    rngSeed: string;
    rngState: RngStateT;
  }) => void;

  clearAll: () => void;
}

const INITIAL_DRAFT: PlayerDraftV1T = {};

export const useCareerStore = create<CareerState>()(
  persist(
    (set) => ({
      playerDraft: INITIAL_DRAFT,
      player: null,
      world: null,
      currentDate: { season: 1, week: 0 },
      rngSeed: null,
      rngState: null,

      setDraftCountry: (id) => set((s) => ({ playerDraft: { ...s.playerDraft, countryId: id } })),
      setDraftPosition: (id) =>
        set((s) => ({ playerDraft: { ...s.playerDraft, positionId: id } })),
      setDraftSpecialty: (sp) =>
        set((s) => ({ playerDraft: { ...s.playerDraft, specialty: sp } })),
      setDraftClub: (id) => set((s) => ({ playerDraft: { ...s.playerDraft, clubId: id } })),
      setDraftName: (name) => set((s) => ({ playerDraft: { ...s.playerDraft, rawName: name } })),

      // 01-03b builds the real draft→Player materialization. The skeleton
      // flushes pending writes so the draft is durable at the commit boundary.
      commitDraft: () => {
        mmkvZustandStorage.flush();
      },

      commitCareer: ({ seed, player, world, rngState }) =>
        set({
          player,
          world,
          currentDate: { season: 1, week: 0 },
          rngSeed: seed,
          rngState,
          playerDraft: INITIAL_DRAFT,
        }),

      // 01-04a wires the real season tick + Rng.fromSnapshot(rngState) resume.
      // Skeleton: no state change, but flush so any prior tick state is durable.
      advanceMatchday: () => {
        mmkvZustandStorage.flush();
        set((s) => s);
      },

      setRngState: (rngState) => set({ rngState }),

      rehydrateFromPayload: (payload) =>
        set({
          player: payload.player,
          world: payload.world,
          currentDate: payload.currentDate,
          rngSeed: payload.rngSeed,
          rngState: payload.rngState,
        }),

      clearAll: () =>
        set({
          playerDraft: INITIAL_DRAFT,
          player: null,
          world: null,
          currentDate: { season: 1, week: 0 },
          rngSeed: null,
          rngState: null,
        }),
    }),
    {
      name: 'career',
      storage: createJSONStorage(() => mmkvZustandStorage),
    },
  ),
);

// Re-export so callers can flush from outside the store (AppState background).
export { mmkvZustandStorage };
