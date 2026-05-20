import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkvZustandStorage } from './persistence';
import type {
  PlayerV1T,
  PlayerDraftV1T,
  WorldStateV1T,
  RngStateT,
  PlayerLineV1T,
} from '@/persistence/schema';
import type { EndOfSeasonDeltaResult } from '@/domain/progression/endOfSeasonDelta';

interface CurrentDate {
  season: number;
  week: number;
}

/** Running individual stats for the current season (reset at the season boundary). */
export interface PlayerSeasonStats {
  appearances: number;
  goals: number;
  assists: number;
  minutes: number;
  /** Per-match ratings (used to compute the average for the EOS card). */
  ratings: number[];
}

const EMPTY_SEASON_STATS: PlayerSeasonStats = {
  appearances: 0,
  goals: 0,
  assists: 0,
  minutes: 0,
  ratings: [],
};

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
  // Running individual stats for the current season (D-12 stat line source).
  playerSeasonStats: PlayerSeasonStats;
  // The most recent end-of-season face deltas (effective, post-clamp), keyed by
  // face — populated by applyEosDelta so the EOS card shows real "+N" callouts.
  lastEosFaceDeltas: Record<string, number> | null;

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

  // 01-04b — persist the flattened world after each tick (the plain WorldStateV1
  // shape mirrored from the live worldStore; survives the save envelope).
  setWorldPersisted: (world: WorldStateV1T) => void;

  // 01-04b — fold the user-player's line for one match into the running season
  // stats (no-op when the player didn't feature, i.e. line === null).
  applyMatchResult: (line: PlayerLineV1T | null) => void;

  // 01-04b — apply the end-of-season aging delta to the committed Player
  // (new attributes + recomputed OVR) and advance currentDate to {season+1,week:1}.
  applyEosDelta: (delta: EndOfSeasonDeltaResult) => void;

  // 01-04b — decrement the contract's yearsRemaining by one (clamped at 0).
  decrementContract: () => void;

  // 01-04b — accept new terms: reset yearsRemaining + bump the weekly wage.
  renewContract: (terms: { length: number; weeklyWage: number }) => void;

  // 01-04b — reset the per-season individual stats at the season boundary.
  resetSeasonStats: () => void;

  // 01-04b — advance only the in-store currentDate (after a non-season tick).
  setCurrentDate: (date: CurrentDate) => void;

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
      playerSeasonStats: EMPTY_SEASON_STATS,
      lastEosFaceDeltas: null,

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
          playerSeasonStats: EMPTY_SEASON_STATS,
          lastEosFaceDeltas: null,
          playerDraft: INITIAL_DRAFT,
        }),

      setWorldPersisted: (world) => set({ world }),

      applyMatchResult: (line) => {
        if (!line) return;
        set((s) => ({
          playerSeasonStats: {
            appearances: s.playerSeasonStats.appearances + 1,
            goals: s.playerSeasonStats.goals + line.goals,
            assists: s.playerSeasonStats.assists + line.assists,
            minutes: s.playerSeasonStats.minutes + line.minutes,
            ratings: [...s.playerSeasonStats.ratings, line.rating],
          },
        }));
      },

      applyEosDelta: (delta) =>
        set((s) => {
          if (!s.player) return s;
          // Effective per-FACE deltas (new face value − old face value) for the
          // EOS card callouts — derived from the player's faces before/after the
          // endOfSeason aging delta is applied.
          const faces = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const;
          const faceDeltas: Record<string, number> = {};
          for (const f of faces) {
            faceDeltas[f] = delta.newAttributes[f] - s.player.attributes[f];
          }
          return {
            player: {
              ...s.player,
              attributes: delta.newAttributes,
              ovr: delta.newOvr,
            },
            lastEosFaceDeltas: faceDeltas,
          };
        }),

      decrementContract: () =>
        set((s) => {
          if (!s.player) return s;
          return {
            player: {
              ...s.player,
              contract: {
                ...s.player.contract,
                yearsRemaining: Math.max(0, s.player.contract.yearsRemaining - 1),
              },
            },
          };
        }),

      renewContract: ({ length, weeklyWage }) =>
        set((s) => {
          if (!s.player) return s;
          return {
            player: {
              ...s.player,
              contract: {
                ...s.player.contract,
                yearsRemaining: length,
                weeklyWage,
              },
            },
          };
        }),

      resetSeasonStats: () => set({ playerSeasonStats: EMPTY_SEASON_STATS }),

      setCurrentDate: (date) => set({ currentDate: date }),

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
          // Per-season stats are not part of the save envelope payload (they are
          // derivable / cosmetic); reset to empty on rehydrate. Resume lands on the
          // Hub at the persisted week, and the EOS card recomputes from the world.
          playerSeasonStats: EMPTY_SEASON_STATS,
          lastEosFaceDeltas: null,
        }),

      clearAll: () =>
        set({
          playerDraft: INITIAL_DRAFT,
          player: null,
          world: null,
          currentDate: { season: 1, week: 0 },
          rngSeed: null,
          rngState: null,
          playerSeasonStats: EMPTY_SEASON_STATS,
          lastEosFaceDeltas: null,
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
