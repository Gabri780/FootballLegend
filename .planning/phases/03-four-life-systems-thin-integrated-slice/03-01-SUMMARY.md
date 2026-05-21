---
phase: 03-four-life-systems-thin-integrated-slice
plan: 01
subsystem: infra
tags: [zod, prando, schema-migration, save-versioning, dsl, discriminated-union, rng]

# Dependency graph
requires:
  - phase: 02-living-football-world-career-backbone
    provides: SaveEnvelopeV2 + WorldStateV2 + v1->v2 migration + 8 Phase-2 RNG sub-streams + locked Rng resume contract
provides:
  - LifeStateV3 save schema (relationships/money/image/health/arcs/flags/beatIndex)
  - SaveEnvelopeV3 + CURRENT_SCHEMA_VERSION=3 + forward-only v2->v3 migration (003_life_v3)
  - Typed condition/effect DSL allow-list (Condition + Effect discriminated unions) — the SC5 substrate
  - 6 name-derived Phase-3 RNG sub-streams (lifeRoll/affairRisk/injuryRoll/investment/sponsor/mental), baseState stays 3
  - Shape-aware save-version stamping (MmkvSaveStore stamps v2/v3 by payload shape)
affects: [03-02-event-engine, 03-03-life-systems, 03-04-life-systems, 03-05-wiring, 03-07-content-corpus]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Typed allow-list DSL via z.discriminatedUnion('op', ...) — unknown op fails parse (SC5)"
    - "Name-derived RNG sub-streams (hashSeed(`${seed}:${name}`)) consume zero base draws (Pitfall 1)"
    - "Additive forward-only schema bump (new required top-level key + migration stamps a complete empty block)"
    - "Shape-aware version stamping at the save writer (stamp the version matching the payload shape, migrate-on-read)"

key-files:
  created:
    - src/domain/events/dsl.ts
    - src/persistence/migrations/003_life_v3.ts
    - tests/unit/migrate_v2_v3.test.ts
    - tests/unit/events/dsl.test.ts
    - tests/fixtures/save-v2-for-migration.json
    - tests/domain/rng/phase3SubStreams.test.ts
  modified:
    - src/domain/rng/index.ts
    - src/persistence/schema.ts
    - src/persistence/migrations/index.ts
    - src/persistence/mmkvSaveStore.ts
    - src/persistence/hydrate.ts

key-decisions:
  - "Shape-aware version stamping: live careerStore has no life slice until 03-05, so MmkvSaveStore stamps v2 for life-less payloads and v3 once life is present; hydrate forward-migrates v2->v3 on read"
  - "Migration baselines (reputation 50 / mental 70 / proneness 0.5) are placeholders for migrated careers; 03-03/03-04 own the real CD-04 creation-seeding baselines"
  - "DSL is schema-only; the exhaustive evaluate/apply switches are 03-02's job"

patterns-established:
  - "Pattern 1: condition/effect DSL allow-list (D-08) — discriminatedUnion is the entire allow-list, no eval escape hatch"
  - "Pattern 2: Phase-3 life RNG sub-streams mirror the Phase-2 name-derived seeding exactly (baseState stays 3)"
  - "Pattern 3: v->v+1 migration stamps a complete valid empty block of the new key (mirrors 002_world_v2)"

requirements-completed: [CONTENT-01, LIFE-MONEY-01, LIFE-IMG-01, LIFE-HEALTH-03]

# Metrics
duration: ~55min
completed: 2026-05-21
---

# Phase 3 Plan 01: Systems-First Foundation Summary

**The three load-bearing Phase-3 contracts frozen: LifeStateV3 + SaveEnvelopeV3 with a forward-only v2->v3 migration, a typed condition/effect DSL allow-list (SC5 injection-proof), and 6 name-derived life RNG sub-streams that leave match determinism untouched.**

## Performance

- **Duration:** ~55 min
- **Tasks:** 3 (all TDD: RED → GREEN per task)
- **Files modified:** 11 (6 created, 5 modified)
- **Tests:** 280 pass (was 257; +23: 7 RNG + 5 migration + 10 DSL, plus 1 saveStore v3-stamp case), tsc 0, lint 0

## Accomplishments

