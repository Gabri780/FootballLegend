---
phase: 04-persistence-hardening-bitlife-ui-shell
reviewed: 2026-05-22T00:00:00Z
depth: standard
files_reviewed: 41
files_reviewed_list:
  - App.tsx
  - src/persistence/historyStore.ts
  - src/persistence/hydrate.ts
  - src/persistence/mmkvSaveStore.ts
  - src/persistence/schema.ts
  - src/persistence/slotIndex.ts
  - src/persistence/sqliteHistoryStore.ts
  - src/persistence/careerSaveWriter.ts
  - src/platform/navigationRef.ts
  - src/stores/careerStore.ts
  - src/stores/commands/lifeBeat.ts
  - src/stores/worldStore.ts
  - src/ui/navigation.tsx
  - src/ui/primitives/Bar.tsx
  - src/ui/primitives/Button.tsx
  - src/ui/primitives/Card.tsx
  - src/ui/primitives/Glyph.tsx
  - src/ui/primitives/IconButton.tsx
  - src/ui/primitives/ListRow.tsx
  - src/ui/primitives/Pill.tsx
  - src/ui/primitives/Screen.tsx
  - src/ui/primitives/Text.tsx
  - src/ui/screens/carrera/CarreraFeed.tsx
  - src/ui/screens/carrera/FeedEntry.tsx
  - src/ui/screens/history/HistoryTimeline.tsx
  - src/ui/screens/history/SeasonDrillDown.tsx
  - src/ui/screens/history/SeasonGroupHeader.tsx
  - src/ui/screens/history/SeasonSummaryCard.tsx
  - src/ui/screens/slots/SlotCard.tsx
  - src/ui/screens/slots/SlotPicker.tsx
  - src/ui/screens/system/settings.tsx
  - src/ui/screens/system/save-unreadable.tsx
  - src/ui/screens/world/CopasView.tsx
  - src/ui/screens/world/EquipoMundo.tsx
  - src/ui/screens/world/LigaView.tsx
  - src/ui/screens/world/PalmaresView.tsx
  - src/ui/screens/world/PalmaresYearBlock.tsx
  - src/ui/screens/world/SeleccionView.tsx
  - src/ui/screens/world/worldReadModel.ts
  - src/ui/shell/AppTabBar.tsx
  - src/ui/shell/BackHandler.tsx
  - src/ui/shell/InterruptLayer.tsx
  - src/ui/shell/interruptState.ts
  - src/ui/shell/PersistentHeader.tsx
  - src/ui/theme/ThemeContext.tsx
  - src/ui/theme/tokens.ts
findings:
  critical: 3
  warning: 7
  info: 4
  total: 14
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-05-22
**Depth:** standard
**Files Reviewed:** 41 (plus careerSaveWriter.ts, contentProvider.ts, scales.ts, calendar.ts pulled in for cross-reference)
**Status:** issues_found

## Summary

This phase adds multi-slot persistence, a bottom-tab shell, FlashList feeds/timelines, theme context, and the world/palmarés views. The persistence layer is generally disciplined (parameterized SQL, Zod-on-read, append-only history, fail-safe slot index) and the legal dual-name routing through `displayName()` is consistently applied at every world/history render site I checked.

However, the headline feature of this phase — **multi-slot save isolation — is broken on the write path.** The durable career save writer (`careerSaveWriter`) is permanently bound to slot 0, while `setActiveSlot()` only redirects the lightweight slot-index card. Picking slot 1 or 2 and playing silently overwrites slot 0's durable save. This is a data-loss BLOCKER that directly contradicts the phase's PERS-01 / D-11 / D-12 slot-isolation goal. Two further BLOCKERs concern a `FlashList scrollToIndex` crash path in the history jump affordance and the checksum being computed-but-never-verified (it provides no corruption detection despite the architecture claiming it does).

The structural pre-pass block was not provided, so all findings below are narrative.

## Critical Issues

### CR-01: Multi-slot save isolation is broken — live career always writes to slot 0

