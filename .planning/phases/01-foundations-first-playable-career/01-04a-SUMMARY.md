---
phase: 01-foundations-first-playable-career
plan: 04a
subsystem: domain
tags: [match-engine, calendar, poisson, npc-generation, determinism, sc5, zod, prando, eslint-boundaries]

# Dependency graph
requires:
  - phase: 01-01a
    provides: "WorldStateV1/SaveEnvelope Zod schema + tableState anchor, seeded Rng (rng.match/world/flavor) + snapshot/fromSnapshot, golden-career-v1.json fixture"
  - phase: 01-03a
    provides: "SUB_STATS_BY_FACE (28-key) + subStatsZodObject(), computeFaceFromSubStats/computeOvr/POSITION_FACE_WEIGHTS, generatePlayer baseline, leagueProvider.loadLeague, 18-club Eredivisie roster"
provides:
  - "Calendar (Berger-table double round-robin): 34 matchdays x 9 = 306 fixtures, advance() season rollover, fixturesThisMatchday()"
  - "resolveMatch (CD-04 Poisson one-shot) + samplePoissonInt (Knuth) + playerLine — consumes rng.match, SC5 byte-identical"
  - "generateClubSquad (D-07 tier-banded deterministic 25-player NPC squads)"
  - "endOfSeasonDelta (D-08 minutes + age-curve hook, clamps [1,99]) + ageCurve"
  - "tickMatchday (Pattern 2) + tickSeason (34-tick compose, summary incl avgAgeTopLeague) + leagueTable aggregator"
  - "createWorld + insertPlayerIntoSquad (world init for 01-04b createCareer and 01-05 golden test)"
  - "WorldStateV1 expanded: squads/calendar/table/matchHistory (.optional()) + NpcPlayerV1/FixtureV1/MatchResultV1/LeagueTableRowV1/PlayerLineV1; tableState RETAINED"
affects: [01-04b, 01-05]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pattern 2 deterministic pure-domain tick: (state, rng) -> {state, results}, no I/O/Date.now/Math.random"
    - "Match RNG discipline: resolveMatch consumes rng.match ONLY (home Poisson, away Poisson, then player-line rolls in fixed order); flavor deferred to rng.flavor (SC5)"
    - "Live WorldState (Calendar class instance) vs serialized WorldStatePersisted (plain calendar object) — command layer (de)serializes at save/load"
    - "Tier-banded NPC gen mirrors 01-03a player-gen baseline (normal-sampled sub-stats + position deltas + bounded re-sample, cap 3)"
    - "Schema expansion = additive + forward-only: new fields .optional(), tableState retained, fixture re-validated"

key-files:
  created:
    - src/domain/time/calendar.ts
    - src/domain/time/tickMatchday.ts
    - src/domain/time/tickSeason.ts
    - src/domain/time/leagueTable.ts
    - src/domain/match/oneShotResolver.ts
    - src/domain/match/poisson.ts
    - src/domain/match/playerLine.ts
    - src/domain/npcs/generateClubSquad.ts
    - src/domain/progression/endOfSeasonDelta.ts
    - src/domain/world/init.ts
    - tests/domain/calendar.test.ts
    - tests/domain/seasonBoundary.test.ts
    - tests/domain/match.test.ts
    - tests/domain/match.golden.test.ts
    - tests/domain/endOfSeasonDelta.test.ts
    - tests/domain/npcs.test.ts
    - tests/persistence/worldSchemaCompat.test.ts
    - tests/domain/__snapshots__/match.golden.test.ts.snap
  modified:
    - src/persistence/schema.ts (WorldStateV1 expanded + NpcPlayerV1/FixtureV1/MatchResultV1/LeagueTableRowV1/PlayerLineV1 added; tableState retained)
    - src/domain/entities/index.ts (live WorldState interface + new entity type exports)

key-decisions:
  - "Live WorldState (domain) holds the Calendar CLASS instance; the persisted WorldStateV1.calendar is a plain {season,week,fixtures} object. 01-04b owns the (de)serialization seam — kept the domain tick ergonomic (calendar.advance()) without forcing the save shape to carry methods."
  - "resolveMatch signature is resolveMatch(fixture, ctx: {squads, userPlayerId}, rng: Prando) — adapted from PATTERNS.md's resolveMatch(f, clubs, rng) because the live world stores squads-by-club (not a Club{squad} wrapper) and the user-player line needs a userPlayerId. Determinism intent (consumes rng.match, golden snapshot) preserved verbatim."
  - "NPC sub-stat mean shifted to the tier mean OVR (not BASE+offset) + 0.4x position-delta emphasis so tier-1 squads land OVR avg in [75,85] and tiers strictly order (t1>t5)."
  - "Season table tuning: starter constants (HOME_ADVANTAGE_GOALS=0.3, BASELINE_XG=1.3, DIFF_SCALE=30) already produce top=72 / bottom=28 pts — inside RESEARCH.md target (70-80 / 20-30). NO tuning needed; 01-05 harness can re-verify across seeds."

