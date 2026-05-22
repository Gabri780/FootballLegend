import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkvZustandStorage } from './persistence';
import {
  scheduleCareerSave,
  flushCareerSave,
  setCareerSaveSlot,
  type CareerSavePayload,
} from '@/persistence/careerSaveWriter';
import type {
  PlayerV1T,
  PlayerDraftV1T,
  WorldStateV2T,
  RngStateT,
  PlayerLineV1T,
  TransferOfferV2T,
  MatchResultV1T,
  LifeStateV3T,
} from '@/persistence/schema';
import type { EndOfSeasonDeltaResult } from '@/domain/progression/endOfSeasonDelta';
import type {
  HistoryStore,
  ClosedSeasonRecord,
  ReadSeasonResult,
  ClosedSeasonLifeBeat,
} from '@/persistence/historyStore';
import { readSlotIndex, writeSlotIndex, type SlotCardT } from '@/persistence/slotIndex';
import { seedLifeState } from '@/domain/life/createLife';
import type { EffectT } from '@/domain/events/dsl';

/**
 * 04-05 — the displayed age advances one per season played from the D-04 fixed
 * starting age (mirrors the PersistentHeader convention so the slot card's age
 * matches the in-shell header).
 */
const STARTING_AGE = 17;

/**
 * 04-05 — the slot the live career persists into. Slot selection is a caller
 * concern; the default/active slot is 0 (the A3 adoption target + the
 * `defaultSaveStore` slot), so the live save writer and the slot-index refresh
 * agree on which slot the running career occupies until multi-slot creation
 * routing lands (a later plan). The slot picker sets this on a slot pick.
 */
let activeSlot = 0;

/**
 * Set the slot the live career writes into (slot pick / new-career routing).
 * 04-09 (CR-01) — also repoint the DURABLE SaveEnvelope writer so the slot-index
 * card AND the durable save agree on the active slot. Without this the writer
 * stayed pinned to slot 0 and playing slot 1/2 overwrote slot 0's save.
 */
export function setActiveSlot(slotId: number): void {
  activeSlot = slotId;
  setCareerSaveSlot(slotId);
}

/** The slot the live career currently occupies (the slot-manager delete target). */
export function getActiveSlot(): number {
  return activeSlot;
}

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

/**
 * 02-03 (CAR-09 / D-20) — a pending national-team call-up decision the UI turns
 * into an accept/decline interrupt. `reasonKey` is the i18n key explaining the
 * manager's call; `tournaments` lists any summer tournament this window feeds.
 */
export interface PendingCallup {
  nationId: string;
  reasonKey: string;
  /** The form signal that drove the call (for the decision-screen context). */
  form: number;
  /** Summer tournaments scheduled this window (worldClock), [] if a quiet summer. */
  tournaments: ('worldCup' | 'euros' | 'copa')[];
}

/**
 * 02-03 — the player-facing summary of an accepted international run: the
 * qualifier group + stat line, the tournament champion (if a tournament fired),
 * and the player's own league's domestic-cup champion (D-13). Runtime render data.
 */
export interface TournamentSummaryView {
  nationId: string;
  qualifier: { appearances: number; goals: number; assists: number; avgRating: number } | null;
  tournament: { kind: string; champion: string } | null;
  continentalChampion: string | null;
  /** The player's-league domestic-cup champion (D-13 — surfaced as a title line). */
  domesticCupChampion: string | null;
  domesticCupLeagueId: string | null;
}

/**
 * 02-04 (WORLD-04 / D-27/D-28/D-30) — the end-of-season gala card render data: the
 * four award winners, the per-league domestic-cup champions (D-13 palmarès), a flag
 * for whether the PLAYER won anything (highlight), and the D-30 NPC-move headlines.
 * Runtime-only render data, not part of the durable save (recomputable from world).
 */
export interface GalaAward {
  kind: 'ballonDor' | 'leagueMvp' | 'goldenBoot' | 'nationalRanking';
  winnerId: string;
  leagueId?: string;
  value?: number;
}
export interface GalaView {
  season: number;
  awards: GalaAward[];
  domesticCupChampions: Record<string, string>;
  /** True when the user-player won at least one award this season (highlight, D-27). */
  playerWon: boolean;
  /** D-30 headline keys (`headline.<kind>:<id>`) — the screen resolves them via t(). */
  headlines: string[];
}