**File:** `src/persistence/careerSaveWriter.ts:39`, `src/stores/careerStore.ts:44-49`, `src/ui/screens/slots/SlotPicker.tsx:70-82`

**Issue:** The durable career save writer holds a module-level `let store: SaveStore = defaultSaveStore;` where `defaultSaveStore = new MmkvSaveStore(DEFAULT_SLOT)` and `DEFAULT_SLOT = 0` (`hydrate.ts:76,89`). `flushCareerSave` / `scheduleCareerSave` write through this store. The only way to repoint it is the test-only seam `__setCareerSaveStore`, which no production code calls.

`setActiveSlot(slotId)` (careerStore.ts:47) sets a separate module variable `activeSlot` that is consumed ONLY by `refreshActiveSlotCard` to key the slot-index card (careerStore.ts:419). It does NOT redirect `careerSaveWriter`.

Consequence: when the user picks slot 1 in `SlotPicker.onPickSlot` → `setActiveSlot(1)` → `hydrateSlot(1)` → `rehydrateFromPayload`, the slot-1 career loads into the store, but every subsequent `persistCareerNow()` writes the validated `SaveEnvelope` to `save.slot0.active` (slot 0). Playing slot 1 silently overwrites slot 0's durable save. The slot-index card for slot 1 updates (so the picker looks correct), but the underlying envelope at slot 1 is never advanced and slot 0 is clobbered. This is the precise cross-contamination Pitfall 3 / T-04-03-02 claim to prevent.

**Fix:** Make the live save writer slot-aware. Repoint the writer when the active slot changes — e.g. in `setActiveSlot`:
```ts
import { __setCareerSaveStore } from '@/persistence/careerSaveWriter';
import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';

export function setActiveSlot(slotId: number): void {
  activeSlot = slotId;
  __setCareerSaveStore(new MmkvSaveStore(slotId)); // route durable writes to this slot
}
```
(Rename `__setCareerSaveStore` to a non-test name, or add a sanctioned `setCareerSaveSlot(slotId)` in careerSaveWriter that constructs the store.) Also confirm the funnel-commit / new-career path calls `setActiveSlot` for the chosen new slot before the first persist — currently a new career has no slot assigned and defaults to 0, so two new careers would also collide.

### CR-02: History jump-to-season can crash on `scrollToIndex` for an out-of-window index

**File:** `src/ui/screens/history/HistoryTimeline.tsx:211-218, 232-241`

**Issue:** `jumpToSeason` calls `loadGroupsUpTo(targetIdx + 1)` then sets `pendingJump`. The scroll effect runs whenever `rows` changes and does `listRef.current?.scrollToIndex({ index: headerIndex, animated: false })` once a header for that season exists in `rows`. The group reads are async (`await readCareerSeason` per group). On a long career, jumping to an early season triggers many sequential awaits; the effect re-runs on every intermediate `setGroups`, and `findIndex` will match the target header only after ALL intervening groups have loaded. Until then `headerIndex` is `-1` and is correctly skipped — but once it matches, the row exists in the data array yet may not be measured/rendered by FlashList. `FlashList.scrollToIndex` to an index that is far outside the currently-rendered window can throw or no-op silently depending on FlashList v2 internals, and there is no `onScrollToIndexFailed`-style guard. Combined with `animated:false` immediately after a large data-set mutation, this is a realistic crash/jank path on low-end Android — exactly the target device.

Separately, `loadGroupsUpTo` has a correctness gap: it bails with `if (next <= loadedCount) return;` but `setLoadedCount(next)` is only reached at the end of a successful pass. Because `loadGroupsUpTo` is recreated on every `loadedCount`/`seasonsDesc` change and the in-flight async pass captures a stale `loadedCount`, two overlapping calls (initial-load effect + a fast jump) can both start from the same `loadedCount` and append the same groups twice, producing duplicate season blocks (duplicate `header`/`summary` keys → React key collisions).

