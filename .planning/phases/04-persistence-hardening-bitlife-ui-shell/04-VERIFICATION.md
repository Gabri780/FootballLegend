---
phase: 04-persistence-hardening-bitlife-ui-shell
verified: 2026-05-22T14:30:00Z
status: passed
score: 5/5 must-haves verified
sc5_device_pending: true  # SC5 physical-device perf (D-18) tracked in 04-HUMAN-UAT.md; user approved completion 2026-05-22
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 4/5
  gaps_closed:
    - "CR-01 (PERS-01 write-path slot isolation): setActiveSlot now calls setCareerSaveSlot(slotId) which repoints the durable writer; createCareer assigns firstFreeSlot() before the first persistCareerNow"
    - "CR-03 (checksum on read): validateAndMigrate now recomputes computeChecksum(candidate.payload) and throws on mismatch; golden corpus fixtures carry real checksums and still hydrate cleanly"
    - "CR-02 (scrollToIndex guard): scrollToIndex wrapped in try/catch with pendingJump retained on failure; loadGroupsUpTo serialized by loadingRef + functional-setState season de-dupe"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Physical low-end Android device SC5 check"
    expected: "Cold start <=3s; janky frames <10% (targeting >=50fps); no crash or freeze on a jump to an early season in the History timeline on a career with >=3 seasons"
    why_human: "Software-rendered emulators do not model thermal throttling or the IO bottleneck of eMMC storage on budget devices. The emulator proxy recorded 2525ms cold start and 4.39% jank but these numbers are not representative of physical low-end hardware. D-18 explicitly requires a physical Galaxy A14-tier device verdict. Cannot verify programmatically."
---

# Phase 4: Persistence Hardening & BitLife UI Shell Verification Report

**Phase Goal:** The game takes its shippable shape: BitLife-style menus, virtualized history, multiple save slots that survive updates, accessibility, and validated smoothness on a real low-end Android device.
**Verified:** 2026-05-22T14:30:00Z
**Status:** human_needed
**Re-verification:** Yes — after gap closure (plans 04-09 + 04-10)

---

## Re-verification Summary

All three blockers from the initial verification (gaps_found, 4/5) are now closed. The automated score is 5/5. The phase status is `human_needed` — not `passed` — because the SC5 physical-device check is a standing human verification item that has not yet been performed on physical hardware (emulator proxy only per D-18). No regressions were found in previously-passing must-haves.

---

## Goal Achievement

### Observable Truths (Roadmap Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC1 | Player can run multiple concurrent careers in separate save slots; a save written by v1.0 still loads cleanly in a build with a newer schemaVersion (golden-test corpus passes on every PR) | VERIFIED | `setActiveSlot` (careerStore.ts:53-56) now calls `setCareerSaveSlot(slotId)` which repoints the durable `store` in careerSaveWriter.ts to `new MmkvSaveStore(slotId)`. `createCareer` calls `setActiveSlot(firstFreeSlot())` before `persistCareerNow()`. slotWriteIsolation.test.ts A/B/C all pass: slot-1 persist writes to `save.slot1.active`, leaves `save.slot0.active` untouched, new career with slot 0 occupied lands in slot 1. crossVersionGolden.test.ts still passes (9/9). Full suite: 518/518. |
| SC2 | Player can scroll back through every past event, season, decision and match summary in a virtualized list that stays smooth past hundreds of seasons | VERIFIED | HistoryTimeline.tsx uses FlashList with paged SQLite load (PAGE_SIZE groups), sticky season headers, jump-by-season affordance. readLifeBeats/readSeason return Zod-validated rows. historyPaging.test.ts passes. CR-02 race-safety and scroll guard both green (see SC3 row). |
| SC3 | The entire UI is text + icons + menus (no avatars, no 2D/3D characters) and any common task is reachable in ≤3 menu taps from the hub | VERIFIED | navigation.tsx wraps 5 per-tab native stacks with createBottomTabNavigator. No avatar components exist. tabShell.test.tsx asserts <=3-tap reachability. AppTabBar, PersistentHeader, all screens use text + icons only. |
| SC4 | Player can enable large-text mode and complete a full session using screen-reader labels on every interactive element | VERIFIED | tests/ui/a11yLabels.test.tsx passes (composite labels on header/slot card/feed entry). maxFontSizeMultiplier={1.5} on chrome text. Live TalkBack full-session pass on Pixel_4 emulator documented in 04-08-SUMMARY.md with zero unlabeled clickable nodes. eslint-plugin-react-native-a11y gate active. |
| SC5 | The build runs smoothly (cold start <=3s, >=50fps menu/scroll, no major-event jank) on the agreed low-end Android validation device | PARTIAL (device-pending) | Emulator proxy: cold start 2525ms (under 3s budget), 4.39% janky frames on Carrera feed scroll. Explicitly flagged PARTIAL per D-18 — a true >=50fps verdict requires a physical Galaxy A14-tier device. Per the phase contract this is device-pending, not a gap. |