- **LifeStateV3 + SaveEnvelopeV3** (CURRENT_SCHEMA_VERSION=3): the four life systems modeled as Zod consts — `PartnerV3` (5 visible + 2 hidden attrs), `ChildV3`, `AssetV3`, `InvestmentV3`, `SponsorshipV3`, `InjuryStateV3`, `ArcStateV3` composed into relationships/money/image/health/arcs/flags/beatIndex. Persistence is the single source of truth; the domain will infer from these.
- **Forward-only v2->v3 migration** (`003_life_v3`) that stamps a complete valid empty life block on an existing career, carrying `player.contract.weeklyWage` into `life.money.weeklyWage`. Registered in the migrations array; the forward walker is untouched. Proven by `migrate_v2_v3.test.ts` against a real SaveEnvelopeV2-valid fixture.
- **Typed condition/effect DSL allow-list** (`src/domain/events/dsl.ts`): `Condition` and `Effect` as `z.discriminatedUnion('op', ...)` covering every SC mechanic (affair, divorce, scandal, beef, injury, risk-of-ruin, sponsor termination, investment, surgery). An unknown op throws at parse; there is no `eval`/free-expression escape hatch (D-08). Pure module — imports only zod (boundaries lint clean).
- **6 name-derived Phase-3 RNG sub-streams** (`lifeRoll/affairRisk/injuryRoll/investment/sponsor/mental`), seeded exactly like the Phase-2 streams so they consume ZERO base draws — `baseState` stays at 3 and the career + match golden determinism tests are byte-identical (Pitfall 1).

## Task Commits

1. **Task 1: 6 Phase-3 RNG sub-streams** — `9d9c72a` (test RED) → `e009ff9` (feat GREEN)
2. **Task 2: LifeStateV3 + SaveEnvelopeV3 + v2->v3 migration** — `7cb3b04` (test RED + fixture) → `6434995` (feat GREEN)
3. **Task 3: condition/effect DSL allow-list** — `5c5ba2e` (test RED) → `ea9f439` (feat GREEN)

## Files Created/Modified

- `src/domain/rng/index.ts` — added `PHASE3_SUBSTREAMS` + 6 Prando fields + RngBundle union extension
- `src/persistence/schema.ts` — `CURRENT_SCHEMA_VERSION=3`, LifeStateV3 sub-schemas, `SaveEnvelopeV3`, added to the discriminated union
- `src/persistence/migrations/003_life_v3.ts` — the v2->v3 forward-only migration (NEW)
- `src/persistence/migrations/index.ts` — registered `migration003LifeV3`
- `src/persistence/mmkvSaveStore.ts` — shape-aware version stamping (`versionForPayload`)
- `src/persistence/hydrate.ts` — `CurrentPayload` narrowed to the v3 variant
- `src/domain/events/dsl.ts` — the typed Condition/Effect allow-list (NEW)
- `tests/unit/migrate_v2_v3.test.ts`, `tests/unit/events/dsl.test.ts`, `tests/domain/rng/phase3SubStreams.test.ts`, `tests/fixtures/save-v2-for-migration.json` — NEW tests + fixture

## Decisions Made

- **Shape-aware save-version stamping (the key seam).** Bumping `CURRENT_SCHEMA_VERSION` to 3 while the live `careerStore` still builds a v2-shaped payload (no `life` key — 03-05 owns wiring) would have broken the live save→hydrate round-trip on the very next write (SaveEnvelopeV3 requires `life`). Resolved by stamping the version that matches the payload shape: a life-less payload stamps v2, and is forward-migrated to v3 on read (003_life_v3 adds the life block). Once 03-05 adds the life slice, writes auto-upgrade to v3. This is the established additive/forward-only contract, not an architectural change.
- **Migration baselines are placeholders.** The migrated empty life block uses reputation 50 / mental 70 / proneness 0.5 — valid but not the real CD-04 baselines, which 03-03/03-04 own via creation seeding.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Live save round-trip broke after the CURRENT_SCHEMA_VERSION bump**
- **Found during:** Task 2 (schema v3)
- **Issue:** `MmkvSaveStore.write` stamped a blanket `CURRENT_SCHEMA_VERSION` (now 3) onto the careerStore's v2-shaped payload (no `life` key). On the next `hydrate`, `SaveEnvelopeV3.parse` failed (required `life` missing), breaking livePersistenceWiring + saveRoundTripDeterminism + intlWindow + transferWindow.
- **Fix:** Added `versionForPayload(payload)` to stamp v3 only when the payload carries a `life` key, else v2; narrowed `hydrate`'s `CurrentPayload` to the v3 variant (v2 saves migrate forward to v3 before hydrate returns).
- **Files modified:** src/persistence/mmkvSaveStore.ts, src/persistence/hydrate.ts
- **Verification:** All 4 previously-failing integration suites pass; live write→hydrate round-trip green.
- **Committed in:** `6434995` (Task 2 commit)