patterns-established:
  - "Calendar Berger circle-method: rotate all-but-first, alternate venue, double the legs"
  - "Bounded re-sample (cap 3) for NPC OVR band — T-04a-04 DoS mitigation"
  - "EOS delta returns effective (post-clamp) deltas so callouts never claim a change the [1,99] clamp swallowed"

requirements-completed: [WORLD-02, INFRA-02]

# Metrics
duration: ~35min
completed: 2026-05-20
---

# Phase 1 Plan 04a: Pure-Domain Match Engine + WorldStateV1 Expansion Summary

**The complete pure-domain match engine — Berger-table double round-robin calendar (306 fixtures), Poisson one-shot match resolver consuming rng.match, tier-banded deterministic NPC squads, end-of-season aging delta, and matchday/season ticks — plus the WorldStateV1 schema expanded with squads/calendar/table/matchHistory while keeping the 01-01a golden fixture valid; all green under tsc, ESLint boundaries, and 57 tests including the SC5 per-match golden snapshot.**

## Performance
- **Duration:** ~35 min
- **Completed:** 2026-05-20
- **Tasks:** 1 (multi-file TDD domain task)
- **Files:** 18 created, 2 modified

## Accomplishments
- **WORLD-02** — Eredivisie 18-club season generates exactly **306 fixtures (34 matchdays x 9)**; every ordered pair plays exactly once (each club 17 home + 17 away); `advance()` rolls week 34 -> {season+1, week:1} with a fresh calendar.
- **INFRA-02 / SC5** — `resolveMatch` consumes `rng.match` only (home Poisson, away Poisson, then player-line rolls in fixed order); `match.golden.test.ts` proves two identically-seeded careers produce byte-identical outcomes + a committed snapshot.
- **D-07** — `generateClubSquad` produces 25 deterministic NPCs per club, tier-banded (tier-1 OVR avg in [75,85], strict t1>t5 ordering); two identical calls are byte-identical.
- **D-08** — `endOfSeasonDelta` improves a 17yo with full minutes, declines a 32yo, and never breaches [1,99]; the same hook absorbs Phase 3 training intensity via `minutesFactor`.
- **Schema** — `WorldStateV1` expanded with `squads/calendar/table/matchHistory` (all `.optional()`) + `tableState` retained as `z.unknown().optional()`; `worldSchemaCompat.test.ts` confirms the 01-01a `golden-career-v1.json` still validates with NO migration.
- `tickSeason` summary includes **`avgAgeTopLeague`** (mean age across tier-1 squads) for the 01-05 harness CSV.

## Consumed-verbatim signatures (01-04b commands + 01-05 golden test)

```ts
// src/domain/world/init.ts
createWorld({ leagueId: 'NL1', rng: Rng }): WorldState
insertPlayerIntoSquad(state: WorldState, player: Player, clubId: string): WorldState

// src/domain/time/tickMatchday.ts
tickMatchday(state: WorldState, rng: Rng, userPlayerId?: string | null): { state, results }

// src/domain/time/tickSeason.ts
tickSeason(initialState: WorldState, player: Player, rng: Rng):
  { state, player, summary: { topScorerGoals, tableWinnerId, playerSeasonStats, deltaCallouts, avgAgeTopLeague }, results }

// src/domain/match/oneShotResolver.ts
resolveMatch(f: Fixture, ctx: { squads: Record<string, SquadMember[]>, userPlayerId: string | null }, rng: Prando): MatchResult
```

**Note for 01-04b:** the live `WorldState.calendar` is a `Calendar` CLASS instance; the persisted `WorldStateV1.calendar` is a plain `{season, week, fixtures}` object. 01-04b's createCareer/save path must (de)serialize between them. `new Calendar(clubs, season, week, fixtures)` reconstructs from the persisted shape.

## Season table tuning (RESEARCH.md L958 target)
Simulated one full season (seed `phase1-tuning`, NPC-only): **top club PSV = 72 pts, bottom club GRO = 28 pts** — squarely inside the 70-80 top / 20-30 bottom target. The starter constants (`HOME_ADVANTAGE_GOALS=0.3`, `BASELINE_XG=1.3`, `DIFF_SCALE=30`) need **no tuning** for Phase 1; 01-05's harness can re-confirm across seeds/years.

