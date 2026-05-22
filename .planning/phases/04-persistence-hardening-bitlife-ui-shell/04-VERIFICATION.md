---
phase: 04-persistence-hardening-bitlife-ui-shell
verified: 2026-05-22T12:00:00Z
status: gaps_found
score: 4/5 must-haves verified
overrides_applied: 0
gaps:
  - truth: "Player can run multiple concurrent careers in separate save slots; each slot's durable career save is independently persisted and never clobbers another slot"
    status: failed
    reason: >
      The durable career-save writer (careerSaveWriter.ts) is permanently bound to
      slot 0. `let store: SaveStore = defaultSaveStore` (line 39) where
      `defaultSaveStore = new MmkvSaveStore(DEFAULT_SLOT)` and `DEFAULT_SLOT = 0`
      (hydrate.ts:76,89). The only mechanism that could redirect it is
      `__setCareerSaveStore`, which is declared export-only and is never called
      from any production source file. `setActiveSlot(slotId)` in careerStore.ts
      (lines 47-49) sets only the module-level `activeSlot` variable, which is
      consumed solely by `refreshActiveSlotCard` to key the MMKV slot-index card.
      It does NOT call `__setCareerSaveStore`. Therefore: picking slot 1 in
      SlotPicker.onPickSlot -> setActiveSlot(1) -> hydrateSlot(1) loads slot 1's
      career into memory, but every subsequent `persistCareerNow()` /
      `scheduleCareerSave()` / `flushCareerSave()` writes the SaveEnvelope to
      `save.slot0.active`. Playing slot 1 silently overwrites slot 0's durable
      save. The slot-index card for slot 1 looks correct, but the underlying
      envelope at slot 1 is never advanced and slot 0 is clobbered.
      Additionally, the new-career funnel path never calls `setActiveSlot`, so a
      freshly committed career also defaults to slot 0 (WR-03 compounds this:
      two new careers collide in slot 0).
    artifacts:
      - path: "src/persistence/careerSaveWriter.ts"
        issue: "line 39: `let store: SaveStore = defaultSaveStore` — module-level, permanently slot 0; `__setCareerSaveStore` (line 42) is test-only and never called in production"
      - path: "src/stores/careerStore.ts"
        issue: "setActiveSlot (lines 47-49) updates only `activeSlot`; does not redirect careerSaveWriter.store"
      - path: "src/ui/screens/slots/SlotPicker.tsx"
        issue: "onPickSlot (line 74) calls setActiveSlot(slotId) but this does not wire the durable write path to that slot"
    missing:
      - "In `setActiveSlot`, after setting `activeSlot`, call `__setCareerSaveStore(new MmkvSaveStore(slotId))` (or rename __setCareerSaveStore to a sanctioned production name such as setCareerSaveSlot and call it here)"
      - "In the new-career funnel commit path, assign a slot (first free from readSlotIndex()) and call setActiveSlot + the writer redirect BEFORE the first persistCareerNow call"
      - "Add a slotIsolation test that drives the full write path (setActiveSlot -> persistCareerNow -> read back MMKV key) to prove durable writes land in the correct slot, not just that MmkvSaveStore keys are isolated"
  - truth: "Checksum computed on write is verified on read — corruption of a value-level field is detected before the save is accepted as valid"
    status: failed
    reason: >
      MmkvSaveStore.write() and writeBackup() both compute and store a checksum
      (mmkvSaveStore.ts:54,68). However validateAndMigrate in hydrate.ts (lines
      19-38) passes the checksum field straight through to SaveEnvelope.parse
      where the schema only requires `checksum: z.string()` (a presence check, not
      a value check). The checksum is never recomputed from the payload and
      compared against the stored value. A corruption that preserves the JSON
      shape — a flipped digit in netWorth, a mangled clubId string, a truncated-
      but-still-parseable blob — passes hydration as a valid save and the D-16
      backup path never engages. The architecture comment in careerSaveWriter.ts
      and schema.ts claims checksum integrity; that claim is false.
    artifacts:
      - path: "src/persistence/hydrate.ts"
        issue: "validateAndMigrate (lines 19-38) does not call computeChecksum; stored checksum passes Zod.string() with no equality check"
      - path: "src/persistence/mmkvSaveStore.ts"
        issue: "computeChecksum called only on write (lines 54,68); never called on read"
    missing:
      - "In validateAndMigrate, after parsing the envelope, recompute the checksum from the payload and compare: `const actual = await computeChecksum(migrated.payload); if (actual !== stored) throw new Error('checksum mismatch');`"
      - "validateAndMigrate would need to become async (it already runs inside the async hydrate function, so this is a local signature change)"
  - truth: "History jump-to-season scrollToIndex is guarded against an index that has not yet been measured by FlashList"
    status: failed
    reason: >
      HistoryTimeline.tsx line 215 calls `listRef.current?.scrollToIndex({ index:
      headerIndex, animated: false })` with no try/catch and no
      onScrollToIndexFailed guard. The row may exist in the data array but not yet
      be measured by FlashList (which renders only a window). On a long career,
      jumping to an early season forces async loads of many groups; the scroll fires
      once headerIndex is found, but FlashList can throw or silently no-op when the
      target index is outside the rendered window. Separately, loadGroupsUpTo has
      a correctness gap: setLoadedCount is only reached at the end of a successful
      pass, so two overlapping calls (initial-load effect + a fast jump) can both
      start from the same loadedCount and append duplicate groups (duplicate header/
      summary React keys -> React key collision warning on low-end devices).
    artifacts:
      - path: "src/ui/screens/history/HistoryTimeline.tsx"
        issue: "line 215: scrollToIndex called without try/catch or guard; lines 155-196 loadGroupsUpTo race with stale loadedCount capture"
    missing:
      - "Wrap the scrollToIndex call in a try/catch; on catch, leave pendingJump set so it retries on the next `rows` change"
      - "Guard loadGroupsUpTo against concurrent calls (e.g. a loadingRef = useRef(false) guard or functional setState so two calls cannot both read the same loadedCount and append duplicate groups)"
