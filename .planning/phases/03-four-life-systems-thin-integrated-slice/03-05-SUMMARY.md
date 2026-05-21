---
phase: 03-four-life-systems-thin-integrated-slice
plan: 05
subsystem: life-loop-integration
tags: [life-systems, wired-slice, injury-gating, determinism, persistence-v3]
requires:
  - "03-01: LifeStateV3 schema + v2->v3 migration + 6 Phase-3 RNG sub-streams"
  - "03-02: EventEngine (runLifeBeat / applyEffects / select) + EventDef DSL"
  - "03-03: ledger settleMonth / sponsors tickSponsors / reputation tier"
  - "03-04: injury rollInjury/decrementRecovery / partner / lifestyle"
provides:
  - "src/stores/commands/lifeBeat.ts: runLifeBeatCommand(action?) + resolveLifeEvent + LifeAction (the SINGLE life-beat command; 03-06 UI consumes these)"
  - "careerStore life slice: life + pendingLifeEvent + lifeBadgeQueue + mutators + v3 persistence + rehydrate(life)"
  - "src/domain/life/createLife.ts: seedLifeState (CD-04 creation baselines)"
  - "advanceMatchday: life-clock interleave (D-01/CD-05) + injury availability gating (Pitfall 2) + routeToHubOrLifeEvent (D-06)"
affects:
  - "src/stores/careerStore.ts (life slice)"
  - "src/stores/commands/advanceMatchday.ts (interleave + gating + routing)"
  - "src/platform/navigationRef.ts (LifeEvent route)"
  - "tests/fixtures/career-golden-snapshot.json (re-frozen v3 additive)"
tech-stack:
  added: []
  patterns:
    - "lifeBeat command mirrors the advanceMatchday envelope (resume rng -> mutate -> persist)"
    - "name-derived life sub-streams keep baseState at 3 (golden unperturbed, Pitfall 1)"
    - "injury recovery denominated in MATCHDAYS, decremented in advanceMatchday, gates squad membership"
key-files:
  created:
    - src/stores/commands/lifeBeat.ts
    - src/domain/life/createLife.ts
    - tests/integration/injuryAvailability.test.ts
    - tests/integration/lifePersistenceWiring.test.ts
  modified:
    - src/stores/careerStore.ts
    - src/stores/commands/advanceMatchday.ts
    - src/platform/navigationRef.ts
    - tests/domain/career.golden.test.ts
    - tests/fixtures/career-golden-snapshot.json
    - tests/integration/livePersistenceWiring.test.ts
decisions:
  - "Choice effects stored ON PendingLifeEvent (not a transient module ref) so a force-quit mid-modal stays resolvable"
  - "Golden re-frozen as v3 (seedLifeState appended); non-life slice proven byte-identical (baseState 3 unchanged)"
  - "Live save is now v3 — buildSavePayload carries life, MmkvSaveStore stamps v3"
metrics:
  duration: "~1 session"
  completed: 2026-05-21
  tasks: 3
  commits: 4
  files: 10
  tests: "403 passing (was 380; +23: 6 injuryAvailability + 5 lifePersistenceWiring + 3 golden-life + retained existing)"
---

# Phase 3 Plan 05: Life-Systems Wired Slice Summary

Wires the four life systems + EventEngine into the live football loop: a monthly life clock interleaved into `advanceMatchday`, injured players gated out of matchdays, life interrupts surfaced after the result, the `life` block persisted in a v3 SaveEnvelope, and the golden determinism test re-frozen additively — Phase 3 is now PLAYABLE end-to-end.

## What Shipped

