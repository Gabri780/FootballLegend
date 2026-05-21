---
phase: 02-living-football-world-career-backbone
plan: 01
subsystem: infra
tags: [zod, prando, save-migration, multi-league, deterministic-rng, dual-name-content]

# Dependency graph
requires:
  - phase: 01-foundations-first-playable-career
    provides: single-league Calendar/oneShotResolver/generateClubSquad/endOfSeasonDelta, seeded Rng + locked resume contract, SaveEnvelope Zod schema + forward-only migrations, dual-name content pipeline (stub + sidecar + Metro/jest redirect), balance-sim harness
provides:
  - Schema v2 + the v1->v2 forward-only migration (single-league world -> multi-league leagues record)
  - 8 name-derived RNG sub-streams (transfer/negotiate/award/intl/callup/cont/clubeval/regen) consuming zero base draws
  - Multi-league WorldState + N-league createWorld/tickSeason; per-league matchday count derivation (matchdaysFor)
  - Pure squad-role -> minutes classifier (computeSquadRole/minutesForRole, D-19) — the single signal loans + call-ups consume
  - 6 modeled leagues (Big-5 + retained NL1) + a rest-of-world (ROW) pool, dual-name content for all
affects: [02-02-transfers-contracts-agents, 02-03-national-teams-tournaments-cup, 02-04-awards-named-stars, 02-05-persistence-split-harness]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Name-derived RNG sub-streams: hashSeed(`${numericSeed}:${name}`), zero base draws — extend without breaking the resume contract"
    - "League-parameterized engine: tickMatchday scoped to a LeagueState, tickSeason loops Record<id, LeagueState>"
    - "Per-league matchday derivation matchdaysFor(N)=(N-1)*2 (no hard-coded 34)"
    - "Dual-name content cloning: tracked ID-only *.real.json stub + gitignored *.real.private.json sidecar + public *.public.json, per league"

key-files:
  created:
    - src/persistence/migrations/002_world_v2.ts
    - src/domain/career/squadRole.ts
    - src/domain/world/leagues.ts
    - src/content/{public/leagues,internal/leagues}/{eng,esp,ita,ger,fra}.*.json
    - src/content/{public/rowClubs.public.json,internal/rowClubs.real.json}
    - tests/persistence/migrate_v1_v2.test.ts
    - tests/domain/rng/subStreams.golden.test.ts
    - tests/domain/world/multiLeague.test.ts
    - tests/domain/career/squadRole.test.ts
  modified:
    - src/persistence/schema.ts
    - src/domain/rng/index.ts
    - src/domain/entities/index.ts
    - src/domain/world/init.ts
    - src/domain/time/{calendar,tickMatchday,tickSeason}.ts
    - src/content/leagueProvider.ts
    - src/stores/{careerStore,worldStore,worldSerialization,commands/advanceMatchday,commands/createCareer}.ts
    - tools/balance-sim/{run,invariants}.ts

key-decisions:
  - "Migration001NoOp removed from the registry — its from:1/to:1 entry would stall the forward walk now that from:1 is owned by 002_world_v2"
  - "minutesPlayed added directly to PlayerV1 (additive, default 0) — there is no persisted season-stats object; the migration stamps it on the migrated player"
  - "Re-froze the career golden fixture: the serialized world shape + the new minutesPlayed field changed, but match/world/flavor RNG draws are byte-identical (name-derived streams)"
  - "Even rosters chosen for the 5 new leagues (ENG/ESP/ITA 20, GER/FRA 18) to satisfy Calendar's even-N guard (Pitfall 3)"

patterns-established:
  - "Pattern 1: name-derived RNG sub-streams (zero base draws, resume-safe)"
  - "Pattern 2: league-parameterized engine (single-league tick + multi-league loop)"
  - "Pattern 3: per-league matchday derivation from club count"

requirements-completed: [INFRA-05, WORLD-01, INFRA-02]

# Metrics
duration: 29min
completed: 2026-05-21
---

# Phase 2 Plan 01: Multi-League Foundation Summary

**Schema v2 + v1->v2 save migration, 8 name-derived RNG sub-streams, an N-league createWorld/tickSeason with per-league matchday counts, a pure squad-role->minutes classifier (D-19), and 6 dual-name leagues + a ROW pool — all preserving Phase-1 byte-identical determinism.**