/**
 * 03-05 (D-06) — a pending MAJOR life event the UI turns into a choice modal,
 * mirroring `PendingCallup`. All player-visible text is referenced by i18n KEY
 * (INFRA-03 — NEVER raw text): `bodyKey` is the resolved `<bodyKey>.<variant>`,
 * each choice carries its `labelKey` + the `choiceIndex` `resolveLifeEvent` applies.
 * Persisted as part of the durable runtime interrupt state (a force-quit mid-modal
 * resumes with the same pending event — like `transferInbox`).
 */
export interface PendingLifeEvent {
  eventId: string;
  /** Resolved body i18n key (`<bodyKey>.<variantIndex>`). */
  bodyKey: string;
  /**
   * 1–4 choice buttons. Each carries the i18n label, the index resolveLifeEvent
   * applies, and the choice's DSL effects — stored ON the pending event (NOT on a
   * transient module ref) so a force-quit mid-modal resumes resolvable (the event
   * corpus / def is not needed to resolve a choice already surfaced).
   */
  choices: { labelKey: string; choiceIndex: number; effects: EffectT[] }[];
  /** Optional pre-computed cascade preview (D-03 ordered ±delta rows). */
  cascadePreview?: { systemId: string; delta: number; narrateKey?: string }[];
}

/**
 * 03-05 (D-06) — a MINOR life event accumulated in the Life-tab badge queue (no
 * interrupt). i18n-keyed render data, the sibling to `transferInbox`.
 */
export interface LifeEventView {
  eventId: string;
  systemId: 'relationships' | 'money' | 'image' | 'health';
  /** Resolved body i18n key (`<bodyKey>.<variantIndex>`). */
  bodyKey: string;
}

interface CareerState {
  // In-funnel draft (pre-commit). Persists directly via Zustand+MMKV, NOT
  // through the SaveEnvelope path.
  playerDraft: PlayerDraftV1T;
  // Committed career state.
  player: PlayerV1T | null;
  world: WorldStateV2T | null;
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

  // 02-02 (CAR-06 / D-01) — the open transfer window's offer batch (inbox).
  // Empty when no window is open. Persisted as part of the runtime career slice
  // so a force-quit mid-window resumes with the same batch (RESEARCH Open Q1).
  transferInbox: TransferOfferV2T[];
  // 02-02 (D-03) — set by requestTransfer; consumed by the NEXT openTransferWindow
  // to boost offer odds/volume, then cleared. The image-cost hook is Phase 3.
  requestedTransfer: boolean;

  // 02-03 (CAR-09 / D-20) — the international window's pending call-up decision.
  // Null when no call-up is on the table; set when evaluateCallup returns called.
  // The UI turns it into an accept/decline interrupt; cleared on resolve.
  pendingCallup: PendingCallup | null;
  // 02-03 — the most recent tournament/qualifier summary the tournament-summary
  // screen renders (the player's run + the bracket result + the domestic-cup
  // champion line, D-13). Runtime-only render data, not part of the durable save.
  lastTournamentSummary: TournamentSummaryView | null;

  // 02-04 (WORLD-04 / D-27) — the most recent end-of-season gala card the gala
  // screen renders. Runtime-only render data, not part of the durable save.
  lastGala: GalaView | null;

  // 03-05 (CONTENT-01 / LIFE-*) — the four-life-systems slice (LifeStateV3). Null
  // in the funnel; seeded with the CD-04 creation baselines in commitCareer.
  // Persisted as part of the durable v3 SaveEnvelope payload.
  life: LifeStateV3T | null;
  // 03-05 (D-06) — a pending MAJOR life event surfaced as a modal AFTER the
  // matchday result, BEFORE the Hub. Durable runtime interrupt state (resumes a
  // force-quit mid-modal), like transferInbox.
  pendingLifeEvent: PendingLifeEvent | null;
  // 03-05 (D-06) — MINOR life events accumulate here for the Life-tab badge queue
  // (the sibling to transferInbox). Durable runtime state.
  lifeBadgeQueue: LifeEventView[];