**2. [Rule 1 - Bug] Stale `CURRENT_SCHEMA_VERSION === 2` assertions broken by the version bump**
- **Found during:** Task 2
- **Issue:** `migrate_v1_v2.test.ts`, `career/contract.test.ts`, and `saveStore.test.ts` hardcoded `CURRENT_SCHEMA_VERSION === 2` (and a "refuses newer version" case used a literal `3`); all directly invalidated by bumping to 3. `career.golden.test.ts` stamped its v2-shaped envelope at `CURRENT_SCHEMA_VERSION` and routed to SaveEnvelopeV3 (parse failure).
- **Fix:** Decoupled the version-bump assertions from the global constant (`>= 2` floor, or `CURRENT + 1` for the newer-version case); pinned the v2 career golden envelope to `schemaVersion: 2` explicitly (the golden snapshot is a v2 envelope; kept byte-identical); added a saveStore case proving a life-bearing payload stamps v3.
- **Files modified:** tests/persistence/migrate_v1_v2.test.ts, tests/domain/career/contract.test.ts, tests/persistence/saveStore.test.ts, tests/domain/career.golden.test.ts
- **Verification:** Full suite 280/280 green; golden determinism byte-identical.
- **Committed in:** `6434995` (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug). Both were direct, necessary consequences of the planned `CURRENT_SCHEMA_VERSION` 2→3 bump — keeping the live save path working and updating assertions the bump invalidated. No scope creep.

## Issues Encountered

- **Worktree jest collection.** The worktree lives under `.claude/`, which the repo's `jest.config.js` `testPathIgnorePatterns` excludes (`/\.claude/`). Ran tests with `--testPathIgnorePatterns="/node_modules/"` + `--runTestsByPath` to override locally. No source change needed — this is a known worktree-on-Windows gotcha (already tracked in MEMORY).

## Known Stubs

None that prevent the plan's goal. The migration's life baselines (reputation 50 / mental 70 / proneness 0.5) are intentional placeholders for *migrated* careers only — 03-03/03-04 own the real CD-04 creation-seeding baselines. This is by design, documented above, and the contract is fully valid.

## Threat Flags

None. All three threat-register mitigations (T-03-01 DSL allow-list, T-03-02 v2->v3 migration, T-03-03 RNG determinism) are implemented and proven by tests. No new security surface introduced beyond the planned trust boundaries (authored content → load via the DSL gate; old save → new build via the migration).

## Next Phase Readiness

- **03-02 (event engine)** can import `Condition`/`Effect`/`ConditionT`/`EffectT` from `@/domain/events/dsl` and build the exhaustive evaluate/apply switches.
- **03-03/03-04 (life systems)** can import `LifeStateV3` + the sub-schemas and own the real CD-04 creation-seeding baselines.
- **03-05 (wiring)** must add the `life` block to the careerStore's `buildSavePayload` — once present, the writer auto-stamps v3. The shape-aware stamping seam is in place.
- **All 6 life RNG sub-streams** are available on `RngBundle` for the life-beat command layer (03-05).

## Self-Check: PASSED

- All 6 created files verified present on disk.
- All 6 task commits verified in git log (`9d9c72a`, `e009ff9`, `7cb3b04`, `6434995`, `5c5ba2e`, `ea9f439`).
- Full suite 280/280 pass, tsc 0, lint 0, golden determinism byte-identical.

---
*Phase: 03-four-life-systems-thin-integrated-slice*
*Completed: 2026-05-21*