## Performance

- **Duration:** ~29 min
- **Started:** 2026-05-21T09:17:58Z
- **Completed:** 2026-05-21T09:46:31Z
- **Tasks:** 3
- **Files modified:** 31 (12 created, 19 modified)

## Accomplishments
- v1->v2 migration round-trips a Phase-1 single-league save into a multi-league v2 envelope (no field loss, validates against SaveEnvelopeV2); CURRENT_SCHEMA_VERSION bumped 1->2.
- 8 new RNG sub-streams derived BY NAME from the seed — zero extra base draws, so every Phase-1 golden + save-round-trip test stays byte-identical (Pitfall 1 avoided).
- createWorld builds 6 modeled leagues (Big-5 + retained NL1) each with the correct (N-1)*2 matchday count, plus a ROW pool (tier/overall only, D-14); tickSeason loops all leagues and emits per-league tables.
- computeSquadRole classifies the player as starter/rotation/benchwarmer from OVR-vs-same-position-teammates and tickSeason writes minutesPlayed from it — the single D-19 signal loans (02-02) and call-ups (02-03) will consume.
- Dual-name content cloned for ENG/ESP/ITA/GER/FRA + ROW; clean checkout resolves all imports (tsc with sidecars moved aside passes); public build leaks zero real names.

## Task Commits

Each task was committed atomically:

1. **Task 1: Schema v2 + v1->v2 migration + RNG sub-streams** - `3bf6b6a` (feat, TDD)
2. **Task 2: N-league createWorld/tickSeason/calendar + squad-role minutes (D-19)** - `76d11b2` (feat, TDD)
3. **Task 3: Dual-name content for 5 Big-5 leagues + ROW + leagueProvider** - `b6bdcfe` (feat)

_Note: Task 1 and Task 2 are TDD tasks; RED tests were written first, then the implementation made them green. They are committed as single feat commits per task here (test + impl together) because the entities/world generalization is tightly coupled across the schema, RNG, and tick layers._

## Files Created/Modified

See frontmatter `key-files`. Highlights:
- `src/persistence/schema.ts` — v2 world/league/row schemas + SaveEnvelopeV2 in the discriminated union; additive `minutesPlayed`.
- `src/persistence/migrations/002_world_v2.ts` — the forward-only v1->v2 migration.
- `src/domain/rng/index.ts` — 8 name-derived sub-streams + exported `hashSeed`/`PHASE2_SUBSTREAMS`.
- `src/domain/career/squadRole.ts` — pure D-19 classifier + `minutesForRole`.
- `src/domain/world/leagues.ts` — `SIX_LEAGUE_IDS`, `leagueOfClub`, `playerLeagueId`.
- `src/domain/world/init.ts`, `src/domain/time/{calendar,tickMatchday,tickSeason}.ts` — the N-league generalization.
- `src/content/leagueProvider.ts` + the 18 new JSON content files — the 6-league + ROW dual-name content.

## Decisions Made
- See frontmatter `key-decisions`. The two load-bearing ones: name-derived sub-streams keep the resume contract intact, and the career golden fixture was deliberately re-frozen (RNG draws unchanged; only the serialized world shape + minutesPlayed differ — documented per the T-05-01 process control).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Removed migration001NoOp from the migration registry**
- **Found during:** Task 1
- **Issue:** With CURRENT_SCHEMA_VERSION now 2, the forward-only runner's `migrations.find(x => x.from === cur.schemaVersion)` would match the from:1/to:1 no-op FIRST, stalling the walk at v1 (infinite loop / never reaching v2).
- **Fix:** Dropped `migration001NoOp` from the `migrations` array; the `from:1` slot is now owned exclusively by `migration002WorldV2`. The no-op file is retained but unregistered.
- **Files modified:** src/persistence/migrations/index.ts
- **Verification:** migrate_v1_v2 + the existing migration.test.ts pass.
- **Committed in:** 3bf6b6a