  // 04-03 (PERS-02) — the current season's life beats, buffered as they fire so
  // they can be flushed to the SQLite `life_beat` table at season close (then the
  // buffer clears for the next season). Runtime-only — NOT part of the durable
  // SaveEnvelope payload (the closed-season beats live append-only in SQLite, the
  // same offload discipline as matchHistory, D-36). The `beat` ordinal is the
  // life.beatIndex at the moment the event fired (ascending within a season).
  seasonLifeBeats: { beat: number; payload: LifeEventView }[];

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
    world: WorldStateV2T;
    rngState: RngStateT;
  }) => void;

  // Season loop (01-04a wires; stub returns state unchanged for the skeleton).
  advanceMatchday: () => void;

  // 01-04b — persist the flattened world after each tick (the plain WorldStateV1
  // shape mirrored from the live worldStore; survives the save envelope).
  setWorldPersisted: (world: WorldStateV2T) => void;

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

  // 02-02 (CAR-06) — transfer-window inbox mutators. The command layer
  // (commands/transferWindow.ts) computes offers from rng.transfer and calls
  // these; the UI dispatches accept/reject/counter through the same command.
  /** Store a freshly-generated offer batch (D-01) and clear the request flag. */
  setTransferInbox: (offers: TransferOfferV2T[]) => void;
  /** Clear the inbox (window closed / all offers resolved). */
  clearTransferInbox: () => void;
  /** Move the player to a new club, writing the accepted offer into the contract. */
  acceptTransferOffer: (offer: TransferOfferV2T) => void;
  /** D-03 — flag a transfer request consumed by the next window. */
  setRequestedTransfer: (v: boolean) => void;

  // 02-03 (CAR-09) — call-up + tournament-summary mutators. The command layer
  // (commands/intlWindow.ts) computes the call-up from rng.callup and the run
  // from rng.intl/rng.cont, then calls these; the UI dispatches accept/decline.
  /** Set (or clear) the pending call-up decision (D-20). */
  setPendingCallup: (c: PendingCallup | null) => void;
  /** Store the most recent international/tournament summary for the summary screen. */
  setTournamentSummary: (s: TournamentSummaryView | null) => void;
  /** 02-04 — store (or clear) the most recent end-of-season gala card (D-27). */
  setGala: (g: GalaView | null) => void;

  // 03-05 (CONTENT-01 / D-06) — life-slice mutators. The command layer
  // (commands/lifeBeat.ts) runs the beat then writes via these; the UI dispatches
  // resolve/dismiss through the same command. Mirrors the setX/clearX convention.
  /** Replace the four-system life state (after a beat / proactive action). */
  setLife: (life: LifeStateV3T) => void;
  /** Set the pending MAJOR life-event interrupt (D-06). */
  setPendingLifeEvent: (e: PendingLifeEvent | null) => void;
  /** Clear the pending life event (after resolveLifeEvent / dismiss). */
  clearPendingLifeEvent: () => void;
  /** Append a MINOR life event to the Life-tab badge queue (D-06). */
  enqueueLifeBadge: (e: LifeEventView) => void;
  /** Pop the head of the badge queue (the player viewed it). */
  dequeueLifeBadge: () => void;
  /** Clear the entire badge queue. */
  clearLifeBadges: () => void;
  /**
   * 04-03 (PERS-02) — buffer one life beat for the current season so it flushes
   * to the SQLite `life_beat` table at season close. The `beat` ordinal defaults
   * to the live `life.beatIndex` (ascending within a season).
   */
  recordSeasonLifeBeat: (e: LifeEventView, beat?: number) => void;
  /**
   * 02-GAP (SC3 / CR-02) — record a player Ballon d'Or win in the LIVE path,
   * mirroring tickSeason's named-star ledger update: increment lifetime wins,
   * stamp the season, and extend (or reset to 1) the consecutive streak. The
   * next season's gala candidate reads this so the player is subject to the SAME
   * >3-consecutive recency penalty as NPC stars.
   */
  applyBallonDorWin: (season: number) => void;

  // 02-05 (D-35/D-36) — after a closed season's history is flushed to SQLite,
  // drop that season's player matches from the live MMKV world so the durable
  // save blob stays small across decades. The in-progress season's matches (if
  // any have started) are retained; closed seasons live only in SQLite.
  dropClosedSeasonMatches: (season: number) => void;

  // 01-04b — reset the per-season individual stats at the season boundary.
  resetSeasonStats: () => void;

  // 01-04b — advance only the in-store currentDate (after a non-season tick).
  setCurrentDate: (date: CurrentDate) => void;

  // RNG resume wiring.
  setRngState: (s: RngStateT) => void;

  // Hydration from a migrated save payload.
  rehydrateFromPayload: (payload: {
    player: PlayerV1T;
    world: WorldStateV2T;
    currentDate: CurrentDate;
    rngSeed: string;
    rngState: RngStateT;
    // 03-05 — v3 payloads carry the four-life-systems block. Optional in the
    // param type so a (forward-migrated) v2 payload that the migration stamps a
    // life block onto still type-checks; runtime always receives a life block
    // (hydrate forward-migrates v2 -> v3 before rehydrate, 003_life_v3).
    life?: LifeStateV3T;
  }) => void;

  clearAll: () => void;
}