deferred: []
human_verification:
  - test: "Physical low-end Android device SC5 verification"
    expected: "The build runs at >=50fps menu/scroll and <=3s cold start on a Galaxy A14-tier device (or equivalent physical low-end Android, not an emulator)"
    why_human: "The emulator proxy recorded cold start 2525ms and 4.39% janky frames (SC5 PARTIAL per D-18), but software-rendered emulators do not model the thermal throttling and IO constraints of physical low-end hardware. Cannot verify programmatically."
---

# Phase 4: Persistence Hardening & BitLife UI Shell Verification Report

**Phase Goal:** The game takes its shippable shape: BitLife-style menus, virtualized history, multiple save slots that survive updates, accessibility, and validated smoothness on a real low-end Android device.
**Verified:** 2026-05-22T12:00:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths (Roadmap Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC1 | Player can run multiple concurrent careers in separate save slots; a save written by v1.0 still loads cleanly in a build with a newer schemaVersion (golden-test corpus passes on every PR) | FAILED (BLOCKER) | Cross-version corpus passes (507/507 tests green). MMKV key isolation proven by slotIsolation.test.ts. BUT: careerSaveWriter.ts:39 `let store = defaultSaveStore` (slot 0) is never redirected on slot pick; `setActiveSlot` does not call `__setCareerSaveStore`; playing slot 1 writes to slot 0. Write-path slot isolation is broken. |
| SC2 | Player can scroll back through every past event, season, decision and match summary in a virtualized list that stays smooth past hundreds of seasons | VERIFIED | HistoryTimeline.tsx uses FlashList with paged SQLite load (PAGE_SIZE groups), sticky season headers, jump-by-season affordance. readLifeBeats/readSeason return Zod-validated rows. paged-load regression in tests/persistence/historyPaging.test.ts. NOTE: scrollToIndex lacks a crash guard (WARNING, not a scrollback failure). |
| SC3 | The entire UI is text + icons + menus (no avatars, no 2D/3D characters) and any common task is reachable in ≤3 menu taps from the hub | VERIFIED | navigation.tsx wraps 5 per-tab native stacks with createBottomTabNavigator. No avatar components exist. tabShell.test.tsx asserts <=3-tap reachability. AppTabBar, PersistentHeader, all screens use text + icons only. |
| SC4 | Player can enable large-text mode and complete a full session using screen-reader labels on every interactive element | VERIFIED | tests/ui/a11yLabels.test.tsx passes (composite labels on header/slot card/feed entry). maxFontSizeMultiplier={1.5} on chrome text. Live TalkBack full-session pass on Pixel_4 emulator documented in 04-08-SUMMARY.md with zero unlabeled clickable nodes. eslint-plugin-react-native-a11y gate active. |
| SC5 | The build runs smoothly (cold start <=3s, >=50fps menu/scroll, no major-event jank) on the agreed low-end Android validation device | PARTIAL (device-pending) | Emulator proxy: cold start 2525ms (under 3s budget), 4.39% janky frames on Carrera feed scroll. Explicitly flagged PARTIAL per D-18 — a true >=50fps verdict requires a physical Galaxy A14-tier device. This is the known/expected PARTIAL per the phase plan. |

**Score:** 4/5 truths verified (SC1 FAILED — BLOCKER; SC5 partial/device-pending per D-18 is not a failure per the phase contract)

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/persistence/mmkvSaveStore.ts` | Slot-keyed MmkvSaveStore(slotId) | VERIFIED | constructor(slotId), kActive()/kBackup() instance keys, slot-scoped clear(). SaveStore interface byte-unchanged. |
| `src/persistence/slotIndex.ts` | MMKV slot directory, Zod-validated | VERIFIED | readSlotIndex/writeSlotIndex, SlotIndexSchema, A3 legacy adoption, fail-safe to empty. |
| `src/persistence/hydrate.ts` | hydrateSlot(n) per-slot factory | VERIFIED | hydrateSlot(n) exists; defaultSaveStore = MmkvSaveStore(0); validateAndMigrate + active->backup->throw preserved verbatim. |
| `src/persistence/careerSaveWriter.ts` | Durable write path slot-aware | STUB/BROKEN | Writer holds `let store = defaultSaveStore` (slot 0 permanently). `__setCareerSaveStore` exists only as a test seam, never called from production. setActiveSlot does not redirect this store. |
| `src/persistence/migrations/__fixtures__/v3-save.json` | Frozen v3 golden corpus fixture | VERIFIED | Exists under migrations/__fixtures__/. crossVersionGolden.test.ts feeds v1/v2/v3 through live hydrate() and asserts { fresh: false } for each. 9/9 corpus tests pass. |
| `tests/integration/slotIsolation.test.ts` | Slot isolation proof | PARTIAL | Proves MMKV key isolation (9 tests). Does NOT test the write path: no test drives setActiveSlot -> persistCareerNow -> reads which MMKV key was written. The critical path is untested. |
| `src/ui/navigation.tsx` | 5-tab bottom shell with createBottomTabNavigator | VERIFIED | createBottomTabNavigator present; 5 per-tab native stacks; tabShell.test.tsx green. |
| `src/ui/shell/AppTabBar.tsx` | Custom tab bar with theme colors | VERIFIED | Uses useTheme(), IconButton, accessibilityRole="tab", t() captions. |
| `src/ui/shell/PersistentHeader.tsx` | 4-value header + D-07 animation | VERIFIED | useSharedValue + withTiming + useAnimatedStyle present; composite accessibilityLabel; displayName() routing. |
| `src/ui/shell/InterruptLayer.tsx` | Blocking interrupt modal layer | VERIFIED | Mounts over any tab when interrupt pending; BackHandler.tsx returns true during interrupt. interruptBackButton.test.tsx green. |
| `src/ui/screens/slots/SlotPicker.tsx` | Boot-entry slot picker | VERIFIED (read path only) | Reads slotIndex, renders SlotCard entries, calls hydrateSlot(n) on pick. Write path broken (CR-01). |
| `src/ui/screens/carrera/CarreraFeed.tsx` | FlashList feed + AVANZAR | VERIFIED | FlashList import present; pinned AVANZAR footer; FeedEntry memoized; Reanimated slide-in animation. |
| `src/ui/screens/history/HistoryTimeline.tsx` | Virtualized history + jump-to-season | VERIFIED (with WARNING) | FlashList, paged SQLite, sticky headers, jumpToSeason. scrollToIndex at line 215 lacks crash guard (CR-02). |
| `tests/ui/a11yLabels.test.tsx` | Composite-label coherence test | VERIFIED | Exists; 10/10 a11y tests pass; asserts ONE composite label per composite control. |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `careerStore.setActiveSlot` | `careerSaveWriter.store` | redirect on slot pick | NOT_WIRED | setActiveSlot sets only `activeSlot`; never calls __setCareerSaveStore; writer stays on slot 0 |
| `SlotPicker.onPickSlot` | `hydrateSlot(n)` | slot pick hydrates correct slot | WIRED | Line 75: `const result = await hydrateSlot(slotId)` |
| `SlotPicker.onPickSlot` | durable write to slot N | via setActiveSlot + writer redirect | NOT_WIRED | setActiveSlot called but writer not redirected |
| `src/ui/navigation.tsx` | `@react-navigation/bottom-tabs` | createBottomTabNavigator | WIRED | Confirmed present in navigation.tsx |
| `src/ui/shell/BackHandler.tsx` | `src/ui/shell/InterruptLayer.tsx` | hardwareBackPress returns true during interrupt | WIRED | interruptBackButton.test.tsx passes both cases |
| `src/ui/shell/PersistentHeader.tsx` | `react-native-reanimated` | useAnimatedStyle / useSharedValue / withTiming | WIRED | All three Reanimated primitives present in PersistentHeader.tsx |
| `src/ui/screens/carrera/CarreraFeed.tsx` | `@shopify/flash-list` | FlashList virtualized feed | WIRED | FlashList import verified |
| `src/persistence/hydrate.ts` | `src/persistence/mmkvSaveStore.ts` | hydrateSlot(n) -> new MmkvSaveStore(n) | WIRED | hydrateSlot(n) returns hydrate(new MmkvSaveStore(slotId)) |
| `src/persistence/historyStore.ts` | `src/persistence/sqliteHistoryStore.ts` | deleteCareer(careerId) | WIRED | deleteCareer implemented; parameterized DELETE across all 4 tables in one transaction |

---

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `HistoryTimeline.tsx` | `groups` (season groups) | `readCareerSeason` / `readLifeBeats` via SqliteHistoryStore | Yes — SQLite rows via Zod-validated reads | FLOWING |
| `CarreraFeed.tsx` | `feed` entries | `useCareerStore((s) => s.feed)` | Yes — Zustand store fed by advanceMatchday command | FLOWING |
| `PersistentHeader.tsx` | net €, reputation | `useCareerStore((s) => s.life?.money.netWorth)` etc. | Yes — live store state | FLOWING |
| `SlotPicker.tsx` | slot cards | `readSlotIndex()` MMKV synchronous read | Yes — MMKV slot index written by refreshActiveSlotCard | FLOWING |

---

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full test suite | `npm test` | 507/507 tests pass, 89 suites | PASS |
| Slot isolation (MMKV keys only) | `npm test -- --testPathPattern=slotIsolation` | 9/9 pass | PASS |
| Cross-version golden corpus | `npm test -- --testPathPattern=crossVersionGolden` | 3/3 fixtures load (v1/v2/v3) | PASS |
| Write path slot routing | Not tested | No test drives setActiveSlot + persistCareerNow + reads actual MMKV key | FAIL |
| Checksum verification on read | Code trace | computeChecksum never called in validateAndMigrate | FAIL |
| scrollToIndex crash guard | Code trace | try/catch absent at HistoryTimeline.tsx:215 | FAIL |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| PERS-01 | 04-03, 04-05 | Multiple save slots; saves survive schema updates | BLOCKED | Cross-version loading verified. Slot isolation on MMKV key level verified. BUT write path (careerSaveWriter) permanently bound to slot 0 — the durable save does not route to the active slot. Slot isolation is broken on the write path. |
| PERS-02 | 04-03, 04-06 | Career history view renders virtualized unlimited scroll-back | VERIFIED | FlashList-based HistoryTimeline with paged SQLite, life_beat table flushed at season close, historyPaging.test.ts passes. |
| UI-01 | 04-01, 04-04, 04-05 | Text + icons + menus, <=3-tap reachability | VERIFIED | 5-tab shell, no avatar components, tabShell.test.tsx asserts reachability. |
| UI-02 | 04-02, 04-08 | Large-text mode + screen-reader labels | VERIFIED | a11yLabels.test.tsx passes, maxFontSizeMultiplier={1.5} on chrome text, TalkBack full-session documented. |
| UI-03 | 04-08 | Low-end Android smoothness | PARTIAL (device-pending per D-18) | Emulator proxy: cold start 2525ms, 4.39% janky frames. Physical device >=50fps verdict pending. Per the phase contract, this is PARTIAL not FAILED. |

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/persistence/careerSaveWriter.ts` | 39 | `let store: SaveStore = defaultSaveStore` — permanent slot-0 binding | BLOCKER | Playing any slot other than 0 silently overwrites slot 0's durable save (CR-01) |
| `src/persistence/hydrate.ts` | 19-38 | Checksum stored but never verified on read | BLOCKER | Any value-level corruption that preserves JSON shape passes as a valid save; D-16 backup path never engages for corrupted-value saves (CR-03) |
| `src/ui/screens/history/HistoryTimeline.tsx` | 215 | `scrollToIndex` without try/catch or guard | BLOCKER | Realistic crash path on long careers + jump-to-early-season on low-end Android (CR-02) |
| `src/ui/screens/carrera/CarreraFeed.tsx` | 129-134 | Ref mutation in render body (`seenIds.current = ...` during render) | WARNING | React purity violation; under StrictMode or concurrent re-render, freshly-advanced entries never animate (WR-01) |
| `src/ui/screens/slots/SlotCard.tsx` | 110 | `formatEuro` called with raw negative net worth | WARNING | Displays `€-2500000` for in-debt careers instead of formatted negative (WR-02) |
| `src/stores/careerStore.ts` | 404-426, 44 | `refreshActiveSlotCard` writes to `activeSlot` which defaults to 0 for new careers | WARNING | New-career funnel never sets activeSlot; card and durable save both land in slot 0, clobbering any prior slot-0 career on new-career commit (WR-03 compounds CR-01) |

---

### Human Verification Required

#### 1. Physical Low-End Android Device SC5 Check

**Test:** Install the latest dev-client APK on a physical Galaxy A14-tier (or equivalent) Android device. Run: (a) cold start timing via `adb shell am start -W`, (b) scroll the Carrera feed for 30 seconds and capture `adb shell dumpsys gfxinfo` for janky-frame count, (c) jump to an early season in the History timeline on a career with >=3 seasons.
**Expected:** Cold start <=3s; janky frames <10% (targeting >=50fps); no crash or freeze on the history jump.
**Why human:** Software-rendered emulators do not model thermal throttling or the IO bottleneck of eMMC storage on budget devices. The emulator proxy recorded 2525ms cold start and 4.39% jank but these numbers are not representative of physical low-end hardware. D-18 explicitly requires a physical device verdict. Cannot verify programmatically.

---

## Gaps Summary

Three gaps are blocking the phase goal on the write path and integrity path.

**Root cause 1 — CR-01 (BLOCKER): Multi-slot write isolation not wired.**
The persistence DATA layer correctly isolates slots (MmkvSaveStore keys by slotId, slotIsolation.test.ts passes). But the APPLICATION write path (careerSaveWriter.ts) is permanently bound to slot 0 and no production code ever redirects it. `setActiveSlot` in careerStore.ts does not call `__setCareerSaveStore`. The fix is a one-line addition to `setActiveSlot` plus renaming/promoting `__setCareerSaveStore` from a test seam to a production function, and wiring the new-career funnel to assign a slot before the first persist. This is the phase's headline feature (PERS-01 multi-slot isolation) and it does not work for slots 1 and 2 in production.

**Root cause 2 — CR-03 (BLOCKER): Checksum written but never verified.**
The checksum is computed on every write but is treated as a schema field (z.string() presence check only) on every read. Value-level corruption passes hydration silently. The fix is to call `computeChecksum(migrated.payload)` in `validateAndMigrate` and compare it to the stored checksum before accepting the payload.

**Root cause 3 — CR-02 (BLOCKER): scrollToIndex crash path unguarded.**
`HistoryTimeline.tsx:215` calls `scrollToIndex` unconditionally. On a long career and an early-season jump, the target row may not yet be in FlashList's render window, which can throw. The fix is a try/catch that retains `pendingJump` on failure so it retries on the next `rows` change.

All three fixes are localized (3-10 lines each) and do not require architectural changes.

---

_Verified: 2026-05-22T12:00:00Z_
_Verifier: Claude (gsd-verifier)_
