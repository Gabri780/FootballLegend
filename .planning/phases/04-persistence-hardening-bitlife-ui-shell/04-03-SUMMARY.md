---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 03
subsystem: database
tags: [mmkv, expo-sqlite, zod, persistence, migrations, slots]

# Dependency graph
requires:
  - phase: 01-foundations-first-playable-career
    provides: "SaveStore/MmkvSaveStore + hydrate() D-16 path + SaveEnvelope/migrations + careerSaveWriter"
  - phase: 02-living-football-world
    provides: "HistoryStore port + SqliteHistoryStore append-only (season_summary/player_match/transfer_event) + flushClosedSeasonToHistory"
  - phase: 03-four-life-systems
    provides: "LifeStateV3 + life beats engine + careerStore life slice + v2->v3 migration"
provides:
  - "Slot-keyed MmkvSaveStore(slotId): per-slot save+backup isolation; slot-scoped clear()"
  - "slotIndex.ts: Zod-validated MMKV slot directory (rich-card source), fail-safe to empty"
  - "hydrateSlot(n): per-slot boot factory over the existing D-16 hydrate path"
  - "A3 one-time legacy save.active → slot 0 adoption (no orphaned careers)"
  - "HistoryStore.deleteCareer(careerId): parameterized 4-table purge in one txn"
  - "life_beat SQLite table + appendLifeBeats/readLifeBeats (Zod-on-read, fail closed)"
  - "careerStore seasonLifeBeats buffer + season-close life-beat flush (PERS-02 unlimited scroll-back)"
  - "Versioned golden-save corpus (v1/v2/v3 fixtures) + cross-version hydrate test on every PR (PERS-01 SC1)"
affects: [04-04-slot-picker, 04-05-tab-shell-boot, 04-history-view, 07-cloud-sync]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Slot selection is a CALLER concern (constructor param), keeping SaveStore byte-unchanged for the Phase-7 CloudSyncSaveStore decorator"
    - "Zod-on-read for every new on-disk surface (slot index fails SAFE to empty; life_beat fails CLOSED)"
    - "Parameterized-only SQL for deleteCareer + life_beat (?-bound, never interpolated)"
    - "Frozen versioned golden corpus + a coverage-of-all-versions CI gate as the schema-migration safety net"

key-files:
  created:
    - src/persistence/slotIndex.ts
    - src/persistence/migrations/__fixtures__/v1-save.json
    - src/persistence/migrations/__fixtures__/v2-save.json
    - src/persistence/migrations/__fixtures__/v3-save.json
    - tests/integration/slotIsolation.test.ts
    - tests/persistence/slotDelete.test.ts
    - tests/persistence/lifeBeatFlush.test.ts
    - tests/persistence/crossVersionGolden.test.ts
  modified:
    - src/persistence/mmkvSaveStore.ts
    - src/persistence/hydrate.ts
    - src/persistence/historyStore.ts
    - src/persistence/sqliteHistoryStore.ts
    - src/persistence/schema.ts
    - src/stores/careerStore.ts
    - src/stores/commands/lifeBeat.ts

key-decisions:
  - "defaultSaveStore = new MmkvSaveStore(0): slot 0 is the default/active slot, so every pre-04-03 caller (App.tsx, save-unreadable, careerSaveWriter, 5 test files) keeps working unchanged while the picker uses explicit hydrateSlot(n)."
  - "A3 = adopt (not orphan): a legacy static save.active blob is moved into slot 0 keys + indexed on the first slotIndex read; one-time, never re-runs once the index exists."
  - "Life beats persist via a runtime seasonLifeBeats buffer (filled as beats fire in lifeBeat.ts) flushed + cleared at season close — the same offload discipline as matchHistory (D-36), runtime-only off the SaveEnvelope."
  - "v3 corpus fixture frozen by hand from the v2 shape + the migration's empty life block (advanced-career values: season 3, week 12, beatIndex 9)."

patterns-established:
  - "Per-slot persistence: one MMKV instance, keys prefixed save.slot{N}.* — isolation by key, clear() scoped to the slot."
  - "Golden-corpus maintenance rule documented beside CURRENT_SCHEMA_VERSION; CI coverage gate fails if a version 1..CURRENT lacks a fixture."

requirements-completed: [PERS-01, PERS-02]

# Metrics
duration: 11min
completed: 2026-05-22
---

# Phase 4 Plan 03: Persistence Hardening (Slots + Unlimited Scroll-back) Summary