const INITIAL_DRAFT: PlayerDraftV1T = {};

/**
 * Build the durable SaveEnvelope payload from the committed career slice, or
 * `null` when there is no committed career yet (still in the funnel). The shape
 * EXACTLY matches `SaveEnvelope.payload` so `MmkvSaveStore.write()` can stamp
 * `schemaVersion` + `checksum` and the boot loader can Zod-validate + migrate it.
 *
 * `careerLog` is an empty array in Phase 1 (the append-only career log is Phase 2
 * work); the field is present so the persisted envelope already satisfies the
 * schema and no migration is needed when the log is populated later.
 */
function buildSavePayload(s: CareerState): CareerSavePayload | null {
  if (!s.player || !s.world || !s.rngSeed || !s.rngState || !s.life) return null;
  // 03-05 — the payload now carries `life`, so MmkvSaveStore stamps schemaVersion
  // 3 (versionForPayload detects the `life` key) and the durable envelope validates
  // against SaveEnvelopeV3. A committed career ALWAYS has a seeded life block
  // (commitCareer seeds it), so a non-null player implies a non-null life.
  return {
    rngSeed: s.rngSeed,
    rngState: s.rngState,
    player: s.player,
    world: s.world,
    life: s.life,
    careerLog: [],
    currentDate: s.currentDate,
  };
}

/**
 * INFRA-01 — durable career persistence. Routes the live career save through the
 * validated/checksummed SaveEnvelope (the ONE source of truth), NOT through
 * Zustand-persist. `persistCareerSoon` schedules a debounced write (~1s, D-13) so
 * a burst of mutations during a tick coalesces to one durable write with no UI
 * hitch; `persistCareerNow` schedules then flushes + awaits durability at natural
 * breakpoints (commitCareer / advanceMatchday / AppState background) with D-14
 * backup rotation before the write.
 */
export function persistCareerSoon(): void {
  const payload = buildSavePayload(useCareerStore.getState());
  if (payload) scheduleCareerSave(payload);
}

export async function persistCareerNow(): Promise<void> {
  persistCareerSoon();
  refreshActiveSlotCard();
  await flushCareerSave();
}

/**
 * 04-05 (D-12 handoff) — refresh the ACTIVE slot's rich card in the MMKV slot
 * index from the live career slice. The slot picker renders these cards WITHOUT
 * hydrating each full save, so the live career must keep its card current at the
 * same natural breakpoints the save flushes (`persistCareerNow` — commitCareer /
 * advanceMatchday / AppState background / season close). No-op until a career is
 * committed (no player/seed yet). Fail-soft: a malformed write is swallowed (the
 * picker fails safe to empty), never crashing the matchday hot path.
 */
export function refreshActiveSlotCard(): void {
  const s = useCareerStore.getState();
  if (!s.player || !s.rngSeed) return;
  const card: SlotCardT = {
    seed: s.rngSeed,
    rawName: s.player.rawName,
    clubId: s.player.contract.clubId,
    age: STARTING_AGE + Math.max(0, s.currentDate.season - 1),
    season: s.currentDate.season,
    ovr: s.player.ovr,
    netWorth: s.life?.money.netWorth ?? 0,
    reputation: s.life?.image.reputation ?? 0,
  };
  try {
    const index = readSlotIndex();
    index.slots[activeSlot] = card;
    index.lastActive = activeSlot;
    writeSlotIndex(index);
  } catch {
    // Index write failed (corrupt prior blob / shape drift) — the picker fails
    // safe to empty; never crash the save path over a card refresh.
  }
}

