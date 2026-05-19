---
phase: 01-foundations-first-playable-career
plan: 04a
type: execute
wave: 4
depends_on:
  - 01-03a
files_modified:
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
  - src/persistence/schema.ts
  - tests/domain/calendar.test.ts
  - tests/domain/seasonBoundary.test.ts
  - tests/domain/match.test.ts
  - tests/domain/match.golden.test.ts
  - tests/domain/endOfSeasonDelta.test.ts
  - tests/domain/npcs.test.ts
  - tests/persistence/worldSchemaCompat.test.ts
autonomous: true
requirements:
  - WORLD-02
  - INFRA-02
must_haves:
  truths:
    - "Eredivisie 18-club season generates exactly 34 matchdays × 9 fixtures = 306 fixtures (double round-robin); every pair plays home+away exactly once"
    - "Match resolver consumes rng.match for Poisson goal sampling; two seeded careers with identical choices produce byte-identical match outcomes (golden snapshot — SC5 prerequisite)"
    - "NPC squads (~25 per club, 18 clubs) are generated deterministically once at world-init from the world seed using tier-banded means + stddev (D-07); two createWorld('seed','NL1') calls produce byte-identical squads"
    - "End-of-season delta consumes minutes-played + age-vs-peak curve to produce attribute deltas (D-08); deltas clamp to [1,99]; the same hook absorbs Phase 3 training intensity later"
    - "WorldStateV1 schema expanded to hold squads/calendar/table/matchHistory; the new fields are .optional() AND tableState is RETAINED as z.unknown().optional() so 01-01a's golden-career-v1.json fixture still validates (no migration needed in Phase 1)"
    - "All domain code is pure — no React/RN/MMKV/UI/stores imports (eslint-plugin-boundaries enforced)"
  artifacts:
    - path: "src/domain/time/calendar.ts"
      provides: "Eredivisie 34-fixture double-round-robin (Berger table) generator; GameDate {season,week}; advance(); fixturesThisMatchday() → 9 fixtures"
      contains: "double-round-robin"
    - path: "src/domain/match/oneShotResolver.ts"
      provides: "resolveMatch(fixture, clubs, rng) → {homeGoals, awayGoals, playerLine} per CD-04 (Poisson)"
      contains: "samplePoissonInt"
    - path: "src/domain/match/poisson.ts"
      provides: "samplePoissonInt(rng, lambda) via Knuth's algorithm"
      contains: "Knuth"
    - path: "src/domain/npcs/generateClubSquad.ts"
      provides: "generateClubSquad({clubId, tier, rng}) → 25 NPC players with tier-banded attributes (D-07)"
      contains: "tier"
    - path: "src/domain/progression/endOfSeasonDelta.ts"
      provides: "endOfSeasonDelta(player, seasonMinutes, rng.world) → attribute deltas (D-08 hook)"
      contains: "ageCurve"
    - path: "src/domain/time/tickMatchday.ts"
      provides: "Pure-domain matchday tick (Pattern 2); TickResult {state, results[]}"
      contains: "TickResult"
    - path: "src/domain/time/tickSeason.ts"
      provides: "Pure-domain season tick composing 34 tickMatchday calls + season summary (incl avgAgeTopLeague for the 01-05 harness CSV)"
      contains: "tickSeason"
    - path: "src/domain/world/init.ts"
      provides: "createWorld({leagueId, rng}) → initial WorldState (squads + calendar + empty table)"
      contains: "createWorld"
    - path: "src/persistence/schema.ts"
      provides: "WorldStateV1 expanded (squads/calendar/table/matchHistory .optional()) + tableState retained as z.unknown().optional() for Phase-1 backward compat"
      contains: "matchHistory"
    - path: "tests/persistence/worldSchemaCompat.test.ts"
      provides: "Acceptance test: 01-01a golden-career-v1.json fixture validates against the expanded WorldStateV1 schema"
      contains: "golden-career-v1"
  key_links:
    - from: "src/domain/time/tickMatchday.ts"
      to: "src/domain/match/oneShotResolver.ts"
      via: "calls resolveMatch for each fixture in fixturesThisMatchday()"
      pattern: "resolveMatch"
    - from: "src/domain/world/init.ts"
      to: "src/domain/npcs/generateClubSquad.ts"
      via: "calls generateClubSquad per club (consumes rng.world)"
      pattern: "generateClubSquad"
    - from: "src/domain/time/tickSeason.ts"
      to: "src/domain/progression/endOfSeasonDelta.ts"
      via: "applies EOS delta at week 34"
      pattern: "endOfSeasonDelta"