**Fix:** Guard the scroll and serialize loads:
```ts
// guard the jump scroll
if (headerIndex >= 0) {
  try {
    listRef.current?.scrollToIndex({ index: headerIndex, animated: false });
  } catch { /* index not yet measured — retry on next rows change */ }
  setPendingJump(null);
}
```
For the double-append, track loading with a ref guard (`const loadingRef = useRef(false)`) or compute the next window from a functional setState so concurrent calls cannot both read the same `loadedCount`. De-duplicate appended groups by season before `setGroups`.

### CR-03: Save checksum is written but never verified — no corruption detection

**File:** `src/persistence/hydrate.ts:19-38`, `src/persistence/mmkvSaveStore.ts:51-72`, `src/persistence/checksum.ts`

**Issue:** `MmkvSaveStore.write` computes `checksum: await computeChecksum(payload)` and stores it in the envelope. The architecture (careerSaveWriter.ts header comment, schema.ts) treats this as the integrity guarantee for the durable save. But `validateAndMigrate` (hydrate.ts) only Zod-parses the envelope; it passes `checksum` straight through to `SaveEnvelope.parse` where the schema requires merely `checksum: z.string()`. The stored checksum is never recomputed from the payload and compared. Therefore any on-disk corruption that leaves the JSON shape valid (a flipped digit in `netWorth`, a mangled `clubId` string, a truncated-then-still-parseable blob) passes hydration as a "valid" save and the D-16 backup path never engages. The checksum is dead weight — it provides exactly zero of the corruption resilience the phase claims (PITFALLS #5, "never silently overwrites or strips a broken save" is undermined because a value-corrupted save is not even detected as broken).

**Fix:** Verify the checksum in `validateAndMigrate` BEFORE accepting the payload, so a mismatch throws and falls through to the backup:
```ts
const expected = (raw as { checksum?: unknown }).checksum;
if (typeof expected === 'string') {
  const actual = await computeChecksum(candidate.payload);
  if (actual !== expected) throw new Error('checksum mismatch');
}
```
Note `validateAndMigrate` would need to become async (it already runs inside the async `hydrate`). If the checksum is genuinely not meant to guard anything, remove it from the schema and the architecture docs rather than implying protection that does not exist.

## Warnings

### WR-01: `CarreraFeed` mutates a ref during render (animation diff is fragile)

**File:** `src/ui/screens/carrera/CarreraFeed.tsx:129-134`

**Issue:** `prevSeen = seenIds.current; newIds = new Set(feed.filter(...)); seenIds.current = new Set(feed.map(...))` all run in the render body. Mutating a ref during render is a React purity violation: under StrictMode double-render (dev) or any concurrent re-render, the second pass sees `seenIds.current` already updated to the full set, so `newIds` becomes empty and freshly-advanced entries never animate. It also means any unrelated re-render between two Advances (e.g. a theme toggle, a `lifeBadgeQueue` change) marks all current entries "seen", suppressing the intended slide-in on the next real Advance.

**Fix:** Move the diff into a `useEffect`/`useMemo` keyed on `feed`, or compute `newIds` with `useMemo` and commit `seenIds.current` inside an effect that runs after render:
```ts
const newIds = useMemo(
  () => new Set(feed.filter((e) => !seenIds.current.has(e.id)).map((e) => e.id)),
  [feed],
);
useEffect(() => { seenIds.current = new Set(feed.map((e) => e.id)); }, [feed]);
```

### WR-02: `formatEuro` renders negative slot-card net worth unabbreviated/ugly

**File:** `src/ui/screens/slots/SlotCard.tsx:110`, `src/domain/economy/scales.ts:52-60`

**Issue:** `formatEuro` only abbreviates when `amount >= 1_000` / `>= 1_000_000`; negatives fall through to `€${Math.round(amount)}`, so a slot with net worth -2,500,000 displays as `€-2500000` on the card. `PersistentHeader` works around this by passing `Math.abs(netWorth)` and wrapping in a `netNegative` i18n string (PersistentHeader.tsx:110-112), but `SlotCard` passes the raw signed value with no such handling. Inconsistent and visually broken for an in-debt career.

**Fix:** Either make `formatEuro` handle negatives (`const sign = amount < 0 ? '-' : ''; ... return ${sign}€${...}` over `Math.abs(amount)`), or have `SlotCard` mirror the header's negative formatting via the `netNegative` key.

### WR-03: `refreshActiveSlotCard` writes the slot card under `activeSlot`, which is stale for a brand-new career

**File:** `src/stores/careerStore.ts:404-426, 44`

**Issue:** `activeSlot` defaults to 0 and is only set by `SlotPicker.onPickSlot`. The "New career" funnel path (`App.tsx` → `setMode('funnel')`) never calls `setActiveSlot`, so a freshly committed career refreshes its card into slot 0 and (per CR-01) also writes its durable save to slot 0. If slot 0 already holds another career, the new career's card overwrites slot 0's index entry while CR-01 overwrites slot 0's save — silent loss of an existing career when starting a new one. This compounds CR-01 but is independently a slot-routing defect.

**Fix:** Assign and `setActiveSlot()` to the first free slot id at new-career commit (compute from `readSlotIndex()` in the funnel-commit/`createCareer` path), before the first `persistCareerNow`.

### WR-04: `SlotPicker` delete reads index from a stale source vs. the memoized `entries`

**File:** `src/ui/screens/slots/SlotPicker.tsx:84-97`

**Issue:** `onConfirmDelete` correctly re-reads `readSlotIndex()` into `next` and writes back. But `deleteCareerHistory(card.seed)` uses the seed from the captured `deleteTarget.card`. For a legacy-adopted slot 0 (`adoptLegacySaveIfPresent` seeds `rawName: ''` and `seed` from the envelope, or the literal `'legacy'` when the blob is unparseable), the SQLite `careerId` was never that synthetic seed, so `deleteCareer('legacy')` deletes nothing while the MMKV save + index entry are removed. Orphan SQLite rows accumulate. Low severity (history is keyed by real seed) but it means delete is not a complete purge for adopted/legacy careers.

**Fix:** Guard against the synthetic seed (skip `deleteCareerHistory` when `seed === 'legacy'` or `rawName === ''`), or backfill the real seed into the slot card on first post-adoption persist (the card refresh already runs, so ensure it overwrites the placeholder seed).

### WR-05: `InterruptLayer` background fill is not guaranteed opaque to touches on all paths

**File:** `src/ui/shell/InterruptLayer.tsx:30-39`

**Issue:** The layer relies on `pointerEvents="auto"` + an opaque `backgroundColor` to block the tabs beneath (D-08 blocking guarantee). `pointerEvents="auto"` on the container does NOT itself swallow touches that miss its children — RN only blocks touches that land on a view with a background and no transparent gaps. The child here is `<CallUpScreen />` or `<LifeEventModal />`, which render their own `Screen` (a `SafeAreaView`). On a device where the safe-area insets leave the top/bottom strip of `StyleSheet.absoluteFill` covered only by the layer's `bgInk` fill (not the child), taps there fall through only if the fill view does not capture them. The fill view does have a background so it should capture, but there is no explicit `onStartShouldSetResponder`/touch sink and no test asserting a tab press beneath the layer is a no-op. Given this is the load-bearing "no big decision can be silently dismissed" contract, the guarantee is asserted by comment, not by construction.

**Fix:** Add an explicit touch sink (e.g. a full-bleed `Pressable` with `onPress={() => {}}` behind the decision screen, or `pointerEvents="box-only"` semantics) and an integration test that mounts the shell with `pendingLifeEvent` set and asserts a tab `onPress` does not navigate.

### WR-06: `hydrate` fresh-vs-backup ordering can resurrect a deleted-then-recreated save edge

**File:** `src/persistence/hydrate.ts:49-68`

**Issue:** When `read()` returns null, hydrate checks the backup before declaring `fresh:true` (to survive a crash between `rotateBackup` and `write`). But `MmkvSaveStore.clear()` (SlotPicker/Settings delete) removes BOTH active and backup, so that case is fine. However the boot path `hydrateFromSave(defaultSaveStore)` reads slot 0's active; if slot 0 was the clobbered slot from CR-01, the backup may hold a DIFFERENT career's prior envelope (the rotated previous active). On a crash-recovery read, hydrate would load a stale/foreign career into slot 0 with no version/career-id check that the backup belongs to the same career. There is no `careerId`/seed equality check between active and backup before falling back. This is mostly downstream of CR-01, but the backup-fallback should not blindly trust that the backup is the same career.

**Fix:** After CR-01 is fixed (per-slot stores already isolate this largely), additionally stamp/compare the `rngSeed` between active and backup in the fallback branch so a backup from a different career is rejected as "no usable backup" rather than silently loaded.

### WR-07: `runLifeBeatCommand` double-records the first major interrupt as both modal and season beat, but extras as badges only

**File:** `src/stores/commands/lifeBeat.ts:176-191`

**Issue:** When `beat.interrupts.length > 0`, the loop `for (const major of beat.interrupts)` records EVERY major to `recordSeasonLifeBeat` (good for history), but only `interrupts[0]` becomes the pending modal and `interrupts.slice(1)` are enqueued as badges. If a single beat produces two majors, the second major is surfaced as a *badge* (minor-style, no choices) rather than a blocking interrupt — its choice effects are silently dropped (the badge view carries no `choices`/`effects`). A major life event that should force a decision is downgraded to a non-interactive notification, losing player agency and the effect application. For minor events the same beat also re-records them (line 187-191) which is correct.

**Fix:** Queue subsequent majors as pending interrupts (a small FIFO of `PendingLifeEvent`s drained as each resolves) rather than as badges, so no major decision is dropped. At minimum, document that a beat yields at most one major (and assert it in `runLifeBeat`).

## Info

### IN-01: `careerStore.advanceMatchday` is a no-op `set((s) => s)` placeholder

**File:** `src/stores/careerStore.ts:801-804`

**Issue:** The store-level `advanceMatchday` only flushes MMKV and returns state unchanged; the real tick lives in `commands/advanceMatchday`. The dead `set((s) => s)` triggers a needless store notification (every subscriber re-evaluates). Harmless but misleading next to the command of the same name.

**Fix:** Drop the `set((s) => s)` or remove the store method if the command fully owns the tick.

### IN-02: `worldReadModel.buildPalmares` casts `world.seasonAwards as AwardV2T[]` redundantly

**File:** `src/ui/screens/world/worldReadModel.ts:85`

**Issue:** `seasonAwards` is already typed `AwardV2T[]` via `WorldStateV2T`; the `as AwardV2T[]` cast is dead and slightly obscures that the value is validated. Minor.

**Fix:** Remove the cast.

### IN-03: `CopasView` and `worldReadModel` duplicate the `asTournament` narrowing helper

**File:** `src/ui/screens/world/CopasView.tsx:15-22`, `src/ui/screens/world/worldReadModel.ts:33-41`

**Issue:** Two near-identical `asTournament` functions exist (CopasView's omits the empty-champion guard that worldReadModel's includes). Divergent copies of the same narrowing risk drifting; the champion-empty check should be consistent.

**Fix:** Export `asTournament` once from `worldReadModel.ts` and import it in `CopasView`.

### IN-04: `PalmaresYearBlock` memo comparator can miss a winners-set change of equal length

**File:** `src/ui/screens/world/PalmaresYearBlock.tsx:68-71`

**Issue:** The `React.memo` comparator returns equal when `season` matches AND `winners.length` matches. Palmarés is documented as immutable per closed season, so this is safe today, but if a season's winners are ever replaced with a different equal-length set (e.g. re-resolution after a migration), the card would not re-render. Defensive only.

**Fix:** Compare by a stable content key (e.g. join of `w.key`) or rely on `season` alone given the immutability invariant.

---

_Reviewed: 2026-05-22_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