**Slot-keyed MMKV save store + Zod-validated slot index + single sanctioned deleteCareer port + life_beat SQLite table fed by a season-close flush + a frozen v1/v2/v3 golden corpus that proves cross-version load on every PR — all without fattening the Phase-7 cloud-sync ports.**

## Performance

- **Duration:** ~11 min
- **Started:** 2026-05-22T08:29:37Z
- **Completed:** 2026-05-22T08:40:47Z
- **Tasks:** 3
- **Files created:** 8 · **Files modified:** 7

## Accomplishments

- **Slot isolation (CD-03/PERS-01):** `MmkvSaveStore(slotId)` keys by `save.slot{N}.active`/`.backup`; booting slot A then slot B shows no save bleed and `clear()` is slot-scoped. `slotIndex.ts` is the picker's Zod-validated rich-card directory that fails safe to empty on any corrupt read. `hydrateSlot(n)` wires each slot through the verbatim D-16 hydrate path. A legacy single-save is adopted into slot 0 (no orphaned tester careers).
- **Slot delete + life beats (CD-03/PERS-02):** the single sanctioned `deleteCareer(careerId)` purges all four tables (`season_summary`/`player_match`/`transfer_event`/`life_beat`) for one career_id in one parameterized transaction. A new `life_beat` table (mirroring `player_match`) is fed by a season-close flush of a runtime `seasonLifeBeats` buffer, so life beats survive past the live-save retention window for unlimited scroll-back; reads pass a `LifeBeatSchema.parse` gate that fails closed.
- **Cross-version golden corpus (CD-02/PERS-01 SC1):** frozen v1/v2/v3 envelope fixtures + `crossVersionGolden.test.ts` feed each through the live `hydrate()` and assert `{ fresh: false }`, plus a coverage gate that fails CI if any version 1..CURRENT lacks a fixture. The maintenance rule is documented beside `CURRENT_SCHEMA_VERSION`.

## Task Commits

1. **Task 1: Slot-keyed MmkvSaveStore + slotIndex.ts + hydrateSlot()** - `601071c` (feat)
2. **Task 2: deleteCareer port + life_beat table + season-close flush** - `424e866` (feat)
3. **Task 3: Versioned golden-save corpus + cross-version test** - `4620601` (test)

_TDD: each task was written test-first against the existing in-memory injection seams; the failing tests drove the source implementation, then ran green._

## Files Created/Modified

- `src/persistence/mmkvSaveStore.ts` - `constructor(slotId)` + `kActive()`/`kBackup()` instance keys; slot-scoped `clear()`; `SaveStore` interface byte-unchanged.
- `src/persistence/slotIndex.ts` - MMKV slot directory: `readSlotIndex`/`writeSlotIndex` + `SlotIndexSchema`/`SlotCardSchema`; A3 legacy adoption; Zod-on-read fail-safe.
- `src/persistence/hydrate.ts` - `hydrateSlot(n)` factory; `defaultSaveStore = new MmkvSaveStore(0)`; `validateAndMigrate` + active→backup→throw preserved verbatim.
- `src/persistence/historyStore.ts` - `LifeBeatSchema`/`ClosedSeasonLifeBeat` + `deleteCareer`/`appendLifeBeats`/`readLifeBeats` on the port.
- `src/persistence/sqliteHistoryStore.ts` - `life_beat` table + `(career_id, season)` index; the three new methods, all parameterized.
- `src/persistence/schema.ts` - golden-corpus maintenance rule beside `CURRENT_SCHEMA_VERSION`.
- `src/stores/careerStore.ts` - `seasonLifeBeats` buffer + `recordSeasonLifeBeat`; life-beat flush + buffer-clear in `flushClosedSeasonToHistory`.
- `src/stores/commands/lifeBeat.ts` - records every surfaced beat into the season buffer at the live beat seam.
- `src/persistence/migrations/__fixtures__/v{1,2,3}-save.json` - frozen golden corpus.
- `tests/integration/slotIsolation.test.ts`, `tests/persistence/{slotDelete,lifeBeatFlush,crossVersionGolden}.test.ts` - the four new test files.

## Decisions Made