**Task 1 — careerStore life slice + v3 persistence (commit `33d08cf`, `612ec54`)**
- `careerStore` gains `life: LifeStateV3T | null`, `pendingLifeEvent: PendingLifeEvent | null` (a new interface mirroring `PendingCallup`, all i18n-keyed), and `lifeBadgeQueue: LifeEventView[]` (the D-06 minor-event accumulator, sibling to `transferInbox`).
- Mutators following the existing convention: `setLife`, `setPendingLifeEvent`, `clearPendingLifeEvent`, `enqueueLifeBadge`, `dequeueLifeBadge`, `clearLifeBadges`.
- `commitCareer` seeds a fresh `life` via the new `src/domain/life/createLife.ts#seedLifeState` — the **CD-04 creation baselines** (reputation 30, mental ~65-85 from `rng.mental`, proneness ~0.05-0.25 from `rng.injuryRoll`, weeklyWage from the player's contract) — explicitly NOT the migration's 50/70/0.5 placeholders. The seed draws only NAME-DERIVED life sub-streams, so `baseState` stays 3 (Pitfall 1, determinism preserved).
- `buildSavePayload` includes `life` → `MmkvSaveStore.write` stamps schemaVersion **3** (the `versionForPayload` `'life' in payload` heuristic); `rehydrateFromPayload` restores `life`; `clearAll` resets the slice.
- `PendingLifeEvent.choices` carry their DSL `effects` so `resolveLifeEvent` is resolvable after a force-quit mid-modal.

**Task 2 — lifeBeat command + interleave + injury gating (commit `72053fd`)**
- `src/stores/commands/lifeBeat.ts`: `runLifeBeatCommand(action?: LifeAction)` is the SINGLE entry point for the neutral derived beat (D-01) AND every proactive Life-tab action (D-02 — `party`/`train`/`invest`/`buy`/`date`, Money/Health/Relationships only, NO image action per D-10). A proactive action applies a thin fixed `Effect[]` pre-effect (e.g. `invest` → `grant_entity:investment`) then runs the SAME pipeline: resume rng → `settleMonth` (per-league tax ledger) + `tickSponsors` → `runLifeBeat` → write `life'` → enqueue interrupts (major)/badges (minor) → persist. `resolveLifeEvent(choiceIndex)` is CO-LOCATED (03-06's key_link).
- `advanceMatchday`: `reconcileInjuryAvailability` removes an injured player (`recoveryMatchdaysRemaining > 0`) from their squad BEFORE the tick (no player line — Pitfall 2 / T-03-13 / LIFE-HEALTH-01), `decrementRecovery` each matchday, and re-inserts on recovery. The `LIFE_BEATS_PER_SEASON` cadence fires one beat AFTER football resolves (CD-05 priority) when crossing a boundary + at season close. `routeToHubOrLifeEvent` surfaces a pending major event before the Hub (D-06).

**Task 3 — WIRED-path proof + additive golden re-freeze (commit `60e5574`)**
- `tests/integration/lifePersistenceWiring.test.ts` drives the LIVE path (commitCareer → advanceMatchday ×N crossing a life beat) and asserts `life` CHANGED (beatIndex > 0) AND persisted to the v3 envelope AND round-trips byte-identically (Pitfall 6 / T-03-14 — the goal-backward must-have).
- `tests/fixtures/career-golden-snapshot.json` re-frozen to **v3 ADDITIVELY**: the non-life slice (match/world/player/table/RNG, `baseState:3`) is **byte-identical** to the prior v2 fixture (verified by diff) — ONLY the additive `life` block + the new checksum differ. New tests pin SC5 incl life (same seed → identical life block; different seed → different life block).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated `livePersistenceWiring.test.ts` v2→v3 assertion**
- **Found during:** Task 1
- **Issue:** The existing live-persistence test asserted `schemaVersion === 2`; once `buildSavePayload` carries `life`, the live save is correctly stamped v3.
- **Fix:** Changed the assertion to `toBe(3)` with a comment.
- **Files:** `tests/integration/livePersistenceWiring.test.ts`
- **Commit:** `33d08cf`

**2. [Rule 3 - Blocking] Registered the `LifeEvent` route name**
- **Found during:** Task 2
- **Issue:** `routeToHubOrLifeEvent` navigates to `'LifeEvent'`, which was not in `RootRouteName` (tsc error).
- **Fix:** Added `'LifeEvent'` to the route union (03-06 builds the screen).
- **Files:** `src/platform/navigationRef.ts`
- **Commit:** `72053fd`

### Plan-reference reconciliation (not a deviation, documented for the verifier)
- The plan's frontmatter named the golden files `tests/fixtures/career.golden.json` + `tests/persistence/career.golden.test.ts`. The actual repo files are `tests/fixtures/career-golden-snapshot.json` + `tests/domain/career.golden.test.ts` (the established golden test from 01-05/02-05). I re-froze the REAL files; the additive intent is honored exactly.
- The plan listed `src/stores/commands/lifeBeat.ts` calling a content loader for defs; for THIS plan the corpus is 03-07, so `loadEventDefs()` returns `[]` and the beat simply settles the ledger / ticks sponsors / advances the beat index (the command works with zero defs, as the plan specifies).

## Determinism note (golden re-freeze process control)
The golden fixture was regenerated by deleting it and re-running the bootstrap path, then **verified additive**: a scripted diff confirmed the non-life payload slice (rngSeed/rngState/player/world/careerLog/currentDate) is byte-identical to the prior committed v2 fixture, and `baseState` stayed at exactly 3. The only differences are the new `life` block (CD-04 baselines: reputation 30 / mental 81 / proneness 0.121…) and the recomputed checksum. No match/table/award/RNG drift — nothing masked.

## Verification

- `npm test` (full jest): **403 passing, 68 suites** (incl `injuryAvailability` + `lifePersistenceWiring`).
- `npm run test:golden` (`tests/domain/career.golden.test.ts`): **8/8 passing** when run with the `.claude`-worktree ignore override; on the merged main checkout the script runs clean (the worktree's `.claude\` path is in `testPathIgnorePatterns` — a known Windows worktree gotcha, not a failure).
- `tsc --noEmit`: **0 errors**.
- `npm run lint` (`--max-warnings 0`): **0**.
- `npm run sweep:realnames`: leak **0**.

## Success Criteria

- [x] A live career fires life beats at the monthly cadence and persists the life block (CONTENT-01 wired)
- [x] Proactive Life-tab actions route through `runLifeBeatCommand(action)`; `resolveLifeEvent` co-located in lifeBeat.ts (D-02)
- [x] Injured players are gated out of matchdays (LIFE-HEALTH-01 availability)
- [x] Interrupts surface after the matchday result; minor events queue (D-06)
- [x] The wired path is proven (Pitfall 6); the golden determinism test passes with the additive life block (SC5)

## Handoff to 03-06 (UI)
- The UI consumes `runLifeBeatCommand(action?)`, `resolveLifeEvent(choiceIndex)`, and `LifeAction` from `src/stores/commands/lifeBeat.ts`.
- It renders `careerStore.life` (per-system views), `careerStore.pendingLifeEvent` (the `LifeEvent` modal — body + choices by i18n key), and `careerStore.lifeBadgeQueue` (the minor-event badge queue).
- The `LifeEvent` route exists; 03-06 builds the screen. The modal's choice handler calls `resolveLifeEvent(choiceIndex)`, which clears the pending event and routes back via `routeToHubOrLifeEvent`.

## Self-Check: PASSED
- FOUND: src/stores/commands/lifeBeat.ts
- FOUND: src/domain/life/createLife.ts
- FOUND: tests/integration/injuryAvailability.test.ts
- FOUND: tests/integration/lifePersistenceWiring.test.ts
- FOUND commits: 33d08cf, 72053fd, 60e5574, 612ec54