/**
 * 02-05 (D-35/D-36) — the lazily-constructed SQLite history store. Held behind
 * the `HistoryStore` port; the concrete `SqliteHistoryStore` is imported lazily
 * so neither the careerStore module graph NOR any test that doesn't exercise the
 * flush pulls in the native `expo-sqlite` module at import time. Tests inject a
 * mock via `setHistoryStore`.
 */
let historyStore: HistoryStore | null = null;

/** Inject a HistoryStore (tests pass an in-memory mock; the app lazy-loads SQLite). */
export function setHistoryStore(store: HistoryStore | null): void {
  historyStore = store;
}

async function getHistoryStore(): Promise<HistoryStore> {
  if (!historyStore) {
    // Lazy import keeps the native SQLite module out of the harness/test graph.
    const { SqliteHistoryStore } = await import('@/persistence/sqliteHistoryStore');
    historyStore = new SqliteHistoryStore();
  }
  return historyStore;
}

/**
 * 02-05 (D-35/D-36) — build the closed-season record from the current career
 * slice for `closedSeason`. The player's matches are taken match-by-match from
 * the live world's matchHistory (D-35 — player's matches only); the summary
 * aggregates the season's league champions + awards + the player's stat line.
 * Pure read of the store state — does NOT mutate.
 */
export function buildClosedSeasonRecord(
  s: CareerState,
  closedSeason: number,
): ClosedSeasonRecord | null {
  if (!s.world) return null;
  const seasonMatches: MatchResultV1T[] = s.world.matchHistory.filter(
    (m) => m.season === closedSeason,
  );
  const playerMatches = seasonMatches.map((m) => ({
    week: m.week,
    fixtureId: m.fixtureId,
    line: m,
  }));

  // League champions for the closed season = the gala's per-league champions if
  // present, else empty (a season closed before the gala computed is degenerate).
  const championPerLeague: Record<string, string> = {};
  const awards: unknown[] = s.lastGala?.awards ?? [];
  // The gala already carries the season's award winners + domestic-cup champions.
  if (s.lastGala) {
    for (const [lid, champ] of Object.entries(s.lastGala.domesticCupChampions)) {
      // Record the domestic-cup champion as a per-league title line (D-13).
      championPerLeague[lid] = champ;
    }
  }

  const stats = s.playerSeasonStats;
  const avgRating =
    stats.ratings.length > 0
      ? Math.round((stats.ratings.reduce((a, b) => a + b, 0) / stats.ratings.length) * 100) / 100
      : 0;

  return {
    summary: {
      championPerLeague,
      awards,
      playerStats: {
        appearances: stats.appearances,
        goals: stats.goals,
        assists: stats.assists,
        minutes: stats.minutes,
        avgRating,
      },
    },
    playerMatches,
    transfers: [],
  };
}

/**
 * 02-05 (D-36) — flush a just-closed season's history to SQLite (append-only),
 * then drop those matches from the live MMKV world so the durable save stays
 * small. Called at the live season-close seam (advanceMatchday's EOS branch)
 * BEFORE the season stats are reset. The `careerId` namespaces a career's rows
 * in SQLite (the RNG seed is a stable per-career id). Idempotent on re-flush
 * (INSERT OR REPLACE on the summary; player matches are append-only per season).
 */
export async function flushClosedSeasonToHistory(closedSeason: number): Promise<void> {
  const s = useCareerStore.getState();
  const careerId = s.rngSeed;
  if (!careerId) return;
  const record = buildClosedSeasonRecord(s, closedSeason);
  if (!record) return;

  const store = await getHistoryStore();
  await store.appendClosedSeason(careerId, closedSeason, record);

  // 04-03 (PERS-02) — flush the closing season's buffered life beats to the
  // append-only `life_beat` SQLite table so they survive past the live-save
  // retention window for unlimited scroll-back, then clear the buffer for the
  // next season. Empty buffer = no-op (appendLifeBeats early-returns on []).
  const seasonBeats = s.seasonLifeBeats;
  if (seasonBeats.length > 0) {
    await store.appendLifeBeats(careerId, closedSeason, seasonBeats);
  }

  // Drop the now-offloaded season's matches from the live world + clear the
  // life-beat buffer + persist the smaller blob. Closed-season history now lives
  // ONLY in SQLite (D-36).
  useCareerStore.getState().dropClosedSeasonMatches(closedSeason);
  useCareerStore.setState({ seasonLifeBeats: [] });
  await persistCareerNow();
}