- **`defaultSaveStore = new MmkvSaveStore(0)`** rather than a no-arg constructor: slot 0 is the default/active slot, so every pre-04-03 caller (App.tsx boot, save-unreadable wipe, careerSaveWriter, and 5 existing test files) keeps working unchanged. The picker uses the explicit `hydrateSlot(n)`.
- **A3 = adopt, not orphan:** the legacy static `save.active` blob is moved under the slot-0 keys and indexed on the first `readSlotIndex()`; one-time and never re-runs once the index exists.
- **Life-beat persistence via a runtime `seasonLifeBeats` buffer** filled as beats fire (`lifeBeat.ts`) and flushed+cleared at season close — runtime-only, off the SaveEnvelope, mirroring the matchHistory offload (D-36).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Updated existing callers to the slot-keyed constructor**
- **Found during:** Task 1
- **Issue:** `MmkvSaveStore` now requires a `slotId`; three pre-existing tests (`saveStore.test.ts`, `saveRoundTripDeterminism.test.ts` ×2) constructed it with no args → tsc errors.
- **Fix:** passed `0` (the default/active slot) at those three sites; `defaultSaveStore` likewise uses slot 0 so App.tsx/save-unreadable/careerSaveWriter compile unchanged.
- **Files modified:** tests/persistence/saveStore.test.ts, tests/integration/saveRoundTripDeterminism.test.ts
- **Verification:** typecheck 0; those suites green.
- **Committed in:** `601071c`

**2. [Rule 3 - Blocking] Extended two existing HistoryStore mocks with the new port methods**
- **Found during:** Task 2
- **Issue:** adding `deleteCareer`/`appendLifeBeats`/`readLifeBeats` to the `HistoryStore` interface broke `closedSeasonFlush.test.ts` and `historyStore.test.ts` (their in-memory mocks no longer satisfied the interface).
- **Fix:** added the three methods to both mocks (career_id-partitioned maps).
- **Files modified:** tests/persistence/closedSeasonFlush.test.ts, tests/persistence/historyStore.test.ts
- **Verification:** typecheck 0; both suites green.
- **Committed in:** `424e866`

**3. [Rule 2 - Clarification] Port gains three additive methods, not one**
- **Found during:** Task 2
- **Issue:** the plan's acceptance criterion said "`HistoryStore` gains exactly one method (`deleteCareer`)", but the action text mandates `appendLifeBeats`/`readLifeBeats` for the life_beat flush + read-back.
- **Resolution:** `deleteCareer` is the single sanctioned *career-lifecycle* method; the two life-beat methods are the natural append-only extension the action requires (the same family as `appendClosedSeason`/`readSeason`). NO slot/cloud orchestration leaked into the port, honoring the "do not fatten the ports" intent. Documented in the port header.
- **Files modified:** src/persistence/historyStore.ts
- **Committed in:** `424e866`

---

**Total deviations:** 3 (2 blocking, 1 clarification). **Impact:** all necessary; no scope creep — the ports stayed minimal and the `SaveStore` interface is byte-unchanged.

## Issues Encountered

- A jest "worker process failed to exit gracefully" warning appears on the life-beat suites — caused by the pre-existing `persistCareerNow` ~1s debounce timer in `careerSaveWriter`, not a new leak. Tests pass; behavior matches the established pattern (other suites drain the writer in `beforeEach`).

## Known Stubs

- **slotIndex A3 adoption seeds a placeholder card** for the adopted legacy save (`rawName: ''`, `clubId: ''`, zeros). This is intentional and transient: the full rich-card refreshes on the next `persistCareerNow`/season boundary when the live career slice writes the index. The slot-picker UI that consumes these cards is a later Phase-4 plan (04-04); writing the index from the live career slice is also wired by that plan's boot path. Not blocking — this plan ships the data layer only.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **04-04/04-05 (slot picker + tab shell boot):** `hydrateSlot(n)`, `readSlotIndex`/`writeSlotIndex`, and `deleteCareer(careerId)` are the exact seams the picker + settings slot-manager will call. The picker reads cards from `slotIndex.ts` without hydrating each full save; delete calls `MmkvSaveStore(n).clear()` + `HistoryStore.deleteCareer(seed)`.
- **History view:** `readLifeBeats(careerId, season)` joins the existing `listSeasons`/`readSeason` reads for the unlimited scroll-back timeline.
- **Open handoff:** writing the slot index from the live career slice (on `persistCareerNow`/season boundary) is NOT yet wired — the index is currently written only by tests + the A3 adoption path. The slot-picker plan owns threading the live card refresh.

## Self-Check: PASSED

All 8 created files exist on disk; all 3 task commits (`601071c`, `424e866`, `4620601`) are present in git history. Full suite green: 79 suites / 460 tests, tsc 0, lint 0, sweep leak=0.

---
*Phase: 04-persistence-hardening-bitlife-ui-shell*
*Completed: 2026-05-22*
