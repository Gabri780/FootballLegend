---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 09
subsystem: persistence
tags: [persistence, save-integrity, multi-slot, checksum, gap-closure, PERS-01]
gap_closure: true
requires:
  - "MmkvSaveStore(slotId) slot-keyed store (04-03)"
  - "slotIndex.ts readSlotIndex/writeSlotIndex (04-03)"
  - "computeChecksum/canonicalize (01-05)"
  - "validateAndMigrate + D-16 active->backup->throw hydrate path (01-01b)"
provides:
  - "setCareerSaveSlot — sanctioned production setter repointing the durable writer to a slot"
  - "checksum verification on read in validateAndMigrate (D-16 corruption guard now real)"
  - "first-free-slot assignment in the new-career funnel (WR-03)"
affects:
  - "src/persistence/careerSaveWriter.ts"
  - "src/persistence/hydrate.ts"
  - "src/stores/careerStore.ts"
  - "src/stores/commands/createCareer.ts"
tech-stack:
  added: []
  patterns:
    - "Checksum verified against the PRE-migration payload (candidate.payload), not the migrated shape"
    - "Durable writer follows the active slot via a module-level store rebind"
key-files:
  created:
    - "tests/integration/slotWriteIsolation.test.ts"
    - "tests/persistence/checksumVerify.test.ts"
  modified:
    - "src/persistence/careerSaveWriter.ts"
    - "src/persistence/hydrate.ts"
    - "src/stores/careerStore.ts"
    - "src/stores/commands/createCareer.ts"
    - "src/persistence/migrations/__fixtures__/v1-save.json"
    - "src/persistence/migrations/__fixtures__/v2-save.json"
    - "src/persistence/migrations/__fixtures__/v3-save.json"
    - "tests/persistence/loadFailure.test.ts"
decisions:
  - "Golden-corpus fixtures (v1/v2/v3) carried placeholder checksums; regenerated to real computeChecksum(payload) values so checksum-on-read does not spuriously reject the corpus (Rule 3 blocking fix)"
  - "Checksum compared against candidate.payload (pre-migration) — the single trap the plan-checker flagged"
  - "Absent/non-string checksum skips the check (legacy saves not bricked)"
metrics:
  duration: "~6 min"
  tasks: 3
  files: 9
  tests: "516 passing (+19 from the 497 baseline; 11 new across 2 files plus suite growth)"
  completed: "2026-05-22"
---

# Phase 4 Plan 09: Multi-Slot Durable-Write Isolation + Checksum-on-Read Summary

Closed the two BLOCKER persistence gaps (CR-01, CR-03) flagged in 04-VERIFICATION.md against PERS-01: the durable save writer now follows the active slot (so playing slot 1/2 no longer overwrites slot 0, and a new career claims the first free slot), and the stored checksum is verified on read so a shape-preserving value corruption is caught and routed to the D-16 backup.

## What Was Built

**CR-01 — multi-slot durable-write isolation (Task 3):**
- `setCareerSaveSlot(slotId)` in `careerSaveWriter.ts` — a sanctioned production setter that repoints the module-level durable `store` to a fresh `MmkvSaveStore(slotId)`. The writer is no longer permanently bound to slot 0. The `__setCareerSaveStore` test seam is retained.
- `careerStore.setActiveSlot(slotId)` now calls `setCareerSaveSlot(slotId)` — the one-line wiring CR-01 needed so a slot pick moves the durable write path, not just the slot-index card variable.
- `createCareer` assigns the first free slot (`firstFreeSlot()` — lowest id in 0..2 absent from `readSlotIndex().slots`, else 0 when full) via `setActiveSlot` BEFORE the first `persistCareerNow`, so a new career never clobbers an existing slot-0 career (WR-03).

**CR-03 — checksum verified on read (Task 2):**
- `validateAndMigrate` (now `async`) recomputes `computeChecksum(candidate.payload)` and compares it to the stored checksum; a mismatch throws so `hydrate`'s catch falls through to the D-16 backup (then `SaveUnreadable` if the backup also fails). Both `hydrate` call sites `await` it.
- The comparison is against the PRE-migration payload (`candidate.payload`) — the stored checksum was computed over the pre-migration payload in `MmkvSaveStore.write`, so comparing against the migrated payload would spuriously reject every v1/v2 save migrated to v3. This was the single trap the plan-checker called out; it is handled.
- An absent or non-string checksum skips the check (legacy saves are not bricked).

