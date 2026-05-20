---
phase: 01-foundations-first-playable-career
plan: 05
subsystem: testing
tags: [harness, determinism, golden-test, prando, csv, ci, sc5, balance-sim]

requires:
  - phase: 01-04a
    provides: createWorld / tickSeason (avgAgeTopLeague summary) / tickMatchday / NPC squads / EOS delta — the pure-domain core the harness ticks
  - phase: 01-04b
    provides: advanceMatchday Rng resume contract (fromSnapshot/setRngState) + worldSerialization seam the round-trip test exercises
  - phase: 01-02
    provides: harness.yml + ci.yml + the harness:smoke script stub (the stable CI seam this plan rewires)
provides:
  - Headless balance harness (tools/balance-sim/run.ts) — pure-Node CLI, ticks N seasons, dumps CSV, asserts 3 smoke invariants
  - 3 Phase-1 smoke invariants (CD-05): no NaN/OOB attrs, monotonic season counter, player always under contract
  - SC5 full-career golden test + frozen SaveEnvelope fixture (byte-identical determinism enforced on every CI run)
  - Save-round-trip determinism test (SC3 ∩ SC5) — RNG resume survives a real MMKV serialize/clear/reload cycle
  - harness:smoke (real CLI) + harness:long (30y stress) + test:golden npm scripts
affects: [phase-2-infra-05, phase-2-pers, balance-tuning, determinism-contract]

tech-stack:
  added: []
  patterns:
    - "Headless domain harness: a pure-Node CLI imports ONLY src/domain/* (lint-guarded), proving domain purity structurally"
    - "Golden-snapshot bootstrap: first run writes the fixture + fails; subsequent runs assert byte-equality against the frozen reference"
    - "Determinism slice excludes intentionally-non-persisted state (per-season stats) so a save round-trip is asserted only over the durable surface"

key-files:
  created:
    - tools/balance-sim/run.ts
    - tools/balance-sim/invariants.ts
    - tools/balance-sim/README.md
    - tests/domain/career.golden.test.ts
    - tests/fixtures/career-golden-snapshot.json
    - tests/integration/saveRoundTripDeterminism.test.ts
  modified:
    - package.json
    - eslint.config.js
    - src/domain/world/init.ts

key-decisions:
  - "harness:smoke rewired body-only (CI seam name stable); ci.yml/harness.yml untouched"
  - "Boundaries guard added to eslint.config.js (flat config) not .eslintrc.js — repo migrated to flat config"
  - "Season invariant asserts calendar.season === year + 2 (post-tick semantics, documented in README)"
  - "insertPlayerIntoSquad stamps clubId on the user-player slot so the serialized world validates as NpcPlayerV1 (Rule 1 fix)"
  - "determinismSlice excludes playerSeasonStats — it is intentionally not persisted and reconstructible from matchHistory"

patterns-established:
  - "Pure-Node domain harness lint-guarded against ui/stores/mmkv/RN imports"
  - "Golden-fixture bootstrap-then-freeze pattern for determinism regression tests"

requirements-completed: [INFRA-02, INFRA-06]

duration: 55min
completed: 2026-05-20
---

# Phase 1 Plan 05: Headless Balance Harness + SC5 Golden Summary

**Pure-Node multi-decade balance harness with 3 CD-05 smoke invariants + the SC5 full-career golden snapshot and a save-round-trip determinism test — closing the last two open Phase-1 success criteria (SC4 harness scaffold, SC5 byte-identical careers).**

## Performance

- **Duration:** ~55 min
- **Started:** 2026-05-20
- **Completed:** 2026-05-20
- **Tasks:** 2 (both `auto`, both with manual/automated verification)
- **Files modified:** 9 (6 created, 3 modified)
- **Tests:** 86 passing (was 81; +3 golden, +2 round-trip), tsc 0, eslint 0

## Accomplishments