/**
 * 04-05 (CD-03) — purge ALL of a career's SQLite history (the single sanctioned
 * `HistoryStore.deleteCareer`) for the slot-delete flow. Routed through the same
 * lazily-loaded `getHistoryStore()` seam as the season-close flush so the UI never
 * imports the native `SqliteHistoryStore` directly (keeping `expo-sqlite` out of
 * the slot-picker module graph) and tests can inject an in-memory store via
 * `setHistoryStore`. `careerId` is the slot's RNG seed (the stable per-career id).
 */
export async function deleteCareerHistory(careerId: string): Promise<void> {
  const store = await getHistoryStore();
  await store.deleteCareer(careerId);
}

/**
 * 04-06 (PERS-02 / D-14/D-16) — read-side history seams for the History timeline.
 * Routed through the SAME lazily-loaded `getHistoryStore()` seam as the season-close
 * flush + slot-delete so the UI (HistoryTimeline) never imports the native
 * `SqliteHistoryStore` directly (keeping `expo-sqlite` out of the history-screen
 * module graph), and tests inject an in-memory store via `setHistoryStore`.
 *
 * `readCareerSeasons` is the cheap INDEX read (drives the jump-by-season affordance
 * + lazy group loading); `readCareerSeason`/`readCareerLifeBeats` are the per-season
 * group reads the timeline issues ONLY for season groups near the viewport — never
 * the whole career into one array (Pitfall 5 / T-04-06-01).
 */
export async function readCareerSeasons(careerId: string): Promise<number[]> {
  const store = await getHistoryStore();
  return store.listSeasons(careerId);
}

export async function readCareerSeason(
  careerId: string,
  season: number,
): Promise<ReadSeasonResult | null> {
  const store = await getHistoryStore();
  return store.readSeason(careerId, season);
}

