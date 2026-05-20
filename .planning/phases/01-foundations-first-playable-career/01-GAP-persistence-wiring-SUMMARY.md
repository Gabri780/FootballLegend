---
phase: 01-foundations-first-playable-career
plan: GAP-persistence-wiring
subsystem: persistence
tags: [mmkv, zod, save-envelope, zustand, debounce, backup-rotation, infra-01]

requires:
  - phase: 01-foundations-first-playable-career
    provides: SaveEnvelope schema + MmkvSaveStore + hydrate (D-16) + careerStore + advanceMatchday RNG resume
provides:
  - INFRA-01 wired end-to-end in the live app — the running game reads AND writes the SAME Zod-checksummed SaveEnvelope
  - careerSaveWriter — the single durable career-save path (D-13 debounce + D-14 backup rotation)
  - Live boot rehydration (hydrateFromSave → rehydrateFromPayload) now actually fires on-device
  - D-16 corruption→backup→SaveUnreadable reachable from the real boot path
affects: [Phase 2 PERS (v1→v2 migration, SQLite split), Phase 7 CloudSyncSaveStore]

tech-stack:
  added: []
  patterns:
    - "Async durable-write seam: an explicit debounced subscriber (careerSaveWriter) serializes the persistable store slice → MmkvSaveStore.write() so the validated/checksummed envelope is the single source of truth (vs. routing sync Zustand-persist through an async store)."
    - "Zustand-persist partialize: persist ONLY pre-commit/non-durable slices (playerDraft); durable state goes through the validated envelope."

key-files:
  created:
    - src/persistence/careerSaveWriter.ts
    - tests/integration/livePersistenceWiring.test.ts
  modified:
    - src/stores/careerStore.ts
    - src/stores/commands/createCareer.ts
    - src/stores/commands/advanceMatchday.ts
    - src/stores/commands/renewContract.ts
    - src/stores/persistence.ts
    - App.tsx
    - tests/integration/saveRoundTripDeterminism.test.ts

key-decisions:
  - "Chose Option B (explicit debounced subscriber → MmkvSaveStore.write) over routing Zustand-persist storage through MmkvSaveStore — write() is async (expo-crypto checksum) and StateStorage.setItem is sync; D-14 rotation has no Zustand-persist hook."
  - "Zustand-persist partialized to ONLY playerDraft; football-legend-zustand is no longer a second silent career save."
  - "The user-player's world.squads copy validating as NpcPlayerV1 (drops weeklyWage) is the accepted persisted contract; the canonical Player is payload.player and is re-inserted on the next tick."

patterns-established:
  - "persistCareerSoon (debounce ~1s) / persistCareerNow (schedule + flush + await) as the durable-write API for the career."

requirements-completed: [INFRA-01]

duration: ~75min
completed: 2026-05-20
---

# Phase 1 Gap-Closure: Persistence Wiring (INFRA-01) Summary

**Unified the live app's durable career save onto the single Zod-checksummed `SaveEnvelope` — the running game now reads AND writes the same validated/migrated/backup-rotating envelope, making INFRA-01's schema validation, forward migration, D-14 backup rotation, and D-16 corruption recovery live on-device instead of test-only dead code.**

## The Gap

Two disconnected MMKV instances persisted the career independently:

- The live `careerStore` persisted raw JSON to **`football-legend-zustand`** via Zustand-persist (`mmkvZustandStorage`). This was the ONLY path the running app wrote to. No Zod validation, no migration, no backup.
- `hydrateFromSave()` at boot read the validated/checksummed/backup-rotating envelope from **`football-legend-save`** (`MmkvSaveStore` + `hydrate.ts`) — which **nothing in `src/` ever wrote to** (only tests did).

Net effect on a real device: `hydrateFromSave()` always returned `{fresh:true}` (the `football-legend-save` instance was empty), so `rehydrateFromPayload` was never reached, and the Zod validation / migration / checksum / D-14 / D-16 machinery was dead. Restart survival worked only by accident through Zustand-persist, with zero validation or migration. Logged in `deferred-items.md`; the verifier flagged it in `01-VERIFICATION.md` (SC3 PARTIAL, INFRA-01 "built but not invoked on the live write path").

## What Changed — Before / After of the boot + write path

### Write path

| | Before | After |
|---|--------|-------|
| Trigger | `createCareer` / `advanceMatchday` / `renewContract` call `mmkvZustandStorage.flush()` | same call sites call `persistCareerNow()` |
| Storage | Zustand-persist → raw JSON → `football-legend-zustand` (no validation) | `careerSaveWriter` builds the `SaveEnvelope.payload` from the committed slice → `MmkvSaveStore.write()` → `football-legend-save` (Zod-shaped, `schemaVersion` + SHA-256 `checksum`) |
| Backup (D-14) | none on the live path | `rotateBackup()` runs before every durable write |
| Debounce (D-13) | ~1s on the Zustand storage | ~1s in `careerSaveWriter` (`scheduleCareerSave`); `flushCareerSave` flushes + awaits durability at natural breakpoints |
| `football-legend-zustand` | full career (silent second save) | ONLY the in-funnel `playerDraft` (persist `partialize`d) |

### Boot path