---

<objective>
Implement the complete pure-domain match engine: calendar (double round-robin), one-shot Poisson match resolver, NPC squad generator, league-table aggregator, matchday/season ticks, end-of-season delta, and world init. This is the first half of the original 01-04 (split per checker scope-sanity warning) — it produces NO UI; 01-04b builds the career screens + commands + flavor on top. Plan 04a delivers the WORLD-02 domain core and lays the SC5 determinism foundation (per-match golden snapshot).

Purpose: the domain core is the load-bearing reproducibility contract — every match outcome must be byte-identical from a seed. Plan 04a also expands the persistence WorldStateV1 schema while preserving backward compatibility with 01-01a's golden fixture (the explicit `tableState` retention + an acceptance test) so the schema change does not break the Phase-1 save anchor or require a migration.

Output: 10 domain modules + the expanded WorldStateV1 schema + the backward-compat acceptance test + domain tests (calendar, season boundary, match, match golden, NPC, EOS delta) proving SC5-grade byte-identical determinism.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/01-foundations-first-playable-career/01-CONTEXT.md
@.planning/phases/01-foundations-first-playable-career/01-RESEARCH.md
@.planning/phases/01-foundations-first-playable-career/01-PATTERNS.md
@.planning/phases/01-foundations-first-playable-career/01-VALIDATION.md
@.planning/phases/01-foundations-first-playable-career/01-03a-SUMMARY.md
@CLAUDE.md

<interfaces>
- Pure-domain tick (Pattern 2): 01-RESEARCH.md L506-528 + 01-PATTERNS.md L705-738
- Match resolver (CD-04): 01-RESEARCH.md L915-958 + 01-PATTERNS.md L564-614
- NPC squad generation (D-07): 01-RESEARCH.md §"Open Questions (RESOLVED)" Q5 (squads once at world-init, deltas at season boundaries, no NPC transfers in Phase 1)
- End-of-season delta (D-08): RESEARCH.md L34 + CONTEXT.md D-08 (minutes + age curve)
- match.golden.test.ts: 01-PATTERNS.md L1122-1153
- Rng resume contract: 01-01a's `src/domain/rng/index.ts` `snapshot()`/`fromSnapshot()` (LOCKED in 01-01a Task 4) — domain ticks consume the live Rng; the command layer (01-04b) reconstructs it via fromSnapshot on resume