- **Headless harness (SC4):** `tools/balance-sim/run.ts` boots the pure-domain world, ticks N full seasons in a plain Node process (no RN, no Metro), dumps a per-year CSV, and asserts the three CD-05 smoke invariants after each season. Replaces Plan 02's `harness:smoke` `exit 0` stub.
- **Three smoke invariants (CD-05):** no NaN/out-of-bound attributes on any active player (user + every NPC), season counter monotonic (exactly +1/iteration), player always under contract.
- **SC5 golden test:** one full season from seed `phase1-career-golden` serialized to a validated `SaveEnvelope`, frozen as `tests/fixtures/career-golden-snapshot.json`, and asserted byte-identical on every run; plus same-process determinism + different-seed independence assertions.
- **Save-round-trip determinism (SC3 ∩ SC5):** 5 matchdays → write `SaveEnvelope` to MMKV → clear in-memory state → reload + `Rng.fromSnapshot` → 5 more matchdays produces a persisted slice byte-identical to a 10-matchday contiguous control run.

## Harness run metrics (for Plan 02 timeout tuning)

- **5-year smoke** (`npm run harness:smoke`): ~0.75 s wall (Node process incl. tsx).
- **30-year stress** (`npm run harness:long`): ~0.86 s wall — well under Plan 02's `harness.yml` `timeout-minutes: 10`. No need to narrow CI to 5 years (T-05-04 mitigation not triggered).

## Golden fixture audit