| | Before | After |
|---|--------|-------|
| `hydrateFromSave()` | reads `football-legend-save` — always empty on device → `{fresh:true}` | reads `football-legend-save` — **now populated by the live writer** → `{fresh:false, payload}` on a resumed career |
| `rehydrateFromPayload` | never reached in production | fires with the Zod-validated, forward-migrated payload (incl. `rngState`) |
| Migrations | dead code | run on every resumed load (`validateAndMigrate`) |
| D-16 (corrupt active → backup → SaveUnreadable) | unreachable from real boot | reachable: a corrupt active envelope falls back to the live D-14-rotated backup; both bad → `SaveUnreadableScreen` |
| Background flush (App.tsx) | `mmkvZustandStorage.flush()` only | `flushCareerSave()` (durable envelope) + `mmkvZustandStorage.flush()` (draft) |

## Why Option B (explicit subscriber), not Option A (route persist through MmkvSaveStore)

`MmkvSaveStore.write()` is **async** (`computeChecksum` uses `expo-crypto`'s async digest) and rotates the backup; Zustand-persist's `StateStorage.setItem` is **synchronous** with no async or natural-breakpoint hook. Routing persist through it would force swallowing/fire-and-forgetting the async write and the checksum, and there is no clean place to do D-14 rotation. An explicit `careerSaveWriter` that (a) builds the exact `SaveEnvelope.payload`, (b) `rotateBackup()`s, then (c) `await`s the checksummed write — behind the same ~1s debounce — is the cleaner, fully-validated path. It also keeps `eslint-plugin-boundaries` layering intact: the writer (persistence layer) takes the payload from the store layer; it never imports `stores`/`ui`.

## RNG resume contract

Unchanged and intact. `advanceMatchday` still does `Rng.fromSnapshot(rngState)` → tick → `setRngState(rng.snapshot())`; the snapshot is part of `SaveEnvelope.payload.rngState` and round-trips byte-identically through the live write → `hydrateFromSave` → rehydrate (asserted in the new test). `relaunchRoundTrip` and `saveRoundTripDeterminism` still pass.

## Tests

- **`tests/integration/livePersistenceWiring.test.ts` (NEW, 3 cases):**
  - `writes the validated envelope on the live path and rehydrates identical state` — drives `advanceMatchday` (the live `persistCareerNow` → envelope), reads the real schema-valid envelope back, simulates process death (`clearAll`), boots via the exact App.tsx path (`hydrateFromSave()` → `rehydrateFromPayload`), and asserts the durable slice (player + table + matchHistory + calendar + currentDate + rngSeed + rngState) is byte-identical, including `Rng.fromSnapshot` resume.
  - `a corrupt active envelope falls back to the live-rotated backup (D-16)` — proves D-14 rotation produced a real backup on the live path and that a corrupted active envelope hydrates from it.
  - `persistCareerSoon debounces and the writer flushes a durable envelope` — exercises the D-13 debounce + flush.
- **`tests/integration/saveRoundTripDeterminism.test.ts` (UPDATED):** drains the live writer (`flushCareerSave`) and clears the shared `football-legend-save` store before its manual `MmkvSaveStore` round-trip — necessary because `advanceMatchday` now writes that same instance.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Latent bug surfaced] User-player squad copy is NPC-shaped on the durable round-trip**
- **Found during:** writing `livePersistenceWiring.test.ts` (the first full-`world` slice comparison)
- **Issue:** the user-player inserted into `world.squads` carries a full `PlayerV1` contract (`weeklyWage`), but `SaveEnvelope` validates squad members against `NpcPlayerV1`, whose contract has no `weeklyWage` — so Zod strips it on parse, making the squad copy lossy.
- **Resolution:** this is the *accepted* persisted contract, not a regression — the frozen `career-golden-snapshot.json` fixture already encodes it (the golden test parses `toPersistedWorld(...)` through `SaveEnvelope`). The canonical Player record is `payload.player` (fully preserved, byte-identical), and `ensureLiveWorld` re-inserts the player into the live squad on the next tick. Fixing it by excluding the player from persisted squads would break the golden fixture for no functional gain. Documented; the new test asserts the **durable determinism slice** (player + table + matchHistory + calendar + date + rng) round-trips byte-identically rather than the cosmetic squad copy.

**2. [Rule 3 - Blocking] Cross-test contamination on the shared save store**
- **Found during:** full suite run (`saveRoundTripDeterminism` failed after the wiring change)
- **Issue:** `advanceMatchday` now writes `football-legend-save`; that test manually round-trips the same instance, so the live fire-and-forget write raced its manual write.
- **Fix:** added `flushCareerSave()` + `defaultSaveStore.clear()` in the test's `beforeEach` and drained the writer before each manual round-trip. No `src/` behavior change.

## Quality Gate

- `tsc --noEmit` — exit 0
- `eslint src/ App.tsx --max-warnings 0` — exit 0 (only the pre-existing `boundaries` plugin deprecation notices, non-blocking)
- `jest` — **89 passed / 89** (was 86; +3 new)
- `sweep:realnames` — "OK: no real names in release bundle." exit 0
- `harness:smoke` (5 years) — "OK: 5 years, 5 rows written." exit 0

## Commits

- `48c4bbd` fix(INFRA-01): route live career save through validated SaveEnvelope
- `7049c3e` test(INFRA-01): cover live careerStore<->SaveEnvelope wiring end-to-end

## Self-Check: PASSED

- FOUND: src/persistence/careerSaveWriter.ts
- FOUND: tests/integration/livePersistenceWiring.test.ts
- FOUND: commit 48c4bbd
- FOUND: commit 7049c3e