**TDD (Task 1):** Both regression tests written RED-first against current HEAD — `slotWriteIsolation.test.ts` (A/B/C failed: writes went to slot 0) and `checksumVerify.test.ts` (E/E2 failed: corruption silently accepted; D/F/F2 green guarding the cross-version corpus). All green after Tasks 2-3.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Regenerated golden-corpus fixture checksums**
- **Found during:** Task 1 (writing Test F) / Task 2.
- **Issue:** The v1/v2/v3 golden-corpus fixtures (`migrations/__fixtures__/`) carried placeholder checksum strings (`GOLDEN_CORPUS_V1/V2/V3`), not real `computeChecksum` values. The plan assumed valid checksums. Once Task 2 verifies the checksum on read, those placeholders would NOT match `computeChecksum(payload)`, so the entire cross-version corpus (and Test F + `crossVersionGolden.test.ts`) would spuriously reject — directly contradicting the plan's must-have truth and Test F.
- **Fix:** Recomputed each fixture's checksum over its own (pre-migration) payload via the project's `computeChecksum` under jest and wrote the real values. Under jest, `expo-crypto.digestStringAsync` is a deterministic mock, so the stored value matches what verification recomputes for the same input.
- **Files modified:** `src/persistence/migrations/__fixtures__/v1-save.json`, `v2-save.json`, `v3-save.json`.
- **Commit:** `85d5190` (part of the RED test commit, since these are test fixtures).

**2. [Rule 3 - Blocking] loadFailure.test.ts valid envelope checksum**
- **Found during:** Task 2 (its verification step turned 2 loadFailure tests red).
- **Issue:** `loadFailure.test.ts` used `checksum: 'whatever'` on a VALID golden payload to exercise the D-16 active->backup fallback on payload invalidity. With checksum-on-read, the valid envelope was now rejected on the checksum before its payload validity mattered.
- **Fix:** Compute the valid envelope's checksum honestly (`await computeChecksum(goldenV1.payload)` in a `beforeAll`); the corrupt envelope keeps its placeholder (it fails on payload shape regardless). The tests' intent (payload-invalidity fallback) is preserved.
- **Files modified:** `tests/persistence/loadFailure.test.ts`.
- **Commit:** `3ea658f`.

## Verification

- `npm run typecheck` — 0 errors (validateAndMigrate async signature change propagates cleanly).
- `npm test` — 516 passing, 91 suites (full green; +19 over the 497 baseline).
- `npm run lint` — 0 errors (only pre-existing boundaries deprecation notices; no new boundary violations).
- `npm run sweep:realnames` — "OK: no real names in release bundle" (leak=0).

Task verification sub-suites all green: `checksumVerify|crossVersionGolden|loadFailure` (14/14); `slotWriteIsolation|slotIsolation|livePersistenceWiring|saveRoundTripDeterminism` (17/17).

## Commits

- `85d5190` test(04-09): failing regression tests + regenerated fixture checksums (Task 1, RED)
- `3ea658f` feat(04-09): verify checksum on read in validateAndMigrate (Task 2, CR-03)
- `dcfbe2f` feat(04-09): repoint durable writer to active slot + new-career slot assignment (Task 3, CR-01)

## Known Stubs

None. No placeholder/empty values introduced; the slot-full-on-create UX (all 3 slots occupied) intentionally falls back to slot 0 per the plan (separately tracked, out of scope).

## Threat Flags

None. All three threat-register mitigations (T-04-09-01 checksum guard, T-04-09-02 writer slot repoint, T-04-09-03 new-career slot assignment) are implemented. No new security surface introduced.

## Self-Check: PASSED

All created/modified files exist on disk; all three per-task commits (`85d5190`, `3ea658f`, `dcfbe2f`) are present in git history.