- **Fixture:** `tests/fixtures/career-golden-snapshot.json` (~837 KB — full-season matchHistory dominates, consistent with 01-04b's 413 KB/season note + the user-player squad copy + envelope wrapping).
- **SHA-256:** `7a2b784205da33f0748d64a7f8c272643614db0d9cc8385937c43f64fdad16ff`
- Any future regeneration MUST update this hash in a SUMMARY note documenting the intentional determinism break (T-05-01 process control).

## Observed balance signals (30-year `phase1-long` CSV)

- **Table-winner distribution over 30 years:** FEY 21, PSV 7, AJX 2 — three distinct champions, proving the NPC tier banding + per-year EOS deltas keep the world dynamic even with NO transfer market (Phase 2 CAR-06). Not a single club monopolizing.
- **Top-scorer goal totals:** min 12, max 26, mean ~19.0 over 30 seasons — a plausible top-striker band; informational signal for Phase 4 polish / Phase 2 INFRA-05 invariant tightening.
- **player_avg_age_top_league:** ~26.2 across runs (in the Phase-2 target [24,30] band, though Phase 1 does NOT yet enforce it).
- **01-04b bottom-of-table flag:** the harness does NOT assert point totals in Phase 1 (deliberately — that is INFRA-05's job). Decision: do NOT widen any invariant to mask the single-seed bottom=19 observation; it is surfaced in the CSV for human review, not enforced, until Phase 2. No tuning constant changed.

## Task Commits

1. **Task 1: Headless harness CLI + 3 smoke invariants + README + package.json wiring** — `758e8d1` (feat)
2. **Task 2: SC5 golden test + fixture + save-round-trip determinism test** — `9153792` (test)

**Plan metadata:** `<meta>` (docs)

## Files Created/Modified

- `tools/balance-sim/run.ts` — pure-Node CLI: parses `--seed`/`--years`, builds world + stub user-player, ticks N seasons, writes `balance-sim-{seed}-{years}y.csv`, asserts invariants/year.
- `tools/balance-sim/invariants.ts` — the three CD-05 Phase-1 smoke invariants.
- `tools/balance-sim/README.md` — usage, CI integration, exit codes, the 3 invariants + the deferred Phase-2 set, debugging + tuning loop.
- `tests/domain/career.golden.test.ts` — SC5 golden snapshot + determinism + independence.
- `tests/fixtures/career-golden-snapshot.json` — frozen SaveEnvelope reference.
- `tests/integration/saveRoundTripDeterminism.test.ts` — RNG resume across a real MMKV round-trip.
- `package.json` — `harness:smoke` (real CLI), `harness:long`, `test:golden` scripts.
- `eslint.config.js` — `tools/balance-sim/**` `no-restricted-imports` boundary guard.
- `src/domain/world/init.ts` — `insertPlayerIntoSquad` stamps `clubId` on the user-player slot (Rule 1 fix; see Deviations).

## Decisions Made

- **harness:smoke body-only rewrite.** Kept the script NAME stable so Plan 02's `harness.yml` + `ci.yml` need no edits — confirmed by inspection (no workflow files touched).
- **Boundaries guard in `eslint.config.js`.** The plan specified a `.eslintrc.js` override; the repo migrated to ESLint flat config (`eslint.config.js`), so the equivalent `no-restricted-imports` block was added there instead. Note: `npm run lint` only scans `src/`, so the guard is defensive (the harness in `tools/` is checked when linted explicitly) — `npx eslint tools/balance-sim/` is clean.
- **Season invariant = `calendar.season === year + 2`.** `createWorld` starts at season 1; each `tickSeason` rolls past week 34 to the next season, so post-tick the year-`y` iteration lands on season `y+2`. Documented in the README.
- **Determinism slice excludes `playerSeasonStats`.** By design (`careerStore.rehydrateFromPayload`) per-season tallies are not part of the save envelope and reset on reload; they are fully reconstructible from the persisted matchHistory. The round-trip assertion covers the durable surface (attributes/OVR, contract, table, matchHistory, currentDate, rngState) — all byte-identical.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `insertPlayerIntoSquad` did not stamp `clubId` on the user-player slot**
- **Found during:** Task 2 (the golden test's `SaveEnvelope.parse`).
- **Issue:** The user `Player` type carries `contract.clubId` but no TOP-LEVEL `clubId`; squads serialize as `NpcPlayerV1[]`, which REQUIRES `clubId`. Inserting the user-player into a squad therefore produced a world that FAILED `SaveEnvelope.parse` ("Invalid input: expected string, received undefined" at `squads.<club>.<i>.clubId`). This means any expanded save fed through the validated load path would have been rejected pre-fix.
- **Fix:** `insertPlayerIntoSquad` now spreads `{ ...player, clubId }` into the squad slot. The match resolver reads only `id`/`positionId`/`attributes` from squad members (it uses the fixture's home/away ids for club attribution), so the change is purely additive and determinism-neutral.
- **Files modified:** `src/domain/world/init.ts`.
- **Verification:** Golden fixture now validates via `SaveEnvelope.parse`; full suite 86/86 green (relaunchRoundTrip + fullSeason still pass — no behavior change).
- **Committed in:** `9153792` (Task 2 commit).

**2. [Rule 3 - Blocking] Boundaries override target file differs from plan (`.eslintrc.js` → `eslint.config.js`)**
- **Found during:** Task 1.
- **Issue:** The plan instructed adding a `tools/balance-sim/**` override to `.eslintrc.js`; that file does not exist — the repo uses ESLint flat config (`eslint.config.js`, migrated in 01-01a for eslint@^10).
- **Fix:** Added the equivalent `no-restricted-imports` guard block (ui/stores/mmkv*/react/react-native/react-native-mmkv) to `eslint.config.js`.
- **Files modified:** `eslint.config.js`.
- **Verification:** `npx eslint tools/balance-sim/` exits 0 with no errors.
- **Committed in:** `758e8d1` (Task 1 commit).

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking).
**Impact on plan:** Both necessary. The `clubId` fix is a real serialization-correctness bug the golden test surfaced; the eslint-config retarget is a mechanical adaptation to the repo's actual config format. No scope creep.

## Out-of-Scope Discovery (logged, not fixed)

The golden work surfaced that the project has **two unconnected durable-save paths**: the live app writes only via the `careerStore` Zustand `persist` (no `SaveEnvelope` validation), while `App.tsx`'s boot-time `hydrateFromSave()` validates a `SaveEnvelope` that nothing in `src/` ever writes. The Zod schema + D-16 backup/migrate path is currently exercised only by tests. Logged to `deferred-items.md` with a recommended Phase-2 (PERS) fix to wire the two paths so the validated/migrated path guards the real save. NOT fixed here — out of Plan 05's scope.

## Issues Encountered

- The save-round-trip test initially failed on `playerSeasonStats` mismatch (Path A reset stats on rehydrate; Path B accumulated all 10). Diagnosed via a throwaway diagnostic test (since removed) that confirmed table/matchHistory/attributes were byte-identical and only the intentionally-non-persisted stat tally differed. Resolved by scoping the determinism slice to the durable surface and documenting why.
- Observed (and documented in the README): `Rng.snapshot()` returns `baseState:3` constantly because ticks consume only the named sub-streams, never the base. `advanceMatchday` reconstructs a fresh Rng via `fromSnapshot` each tick, so per-tick determinism holds and the persisted matchHistory resumes byte-identically — which is exactly what the round-trip test proves.

## Phase 2 Handoff

- **WorldStateV1 v1→v2 migration (carried from 01-04a):** `squads`/`calendar`/`table`/`matchHistory` are `.optional()` and `tableState` is retained as `z.unknown().optional()` for golden-fixture backward-compat. Phase 2 must deprecate `tableState` and make the new fields required in a real v1→v2 migration.
- **Two-save-path wiring (new, this plan):** see `deferred-items.md` / Out-of-Scope above (Phase 2 PERS).
- **INFRA-05 invariant tightening:** the README documents the deferred Phase-2 invariant set (top-league avg age in [24,30], Ballon d'Or rotation, league-strength ordering, no minnow continental wins).

## Phase 1 Closeout

- **SC1** (sub-2-min character creation): DEFERRED on-device measurement (01-03b Task 2 — EAS build pending). Funnel built + tested.
- **SC2** (one full season + EOS card): proven in code (`fullSeason.test.ts`, 01-04b) + EOS card.
- **SC3** (save survives relaunch): proven in code (`relaunchRoundTrip.test.ts`, 01-04b) + this plan's save-round-trip test.
- **SC4** (CI signed artifacts + i18n + real-name sweep + harness scaffold): harness scaffold now REAL (this plan); the live green PR run is DEFERRED (GitHub remote + EXPO_TOKEN — 01-02 Task 4).
- **SC5** (byte-identical seeded careers): now ENFORCED via `career.golden.test.ts`, collected by the existing ci.yml jest step (no ci.yml edit).
- **harness:smoke CI green on the post-merge PR:** can only be confirmed AFTER the deferred GitHub remote + EXPO_TOKEN are set — noted as a follow-up signal, not a blocker for code-scope completion.
- **Requirements:** INFRA-02 (deterministic RNG end-to-end, now golden-enforced) + INFRA-06 (harness scaffold half — EAS provisioning half still PARTIAL/deferred).

## Self-Check: PASSED

- `tools/balance-sim/run.ts` — FOUND
- `tools/balance-sim/invariants.ts` — FOUND
- `tools/balance-sim/README.md` — FOUND (>=25 non-blank lines)
- `tests/domain/career.golden.test.ts` — FOUND
- `tests/fixtures/career-golden-snapshot.json` — FOUND (valid SaveEnvelope, sha256 above)
- `tests/integration/saveRoundTripDeterminism.test.ts` — FOUND
- Commit `758e8d1` — FOUND (Task 1)
- `npm run harness:smoke` exits 0 with "OK: 5 years"; CSV header + 5 rows verified
- `npm run harness:long` exits 0 (30y)
- `npm run test:golden` 3/3 pass; full suite 86/86; tsc 0; eslint 0

---
*Phase: 01-foundations-first-playable-career*
*Completed: 2026-05-20*