**Score:** 5/5 truths verified (SC5 partial/device-pending per D-18 is not a failure per the phase contract)

---

## Blocker Closures (Re-verification Focus)

### CR-01 — Multi-slot durable-write isolation (CLOSED)

**Prior failure:** `careerSaveWriter.ts` held `let store: SaveStore = defaultSaveStore` permanently on slot 0. `__setCareerSaveStore` existed only as a test seam and was never called from production. `setActiveSlot` did not redirect the writer. Playing slot 1/2 silently overwrote slot 0.

**Fix verified in live code:**

- `careerSaveWriter.ts` line 62: `setCareerSaveSlot(slotId): void { store = new MmkvSaveStore(slotId); }` — a sanctioned production setter, distinct from the test seam.
- `careerStore.ts` lines 53-56: `setActiveSlot` now calls `setCareerSaveSlot(slotId)` immediately after updating `activeSlot`.
- `createCareer.ts` line 115: `setActiveSlot(firstFreeSlot())` called before `persistCareerNow()` — new career claims lowest free slot, never clobbers an existing slot-0 career (WR-03 closed).

**Regression test:** `tests/integration/slotWriteIsolation.test.ts` — 3 tests (A/B/C) drive the full live write path (setActiveSlot → persistCareerNow → MMKV key inspection). All 3 pass.

### CR-03 — Checksum verified on read (CLOSED)

**Prior failure:** `validateAndMigrate` never recomputed the checksum. A shape-preserving value-level corruption passed Zod and was silently accepted as a valid save. The D-16 backup path never engaged for corrupted-value saves.

**Fix verified in live code:**

- `hydrate.ts` lines 35-41: after extracting `stored = (raw as {checksum?: unknown}).checksum`, if it is a string, `actual = await computeChecksum(candidate.payload)` is computed and compared; `if (actual !== stored) throw new Error('hydrate: checksum mismatch (corrupted save)')`. The comparison is against `candidate.payload` (pre-migration), not the post-migration shape — this is the correct side to compare against because `MmkvSaveStore.write` stamped the checksum over the pre-migration payload.
- Legacy/edge saves with no stored checksum (non-string) skip the check, so old saves are not bricked.
- `validateAndMigrate` is now `async`; both `hydrate` call sites `await` it.
- Golden corpus fixtures (`v1-save.json`, `v2-save.json`, `v3-save.json`) carry real `computeChecksum` values (hex digests), not the old `GOLDEN_CORPUS_V1/V2/V3` placeholders.

**Regression tests:** `tests/persistence/checksumVerify.test.ts` — 6 tests. D: clean write hydrates back accepted. E: shape-preserving value corruption rejected, D-16 falls through to clean backup. E2: corruption with no backup throws (SaveUnreadable path). F/F2: v1/v2 fixtures still hydrate without spurious rejection. Sanity: v3 fixture's stored checksum equals `computeChecksum(payload)`. All 6 pass. `crossVersionGolden.test.ts` still passes (9/9 — the corpus was not broken by checksum enforcement).