export async function readCareerLifeBeats(
  careerId: string,
  season: number,
): Promise<ClosedSeasonLifeBeat[]> {
  const store = await getHistoryStore();
  return store.readLifeBeats(careerId, season);
}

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
      transferInbox: [],
      requestedTransfer: false,
      pendingCallup: null,
      lastTournamentSummary: null,
      lastGala: null,
      life: null,
      pendingLifeEvent: null,
      lifeBadgeQueue: [],
      seasonLifeBeats: [],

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
          transferInbox: [],
          requestedTransfer: false,
          pendingCallup: null,
          lastTournamentSummary: null,
          lastGala: null,
          // 03-05 (CD-04) — seed a fresh life block with the CREATION baselines
          // (NOT the migration's 50/70/0.5 placeholders). seedLifeState draws from
          // the seed's NAME-DERIVED life sub-streams (rng.mental / rng.injuryRoll),
          // which consume ZERO base-stream draws — so the resume cursor (baseState)
          // stays at exactly 3 and every golden fixture is unperturbed (Pitfall 1).
          life: seedLifeState(seed, player),
          pendingLifeEvent: null,
          lifeBadgeQueue: [],
          seasonLifeBeats: [],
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

      setTransferInbox: (offers) => set({ transferInbox: offers }),

      clearTransferInbox: () => set({ transferInbox: [] }),

      setRequestedTransfer: (v) => set({ requestedTransfer: v }),

      setPendingCallup: (c) => set({ pendingCallup: c }),

      setTournamentSummary: (s) => set({ lastTournamentSummary: s }),
      setGala: (g) => set({ lastGala: g }),

      setLife: (life) => set({ life }),
      setPendingLifeEvent: (e) => set({ pendingLifeEvent: e }),
      clearPendingLifeEvent: () => set({ pendingLifeEvent: null }),
      enqueueLifeBadge: (e) => set((s) => ({ lifeBadgeQueue: [...s.lifeBadgeQueue, e] })),
      dequeueLifeBadge: () => set((s) => ({ lifeBadgeQueue: s.lifeBadgeQueue.slice(1) })),
      clearLifeBadges: () => set({ lifeBadgeQueue: [] }),
      recordSeasonLifeBeat: (e, beat) =>
        set((s) => ({
          seasonLifeBeats: [
            ...s.seasonLifeBeats,
            { beat: beat ?? s.life?.beatIndex ?? s.seasonLifeBeats.length, payload: e },
          ],
        })),

      applyBallonDorWin: (season) =>
        set((s) => {
          if (!s.player) return s;
          const p = s.player;
          return {
            player: {
              ...p,
              ballonDorWins: p.ballonDorWins + 1,
              lastBallonDorSeason: season,
              consecutiveBallonDor:
                p.lastBallonDorSeason === season - 1 ? p.consecutiveBallonDor + 1 : 1,
            },
          };
        }),

      // 02-02 (CAR-06/CAR-07) — accept an offer: write ALL contract slots from
      // the offer and move the player to the destination club. The persisted
      // world's squad membership is the live world's concern (advanceMatchday
      // rebuilds it from the player's contract.clubId via leagueOfClub +
      // insertPlayerIntoSquad), so here we update the player's contract only —
      // the next tick re-seats the player into the destination league's squad.
      // The inbox is cleared (the window resolved) and the request flag dropped.
      acceptTransferOffer: (offer) =>
        set((s) => {
          if (!s.player) return s;
          return {
            player: {
              ...s.player,
              contract: {
                clubId: offer.clubId,
                yearsRemaining: offer.length,
                weeklyWage: offer.wage,
                signingBonus: offer.signingBonus,
                releaseClause: offer.releaseClause,
                performanceClauses: offer.performanceClauses,
              },
            },
            transferInbox: [],
            requestedTransfer: false,
          };
        }),

      // 02-05 (D-36) — drop the just-closed season's matches from the live world
      // (they now live append-only in SQLite). Keeps only the in-progress season's
      // matches in MMKV so the durable blob stays well under ~500 KB across decades.
      dropClosedSeasonMatches: (season) =>
        set((s) => {
          if (!s.world) return s;
          return {
            world: {
              ...s.world,
              matchHistory: s.world.matchHistory.filter((m) => m.season > season),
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
          // 03-05 — restore the four-life-systems block from the (v3) payload. The
          // boot path forward-migrates v2 -> v3 (003_life_v3) before this runs, so
          // `life` is always present at runtime; the `?? null` is a defensive guard.
          life: payload.life ?? null,
          // The pending-event / badge-queue interrupt state lives ON the durable
          // life-adjacent runtime slice but is NOT part of the SaveEnvelope payload
          // shape; resume lands on the Hub and any due interrupt re-fires on the
          // next beat. Reset both on rehydrate.
          pendingLifeEvent: null,
          lifeBadgeQueue: [],
          // 04-03 — the season life-beat buffer is runtime-only (the offloaded
          // closed-season beats live in SQLite). Resume lands on the Hub at the
          // persisted week; the in-progress season re-accumulates beats from there.
          seasonLifeBeats: [],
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
          transferInbox: [],
          requestedTransfer: false,
          pendingCallup: null,
          lastTournamentSummary: null,
          lastGala: null,
          life: null,
          pendingLifeEvent: null,
          lifeBadgeQueue: [],
          seasonLifeBeats: [],
        }),
    }),
    {
      name: 'career',
      storage: createJSONStorage(() => mmkvZustandStorage),
      // INFRA-01 gap-closure: Zustand-persist now persists ONLY the in-funnel
      // `playerDraft` (a pre-commit, non-career pointer that is intentionally NOT
      // part of the SaveEnvelope — see schema.ts PlayerDraftV1). The committed
      // career (player/world/rng/currentDate) is persisted EXCLUSIVELY through the
      // validated/checksummed SaveEnvelope via persistCareerSoon/persistCareerNow.
      // This eliminates the dual-instance split: `football-legend-zustand` no
      // longer holds a second, un-validated copy of the durable career save.
      partialize: (s) => ({ playerDraft: s.playerDraft }),
    },
  ),
);

// Re-export so callers can flush from outside the store (AppState background).
export { mmkvZustandStorage };