Plan 04a depends on 01-03a (PlayerV1 fully realized, attribute math, generatePlayer, leagueProvider, 18-club roster). It runs in Wave 4 alongside 01-03b — NO file overlap (04a is domain + persistence + tests; 03b is ui + stores). Both could touch `src/persistence/schema.ts`? NO — 03b does not edit schema.ts; only 04a expands WorldStateV1. 03a already tightened PlayerV1 in Wave 3. No conflict.
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Implement the pure-domain match engine (calendar, match resolver, Poisson, NPC squad gen, league table, ticks, EOS delta, world init) + expand WorldStateV1 with backward-compat for the 01-01a fixture. Write golden tests proving SC5 byte-identical determinism.</name>
  <files>
    src/domain/time/calendar.ts
    src/domain/time/tickMatchday.ts
    src/domain/time/tickSeason.ts
    src/domain/time/leagueTable.ts
    src/domain/match/oneShotResolver.ts
    src/domain/match/poisson.ts
    src/domain/match/playerLine.ts
    src/domain/npcs/generateClubSquad.ts
    src/domain/progression/endOfSeasonDelta.ts
    src/domain/world/init.ts
    src/persistence/schema.ts
    tests/domain/calendar.test.ts
    tests/domain/seasonBoundary.test.ts
    tests/domain/match.test.ts
    tests/domain/match.golden.test.ts
    tests/domain/endOfSeasonDelta.test.ts
    tests/domain/npcs.test.ts
    tests/persistence/worldSchemaCompat.test.ts
  </files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md L506-528 (Pattern 2 Deterministic Pure-Domain Tick verbatim)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md L915-958 (CD-04 match-outcome math verbatim — tunable constants flagged)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L564-614 (oneShotResolver verbatim)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L705-738 (tickMatchday verbatim)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L1122-1153 (match.golden.test.ts verbatim)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Open Questions (RESOLVED)" Q5
    .planning/phases/01-foundations-first-playable-career/01-CONTEXT.md D-07 + D-08
    .planning/phases/01-foundations-first-playable-career/01-VALIDATION.md L57-70 (Wave-0 test files)
    src/persistence/schema.ts (01-03a tightened PlayerV1; 04a expands WorldStateV1) + tests/fixtures/golden-career-v1.json (01-01a — the backward-compat anchor)
    src/domain/rng/index.ts (01-01a — Rng with named streams + snapshot/fromSnapshot)
    src/domain/attributes/* + src/domain/creation/generatePlayer.ts (01-03a — NPC gen mirrors the player-gen baseline)
  </read_first>
  <behavior>
    - Test 1 (calendar.test.ts): 18-club season = exactly 34 matchdays, exactly 9 fixtures/matchday, 306 fixtures total.
    - Test 2 (calendar.test.ts): for every pair (a,b), exactly one home=a/away=b and one home=b/away=a fixture per season.
    - Test 3 (seasonBoundary.test.ts): Calendar.advance() at week 34 → {season:N+1, week:1}, resets the table.
    - Test 4 (match.test.ts): resolveMatch is deterministic from rng.match — two calls with Rng('seed') produce byte-identical MatchResult.
    - Test 5 (match.test.ts): home advantage produces statistically more home goals over 1000 matches (`avg(home)/avg(away) > 1.1` with HOME_ADVANTAGE_GOALS=0.3).
    - Test 6 (match.golden.test.ts): snapshot — `resolveMatch(fixtureA, clubs, Rng('phase1-golden-fixture'))` matches a committed snapshot; re-run identical.
    - Test 7 (npcs.test.ts): generateClubSquad('club.eredivisie.AJX', tier=1, Rng('seed')) → 25 NpcPlayer all attrs in [1,99]; tier-1 OVR average in [75,85].
    - Test 8 (npcs.test.ts): determinism — two calls same args → byte-identical squads.
    - Test 9 (endOfSeasonDelta.test.ts): 17yo + 3400 min → positive deltas; 32yo same minutes → mixed/negative (aging ~28-30).
    - Test 10 (endOfSeasonDelta.test.ts): no attribute ever leaves [1,99] after delta.
    - Test 11 (worldSchemaCompat.test.ts): `SaveEnvelope.parse(require('tests/fixtures/golden-career-v1.json'))` succeeds against the EXPANDED WorldStateV1 schema (the 01-01a fixture, whose world has `tableState:{}` and no squads/calendar, still validates).
  </behavior>
  <action>
    **A. Calendar (`src/domain/time/calendar.ts`):** Calendar class managing {season, week} + fixtures. Constructor takes `clubs: string[]` (18 IDs) and produces a double round-robin via a **Berger table** (~30 lines). Methods: `fixturesThisMatchday(): Fixture[]` (9 for `this.week`), `advance(): Calendar` (week+1, or season+1/week=1 at 34), `currentDate` getter. `Fixture = {id, season, week, homeId, awayId}`.

    **B. Match resolver (`src/domain/match/`):** Write `poisson.ts`: `samplePoissonInt(rng: Prando, lambda): number` via Knuth verbatim PATTERNS.md L604-609. Write `oneShotResolver.ts` verbatim PATTERNS.md L568-610 with tunable constants `HOME_ADVANTAGE_GOALS=0.3`, `BASELINE_XG=1.3`, `DIFF_SCALE=30` (starter values per RESEARCH.md A5; 01-05's harness verifies the season table). Signature `resolveMatch(fixture, clubs, rng: RngBundle): MatchResult` — internally consumes `rng.match`. Helpers in oneShotResolver/playerLine: `avgFaceForPositionGroup(squad, 'attack'|'defense')`; `resolvePlayerLine(fixture, h, a, hGoals, aGoals, rng): PlayerLine | null` (minutes always 90 in Phase 1, goals/assists binomial weighted by Finishing/Vision, rating 1-10). Determinism per RESEARCH.md L958: both consume rng.match sequentially within resolveMatch; flavor is picked LATER by 01-04b from rng.flavor.

    **C. League table (`src/domain/time/leagueTable.ts`):** `applyResultsToTable(table, results): LeagueTable` — win=3/draw=1/loss=0, sort by points/GD/GF/clubId (deterministic tiebreak), pure (returns new table).

    **D. Ticks (`src/domain/time/`):** `tickMatchday.ts` verbatim PATTERNS.md L710-735 — `(state, rng) => TickResult{state, results}`: fixtures → resolveMatch each → applyResultsToTable → append matchHistory → advance calendar. `tickSeason.ts`: composes 34 tickMatchday; at week 34 call `endOfSeasonDelta(player, seasonMinutes, rng.world)`, apply, decrement `player.contract.yearsRemaining`, reset calendar. Return `TickSeasonResult{state, summary:{topScorerGoals, tableWinnerId, playerSeasonStats, deltaCallouts, avgAgeTopLeague}}`. **Include `avgAgeTopLeague` in summary** (mean age of all tier-1 club squads) — 01-05's harness CSV consumes it; this avoids 01-05 having to back-edit 04a.

    **E. NPC squad generator (`src/domain/npcs/generateClubSquad.ts`):** D-07 tier-banded deterministic generation. Per-tier mean OVR (stddev 5): tier 1 → 78, tier 2 → 73, tier 3 → 68, tier 4 → 64, tier 5 → 60. Per club: 25 NpcPlayer (3 GK, 8 def, 8 mid, 6 att). Sample 28 sub-stats from a normal distribution around tier mean ± position adjustment (mirror 01-03a's player-gen baseline), apply computeOvr, re-sample if outside ±2 of tier mean (cap 3 re-samples). Age: tier-1 mean 26 (18-32 mix), tier-5 mean 22. Contract: random 1-4 years (rng.world). Signature `generateClubSquad({clubId, tier, rng}): NpcPlayer[]`. Deterministic (test 8).

    **F. End-of-season delta (`src/domain/progression/endOfSeasonDelta.ts`):** D-08 hook. Input `{player, seasonMinutes, rng}`; output `{deltas, newAttributes}`. `minutesFactor = clamp(0,1, seasonMinutes/3400)`; `ageFactor = ageCurve(age)` (age<28 → +1; 28-30 → 0; >30 → -1 - (age-30)*0.2); per sub-stat `delta = round(minutesFactor*ageFactor*(1 + rng.world.next()*0.5))`; apply + clamp [1,99]. Phase 3 training intensity multiplies minutesFactor via the same hook.

    **G. World init (`src/domain/world/init.ts`):** `createWorld({leagueId:'league.NL1', rng}): WorldState` — loads via `leagueProvider.loadLeague`, calls `generateClubSquad` per club (rng.world), builds `new Calendar(clubIds)`, empty 18-row table. Called by 01-03b/01-04b's createCareer. The user-player is inserted into their club's squad (replace lowest-OVR same-position NPC) — 01-04b wires this insertion point; expose an `insertPlayerIntoSquad(state, player, clubId): WorldState` helper here so the command and 01-05's golden test both call the same function.

    **H. Schema expansion + BACKWARD COMPAT (`src/persistence/schema.ts`) — checker task_completeness warning:** Expand `WorldStateV1` from 01-01a's `tableState: z.unknown()` stub to a full schema:
    - `clubs: z.array(z.string())`
    - `squads: z.record(z.string(), z.array(NpcPlayerV1)).optional()`
    - `calendar: z.object({ season: z.number().int(), week: z.number().int(), fixtures: z.array(FixtureV1) }).optional()`
    - `table: z.object({ rows: z.array(LeagueTableRowV1) }).optional()`
    - `matchHistory: z.array(MatchResultV1).optional()`
    - **EXPLICITLY RETAIN `tableState: z.unknown().optional()` through Phase 1** for backward compat with 01-01a's `golden-career-v1.json` fixture (whose world carries `tableState:{}` and none of the new fields). All new fields are `.optional()` so the prior v1 payload still validates WITHOUT a new migration (schema change is additive + forward-only).
    - `NpcPlayerV1` mirrors PlayerV1's 28-sub-stat shape (reuse `subStatsZodObject()` from 01-03a).
    - Add a code comment: **"Phase-2 migration handoff: a future Phase 2 v1→v2 migration will deprecate `tableState` and make squads/calendar/table/matchHistory required."** Record the same in the SUMMARY.
    - Save-size note: 18 clubs × 25 NPCs × 28 sub-stats ≈ 12,600 numbers ≈ ~50 KB serialized — within MMKV comfort (D-15). If a full-season save exceeds ~500 KB, 01-04b's SUMMARY flags it for Phase 2 SQLite split.

    Write `tests/persistence/worldSchemaCompat.test.ts` (the checker-required acceptance test): assert `SaveEnvelope.parse(require('../fixtures/golden-career-v1.json'))` succeeds against the expanded schema (test 11). This proves the schema expansion did NOT invalidate the Phase-1 anchor.

    **I. Test files (Wave-0 gaps):** calendar.test.ts (4), seasonBoundary.test.ts, match.test.ts (5), match.golden.test.ts (2 from PATTERNS.md L1132-1153), npcs.test.ts (4), endOfSeasonDelta.test.ts (3), worldSchemaCompat.test.ts (1).
  </action>
  <verify>
    <automated>npx tsc --noEmit &amp;&amp; npx eslint src/domain src/persistence --max-warnings 0 &amp;&amp; npx jest tests/domain tests/persistence/worldSchemaCompat --bail --silent</automated>
  </verify>
  <acceptance_criteria>
    - calendar generates 306 fixtures (34×9) for the 18-club season (calendar.test.ts test 1)
    - double round-robin invariant holds (calendar.test.ts test 2)
    - `match.golden.test.ts` byte-identical-snapshot passes (SC5 prerequisite)
    - `oneShotResolver.ts` consumes `rng.match` (assert `grep -E "rng\.match" src/domain/match/oneShotResolver.ts`)
    - `generateClubSquad` produces 25 NpcPlayer per call (npcs.test.ts test 7) and is deterministic (test 8)
    - `endOfSeasonDelta` produces positive deltas for 17yo + never out-of-bound (endOfSeasonDelta.test.ts)
    - `src/persistence/schema.ts` WorldStateV1 contains `squads`, `calendar`, `table`, `matchHistory` AND RETAINS `tableState` (assert `grep -cE "(squads|calendar|table|matchHistory):" src/persistence/schema.ts` >= 4 AND `grep -c "tableState" src/persistence/schema.ts` >= 1)
    - `src/domain/time/tickSeason.ts` summary includes `avgAgeTopLeague` (assert `grep -c "avgAgeTopLeague" src/domain/time/tickSeason.ts` >= 1)
    - `tests/persistence/worldSchemaCompat.test.ts` passes — 01-01a golden fixture validates against the expanded schema
    - boundaries: `npx eslint src/domain` exits 0 (no UI/storage imports in domain)
    - `npx tsc --noEmit` exits 0
  </acceptance_criteria>
  <done>Pure-domain match engine fully implemented; SC5 per-match golden snapshot reproducible from seed; WorldStateV1 expanded with squads/calendar/table/matchHistory as optional + tableState RETAINED, and the 01-01a golden fixture still validates (no migration needed); avgAgeTopLeague in tickSeason summary for the 01-05 harness; boundaries rule passes.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| EOS delta → player.attributes | Mutating user attributes; clamp [1,99] enforced |
| MatchResult / squad → persisted WorldState | Domain output crosses to the Zod-validated save shape |
| Schema expansion ← prior v1 fixture | The expanded schema must still accept the 01-01a anchor (backward compat) |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-04a-01 | Tampering | EOS delta produces out-of-range attribute | mitigate | endOfSeasonDelta clamps every sub-stat to [1,99]; endOfSeasonDelta.test.ts + npcs.test.ts verify |
| T-04a-02 | Tampering | Schema expansion invalidates the Phase-1 golden fixture | mitigate | New fields `.optional()`, `tableState` retained as `z.unknown().optional()`, and `worldSchemaCompat.test.ts` asserts the fixture still validates — no migration needed |
| T-04a-03 | Tampering | Match outcome non-determinism (Math.random / Date.now leak) | mitigate | resolveMatch takes the Rng (no internal creation); boundaries rule + `no-restricted-properties` (Math.random) from 01-01a; match.golden.test.ts proves reproducibility |
| T-04a-04 | Denial of Service | NPC re-sample infinite loop | mitigate | generateClubSquad capped at 3 re-samples; calendar bounded by week<=34 |
</threat_model>

<verification>
1. `npx tsc --noEmit` exits 0.
2. `npx eslint src/domain src/persistence --max-warnings 0` exits 0 (boundaries preserved).
3. `npx jest tests/domain tests/persistence/worldSchemaCompat --bail` exits 0 — calendar/season/match/golden/npcs/delta + the backward-compat test all green.
4. `npx jest tests/domain/match.golden` proves the SC5 prerequisite (per-match byte-identical).
5. The 01-01a golden fixture still validates (worldSchemaCompat.test.ts) — the schema anchor is preserved.
</verification>

<success_criteria>
- The Eredivisie season generates 306 fixtures (double round-robin); ticks compose correctly.
- Match outcomes are byte-identical from a seed (per-match golden); the EOS delta improves a 17yo and never breaches [1,99].
- NPC squads generate deterministically once at world-init.
- WorldStateV1 holds the full season state with new fields optional; `tableState` retained; the 01-01a golden fixture still validates against the expanded schema (acceptance test green).
- `src/domain/` is import-clean per boundaries.
</success_criteria>

<output>
Create `.planning/phases/01-foundations-first-playable-career/01-04a-SUMMARY.md`. Record:
- Observed top-club and bottom-club point totals at season end (CD-04 tuning — RESEARCH.md L958 target: 70-80 top, 20-30 bottom; report ACTUAL). If far off, note the constants for 01-04b/01-05 to tune.
- The `createWorld`/`insertPlayerIntoSquad`/`tickMatchday`/`tickSeason` signatures (01-04b commands + 01-05 golden test consume these verbatim).
- Confirmation `avgAgeTopLeague` is in the tickSeason summary (01-05 CSV column).
- The Phase-2 migration handoff note: WorldStateV1 fields added with `.optional()` + retained `tableState` that Phase 2's v1→v2 migration must tighten/deprecate.
- Files 01-04b will edit: `src/stores/*` (worldStore, commands), `src/ui/screens/career/*`, `src/i18n/locales/en/{ui,flavor}.json` — NO domain/schema files (04a is final for domain in Phase 1).
</output>