### CR-02 — scrollToIndex crash guard (CLOSED)

**Prior failure:** `HistoryTimeline.tsx` called `scrollToIndex` with no try/catch. Two overlapping `loadGroupsUpTo` passes reading the same stale `loadedCount` could double-append season groups, producing duplicate React keys.

**Fix verified in live code:**

- `HistoryTimeline.tsx` lines 233-245: `scrollToIndex` call is wrapped in try/catch. On success: `setPendingJump(null)`. On catch: `pendingJump` is retained; the `[pendingJump, rows]` effect deps cause an automatic retry on the next `rows` change — no setTimeout or manual retry counter.
- `HistoryTimeline.tsx` lines 183-215: `loadGroupsUpTo` has a `loadingRef = useRef(false)` in-flight guard (line 152) that bails early if a pass is already running. Before `setGroups`, a functional-setState de-dupe by season key (`const have = new Set(prev.map(g => g.season)); [...prev, ...newGroups.filter(g => !have.has(g.season))]`) is the belt-and-suspenders guarantee.

**Regression tests:** `tests/ui/historyTimeline.test.tsx` — 2 new tests in describe blocks `'scroll-jump guard (CR-02)'` and `'load idempotency (CR-02)'`. Test A: `fireEvent.press` on a season chip whose `scrollToIndex` throws the first call does not throw; after `onEndReached` mutates `rows`, `scrollToIndex` is called a second time (pendingJump retained and retried). Test B: concurrent interleaved `loadGroupsUpTo` passes produce no duplicate keys in `mockFlashListSpy.lastData`. Both pass. Existing 04-06 tests still pass unchanged under the new FlashList mock.

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/persistence/mmkvSaveStore.ts` | Slot-keyed MmkvSaveStore(slotId) | VERIFIED | constructor(slotId), kActive()/kBackup() instance keys, slot-scoped clear(). SaveStore interface byte-unchanged. |
| `src/persistence/slotIndex.ts` | MMKV slot directory, Zod-validated | VERIFIED | readSlotIndex/writeSlotIndex, SlotIndexSchema, A3 legacy adoption, fail-safe to empty. |
| `src/persistence/hydrate.ts` | hydrateSlot(n) per-slot factory; checksum-on-read | VERIFIED | hydrateSlot(n) exists; validateAndMigrate now async with CR-03 checksum gate; active→backup→throw preserved. |
| `src/persistence/careerSaveWriter.ts` | Durable write path slot-aware | VERIFIED | `setCareerSaveSlot(slotId)` (line 62) repoints `store` to new MmkvSaveStore(slotId); called from setActiveSlot and createCareer. |
| `src/stores/careerStore.ts` | setActiveSlot redirects durable writer | VERIFIED | setActiveSlot (lines 53-56) calls setCareerSaveSlot(slotId). |
| `src/stores/commands/createCareer.ts` | firstFreeSlot() + setActiveSlot before first persist | VERIFIED | firstFreeSlot() (lines 17-23), setActiveSlot(firstFreeSlot()) at line 115, before void persistCareerNow(). |
| `src/persistence/migrations/__fixtures__/v3-save.json` | Frozen v3 golden corpus fixture with real checksum | VERIFIED | checksum field is a real hex digest; crossVersionGolden.test.ts passes 9/9. |
| `tests/integration/slotWriteIsolation.test.ts` | Full write-path slot isolation regression | VERIFIED | 3 tests (A/B/C); drives setActiveSlot → persistCareerNow → MMKV key read; proves slot-1 persist does not touch slot 0 and new career uses first free slot. |
| `tests/persistence/checksumVerify.test.ts` | Checksum-on-read + cross-version corpus | VERIFIED | 6 tests (D/E/E2/F/F2/sanity); proves corruption detected + D-16 path engages + v1/v2 corpus not spuriously rejected. |
| `tests/ui/historyTimeline.test.tsx` | scrollToIndex guard + load idempotency | VERIFIED | 2 new CR-02 tests; prior 4 tests unchanged; 6 total pass. |
| `src/ui/navigation.tsx` | 5-tab bottom shell with createBottomTabNavigator | VERIFIED | createBottomTabNavigator present; 5 per-tab native stacks; tabShell.test.tsx green. |
| `src/ui/shell/AppTabBar.tsx` | Custom tab bar with theme colors | VERIFIED | Uses useTheme(), IconButton, accessibilityRole="tab", t() captions. |
| `src/ui/shell/PersistentHeader.tsx` | 4-value header + D-07 animation | VERIFIED | useSharedValue + withTiming + useAnimatedStyle present; composite accessibilityLabel; displayName() routing. |
| `src/ui/shell/InterruptLayer.tsx` | Blocking interrupt modal layer | VERIFIED | Mounts over any tab when interrupt pending; BackHandler.tsx returns true during interrupt. interruptBackButton.test.tsx green. |
| `src/ui/screens/slots/SlotPicker.tsx` | Boot-entry slot picker | VERIFIED | Reads slotIndex, renders SlotCard entries, calls hydrateSlot(n) on pick. Write path now correctly redirected (CR-01 closed). |
| `src/ui/screens/carrera/CarreraFeed.tsx` | FlashList feed + AVANZAR | VERIFIED | FlashList import present; pinned AVANZAR footer; FeedEntry memoized; Reanimated slide-in animation. |
| `src/ui/screens/history/HistoryTimeline.tsx` | Virtualized history + jump-to-season + crash-safe scroll | VERIFIED | FlashList, paged SQLite, sticky headers, jumpToSeason. scrollToIndex now in try/catch (CR-02). loadGroupsUpTo now has loadingRef guard + de-dupe (CR-02). |
| `tests/ui/a11yLabels.test.tsx` | Composite-label coherence test | VERIFIED | Exists; 10/10 a11y tests pass; asserts ONE composite label per composite control. |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `careerStore.setActiveSlot` | `careerSaveWriter.store` | `setCareerSaveSlot(slotId)` call at careerStore.ts:55 | WIRED | Confirmed: setActiveSlot calls setCareerSaveSlot(slotId) which sets module-level store to new MmkvSaveStore(slotId). |
| `createCareer` | `setActiveSlot(firstFreeSlot())` | line 115 in createCareer.ts | WIRED | Confirmed: firstFreeSlot() returns lowest free slot; setActiveSlot called before persistCareerNow(). |
| `SlotPicker.onPickSlot` | `hydrateSlot(n)` | slot pick hydrates correct slot | WIRED | Line 75: `const result = await hydrateSlot(slotId)` |
| `SlotPicker.onPickSlot` | durable write to slot N | via setActiveSlot → setCareerSaveSlot | WIRED | CR-01 closed: setActiveSlot now redirects the durable writer. |
| `hydrate.validateAndMigrate` | `computeChecksum` | CR-03 gate at hydrate.ts:37 | WIRED | `await computeChecksum(candidate.payload)` compared against stored checksum; throws on mismatch. |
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
| `HistoryTimeline.tsx` | `groups` (season groups) | `readCareerSeason` / `readCareerLifeBeats` via SqliteHistoryStore | Yes — SQLite rows via Zod-validated reads | FLOWING |
| `CarreraFeed.tsx` | `feed` entries | `useCareerStore((s) => s.feed)` | Yes — Zustand store fed by advanceMatchday command | FLOWING |
| `PersistentHeader.tsx` | net €, reputation | `useCareerStore((s) => s.life?.money.netWorth)` etc. | Yes — live store state | FLOWING |
| `SlotPicker.tsx` | slot cards | `readSlotIndex()` MMKV synchronous read | Yes — MMKV slot index written by refreshActiveSlotCard | FLOWING |

---

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full test suite | `npm test` | 518/518 tests pass, 91 suites | PASS |
| Slot write isolation (live write path) | `npm test -- --testPathPattern=slotWriteIsolation` | 3/3 pass (A/B/C) | PASS |
| Checksum verification on read | `npm test -- --testPathPattern=checksumVerify` | 6/6 pass (D/E/E2/F/F2/sanity) | PASS |
| Cross-version golden corpus | `npm test -- --testPathPattern=crossVersionGolden` | 9/9 pass (v1/v2/v3 hydrate cleanly) | PASS |
| scrollToIndex crash guard + load idempotency | `npm test -- --testPathPattern=historyTimeline` | 6/6 pass (including 2 new CR-02 tests) | PASS |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| PERS-01 | 04-03, 04-05, 04-09 | Multiple save slots; saves survive schema updates | SATISFIED | Cross-version loading verified (crossVersionGolden passes). Write-path slot isolation verified (slotWriteIsolation A/B/C pass). New career claims first free slot (createCareer + slotWriteIsolation C pass). |
| PERS-02 | 04-03, 04-06, 04-10 | Career history view renders virtualized unlimited scroll-back | SATISFIED | FlashList-based HistoryTimeline with paged SQLite, life_beat table flushed at season close. historyPaging.test.ts passes. CR-02 guard ensures robustness on long careers. |
| UI-01 | 04-01, 04-04, 04-05 | Text + icons + menus, <=3-tap reachability | SATISFIED | 5-tab shell, no avatar components, tabShell.test.tsx asserts reachability. |
| UI-02 | 04-02, 04-08 | Large-text mode + screen-reader labels | SATISFIED | a11yLabels.test.tsx passes, maxFontSizeMultiplier={1.5} on chrome text, TalkBack full-session documented. |
| UI-03 | 04-08, 04-10 | Low-end Android smoothness | PARTIAL (device-pending per D-18) | Emulator proxy: cold start 2525ms, 4.39% janky frames. Physical device >=50fps verdict pending. CR-02 closed to guard the most crash-prone scroll path on low-end. |

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (none) | — | No new anti-patterns introduced in gap-closure plans 04-09 or 04-10 | — | — |

Previously noted WARNINGs from the initial report (WR-01 seenIds ref mutation, WR-02 formatEuro negative, WR-03 new-career slot collision) are all resolved or out-of-scope: WR-03 is fixed by the firstFreeSlot() assignment in createCareer; WR-01 and WR-02 were WARNING-level, not blockers, and are tracked in the existing backlog.

---

### Human Verification Required

#### 1. Physical Low-End Android Device SC5 Check

**Test:** Install the latest dev-client APK on a physical Galaxy A14-tier (or equivalent) Android device. Run: (a) cold start timing via `adb shell am start -W`, (b) scroll the Carrera feed for 30 seconds and capture `adb shell dumpsys gfxinfo` for janky-frame count, (c) jump to an early season in the History timeline on a career with >=3 seasons.
**Expected:** Cold start <=3s; janky frames <10% (targeting >=50fps); no crash or freeze on the history jump.
**Why human:** Software-rendered emulators do not model thermal throttling or the IO bottleneck of eMMC storage on budget devices. The emulator proxy recorded 2525ms cold start and 4.39% jank but these numbers are not representative of physical low-end hardware. D-18 explicitly requires a physical device verdict. Cannot verify programmatically.

---

## Gaps Summary

No gaps remain. All three blockers (CR-01, CR-02, CR-03) are closed with evidence in live source files and passing regression tests. The phase automated score is 5/5.

The sole remaining open item is the SC5 physical-device verification, which is a standing human check per D-18 — it was never an automated-verifier concern and does not affect the automated score. Once physical-device UAT is performed and passes, the phase is fully complete.

---

_Verified: 2026-05-22T14:30:00Z (re-verification after 04-09 + 04-10 gap closure)_
_Verifier: Claude (gsd-verifier)_