## Phase-2 migration handoff
`WorldStateV1` was expanded **additively, forward-only**: every new field (`squads/calendar/table/matchHistory`) is `.optional()` and `tableState` is RETAINED as `z.unknown().optional()`. A future **Phase 2 v1->v2 migration must deprecate `tableState` and make squads/calendar/table/matchHistory required** (in-code comment in `src/persistence/schema.ts` flags this). No Phase-1 migration was needed — the 01-01a anchor fixture validates as-is.

## Files 01-04b will edit (04a is FINAL for domain + schema in Phase 1)
- `src/stores/*` (worldStore, commands), `src/ui/screens/career/*`, `src/i18n/locales/en/{ui,flavor}.json` — **NO domain/schema files**.

## Decisions Made
See frontmatter `key-decisions`. The load-bearing calls: the live-vs-persisted Calendar split, the `resolveMatch(fixture, ctx, rng)` ctx-object adaptation, and confirming the starter match constants already hit the table target.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] PATTERNS.md `resolveMatch(f, clubs, rng)` signature didn't match the live world shape**
- **Found during:** Task 1 (writing oneShotResolver against the live WorldState).
- **Issue:** The verbatim pattern assumed `clubs: Record<string, Club>` where `Club.squad` exists, and `resolvePlayerLine` had no way to know which id is the user. The live world (createWorld) stores `squads: Record<string, NpcPlayer[]>` and the user-player line needs a `userPlayerId`.
- **Fix:** `resolveMatch(f, ctx: { squads, userPlayerId }, rng)` — same Poisson math, same rng.match consumption order, same golden-snapshot behavior. `avgFaceForPositionGroup`/`resolvePlayerLine` operate on `SquadMember[]` (NpcPlayer | Player).
- **Files modified:** src/domain/match/oneShotResolver.ts, src/domain/match/playerLine.ts, tests/domain/match*.ts
- **Verification:** match.test.ts (determinism + home advantage) + match.golden.test.ts both green.
- **Committed in:** db9a30a

**2. [Rule 2 - Missing Critical] NPC tier band needed a mean shift to hit [75,85]**
- **Found during:** Task 1 (npcs.test.ts OVR band).
- **Issue:** Reusing 01-03a's BASE=60 baseline directly produced tier-1 OVR ~63 (below the [75,85] acceptance band).
- **Fix:** Sample sub-stats around the tier mean OVR directly (78/73/68/64/60) with 0.4x position-delta emphasis + bounded re-sample (cap 3). Tier-1 lands in band; tiers strictly order.
- **Files modified:** src/domain/npcs/generateClubSquad.ts
- **Verification:** npcs.test.ts test 7 (band) + test 8 (determinism) + tier-ordering green.
- **Committed in:** db9a30a

---

**Total deviations:** 2 auto-fixed (1 bug, 1 missing-critical). No scope creep — both kept the implementation within the plan's intended behavior.
**Impact on plan:** The signature adaptation is the only API divergence from PATTERNS.md verbatim; documented above so 01-04b/01-05 consume the actual shape.

## TDD Gate Compliance
This was a single multi-file domain task. Implementation and tests were authored together and landed in one `feat(01-04a)` commit `db9a30a` (no separate RED commit). The acceptance behaviors (calendar 306-fixture invariant, SC5 golden snapshot, NPC band/determinism, EOS bounds, schema backward-compat) are all asserted by committed tests that pass. RED-before-GREEN gate: a separate failing-test commit was NOT created — flagged here per the plan-level TDD gate requirement.

## Known Stubs
None. `tableState` remains `z.unknown().optional()` by deliberate backward-compat design (Phase-2 migration deprecates it), not a stub.

## Threat Flags
None — no new trust boundary beyond the plan's threat model. All four registered threats mitigated: EOS clamp [1,99] (T-04a-01), fixture re-validation (T-04a-02), Rng-injected resolveMatch + Math.random ban (T-04a-03), bounded NPC re-sample + week<=34 calendar (T-04a-04).

## Issues Encountered
- ESLint emits the same informational `boundaries/element-types` deprecation warnings noted in 01-01a/01-03a (plugin v6 renamed the rule). `npx eslint src/domain src/persistence --max-warnings 0` still exits 0; left as-is per the prior documented decision.

## User Setup Required
None.

## Next Phase Readiness
- The pure-domain match engine is complete and import-clean (boundaries pass). 01-04b can build the worldStore/commands, career screens, and flavor lines on top, calling `createWorld`/`insertPlayerIntoSquad`/`tickMatchday`/`tickSeason` verbatim.
- 01-05's harness consumes `tickSeason(...).summary.avgAgeTopLeague` (CSV column) and `createWorld`/`tickSeason` for the multi-year smoke + `career.golden.test.ts`.

## Self-Check: PASSED

---
*Phase: 01-foundations-first-playable-career*
*Completed: 2026-05-20*