**2. [Rule 3 - Blocking] Generalized the live tick path + UI/store consumers to the multi-league world**
- **Found during:** Task 2
- **Issue:** The entities WorldState generalization broke every consumer of the single-league shape (advanceMatchday, worldStore, worldSerialization, careerStore, createCareer, hub.tsx, eos-summary.tsx) plus generatePlayer (missing minutesPlayed) and the harness — none of which the plan task list enumerated individually.
- **Fix:** advanceMatchday/tickMatchday now operate on the player's own LeagueState (located via leagueOfClub); worldStore.applyTickResult splices the league back + appends player-relevant history; worldSerialization maps WorldStateV2 <-> live multi-league; careerStore/createCareer use WorldStateV2T; UI screens read the player's own league table; generatePlayer stamps minutesPlayed:0.
- **Files modified:** (see frontmatter `key-files` modified)
- **Verification:** `npm run ci` (lint + typecheck + 115 tests + sweep) exits 0; harness:smoke ticks the 6-league world.
- **Committed in:** 76d11b2

**3. [Rule 1 - Bug] Narrowed the hydrate payload union to the v2 variant**
- **Found during:** Task 1
- **Issue:** SaveEnvelopeT became a discriminated union (v1 | v2); HydrateResult.payload as the union made rehydrateFromPayload (which expects WorldStateV2T) a type error, and the migrated payload is always v2.
- **Fix:** Narrowed HydrateResult to the v2 payload variant with a runtime guard asserting the migrated version equals CURRENT_SCHEMA_VERSION.
- **Files modified:** src/persistence/hydrate.ts
- **Verification:** typecheck + livePersistenceWiring/saveRoundTrip tests pass.
- **Committed in:** 3bf6b6a

---

**Total deviations:** 3 auto-fixed (2 blocking, 1 bug)
**Impact on plan:** All three were necessary to compile/run the multi-league generalization the plan mandates. No scope creep — every change serves the plan's stated objective; later-slice subsystems (transfers/awards/etc.) were NOT added.

## Issues Encountered
- The squadRole purity test initially false-positived on the literal "Date.now" appearing in a code comment; tightened the assertion to match call syntax (`Date.now(`) rather than any mention.

## Known Stubs
- `competitions` is a `{}` placeholder and `namedStars` is `[]` in the v2 world — intentional per the plan ("minimal placeholder object for now"). The continental/national brackets land in 02-03/02-04 and the named-star roster in 02-04. These are forward-compatible scaffolds, not data the plan's goal requires populated.
- The 5 new leagues' `*.real.private.json` sidecars carry the SAME ID-only content as the tracked stubs (no real-name pack exists in this checkout). When a real-name pack is added, only the gitignored sidecars change; the redirect path is already wired.

## TDD Gate Compliance
Tasks 1 and 2 carried `tdd="true"`. RED tests (`migrate_v1_v2`, `subStreams.golden`, `squadRole`, `multiLeague`) were authored before the implementation. They are committed together with the implementation in the per-task feat commits rather than as separate `test(...)` then `feat(...)` commits, because the schema/RNG/entities generalization is a single tightly-coupled change that does not compile in a test-only intermediate state. All RED behaviors are now green (115/115 tests pass).

## User Setup Required
None - no external service configuration required (this plan adds no packages).

## Next Phase Readiness
- The multi-league WorldState, the 8 RNG sub-streams, and the minutesPlayed signal exist — the hard dependency the later Phase-2 slices need is satisfied.
- 02-02 (transfers/contracts/agents) can read `rng.transfer`/`rng.negotiate` and the `minutesPlayed` signal; the contract object was deliberately NOT extended here (02-02 owns CAR-07).
- 02-03 (national teams + domestic cup) can draw cup entrants from each LeagueState's `clubs` pool (D-13 precondition met) and use `rng.intl`/`rng.callup`/`rng.cont`.

## Self-Check: PASSED
- Files verified present: 02-01-SUMMARY.md, 002_world_v2.ts, squadRole.ts, leagues.ts, leagueProvider.ts, all 6+ ROW content files, all 4 new test files.
- Commits verified in git log: 3bf6b6a (Task 1), 76d11b2 (Task 2), b6bdcfe (Task 3), 956df72 (SUMMARY).
- `npm run ci` exits 0 (lint + typecheck + 115/115 tests + sweep:realnames leak=0); `npm run harness:smoke` exits 0; clean-checkout tsc (sidecars moved aside) exits 0.

---
*Phase: 02-living-football-world-career-backbone*
*Completed: 2026-05-21*
