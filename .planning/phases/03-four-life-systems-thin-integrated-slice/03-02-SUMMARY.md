---
phase: 03-four-life-systems-thin-integrated-slice
plan: 02
subsystem: events
tags: [event-engine, zod, prando, discriminated-union, exhaustive-switch, determinism, cascade, stateful-arcs]

# Dependency graph
requires:
  - phase: 03-01
    provides: "Condition/Effect DSL allow-list (z.discriminatedUnion('op')); LifeStateV3/ArcStateV3/PartnerV3 schema; Phase-3 rng sub-streams (rng.lifeRoll + 5 others); v2->v3 life migration"
provides:
  - "EventDef Zod schema (id regex, systemId, severity, when, weight/variantCount defaults, 1-4 choices)"
  - "buildReadModel — pure RNG-free flatten of life+player+world into a queryable ReadModel"
  - "evalCondition exhaustive switch over every Condition op + evalAll (D-05 organic gating)"
  - "applyEffects exhaustive switch emitting ordered CascadeStep[] (D-03) + generic stateful arcs (D-04)"
  - "selectEvents deterministic gating -> weighted pick (<=1 major + <=2 minor, CD-03) -> variant index (D-06b)"
  - "runLifeBeat(life, player, world, rng, defs) -> { life', cascadeSteps, firedEvents, interrupts, minorEvents }"
  - "SCHEDULE_ARC reserved arc for schedule_event follow-ups (data[eventId] = fireAtBeat)"
affects: [03-03, 03-04, 03-05, 03-07]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Exhaustive discriminated-union switch with `never` default (compile-error + runtime-throw on unhandled verb)"
    - "Pure deterministic evaluator (life,player,world,rng,defs) -> (life',cascadeSteps[]) with injected Prando sub-stream"
    - "Generic stateful arcs: start/end/set_arc_data/schedule_event drive Record<arcId,ArcState> with NO per-arc code"
    - "Scheduled follow-ups stored as data[eventId]=fireAtBeat under a reserved __scheduled arc (fits Record<string,number>)"

key-files:
  created:
    - src/domain/events/eventDef.ts
    - src/domain/events/readModel.ts
    - src/domain/events/evaluate.ts
    - src/domain/events/apply.ts
    - src/domain/events/select.ts
    - src/domain/events/engine.ts
    - tests/unit/events/evaluate.test.ts
    - tests/unit/events/apply.test.ts
    - tests/unit/events/select.test.ts
    - tests/unit/events/engine.test.ts
  modified: []

key-decisions:
  - "schedule_event follow-ups live under a reserved __scheduled arc as data[eventId]=fireAtBeat — fits ArcStateV3.data's Record<string,number> with no schema change"
  - "Major events are NOT auto-resolved by runLifeBeat — returned as interrupts for the player to choose in 03-05; only minor events auto-apply their first choice"
  - "modify on age/form/fitness is a narrate-only no-op in apply.ts (no persisted home in `life`); 03-05 routes those to player/match state"
  - "season_phase condition is permissive (returns true) until 03-05 wires the live world clock into the read-model"
  - "grant_entity / resolve_affair_discovery / apply_divorce_settlement do generic state mutation here; 03-03/03-04 own the procedural-generation + settlement math"

patterns-established:
  - "Exhaustive switch + never guard is the SC5 injection-proof guarantee end-to-end (Zod allow-list at parse-time + compile/runtime exhaustiveness at apply-time)"
  - "All life randomness flows from rng.lifeRoll passed into pure functions — never sampled in read-model or render (determinism discipline, RESEARCH Pitfall 1)"

requirements-completed: [CONTENT-01]

# Metrics
duration: ~30min
completed: 2026-05-21
---

# Phase 3 Plan 02: Shared EventEngine Summary

**Pure, headless-safe EventEngine — Zod EventDef + read-model + exhaustive condition evaluator + ordered-cascade effect applier + deterministic weighted selector + `runLifeBeat` orchestrator, proven by 38 unit tests independent of any authored corpus.**

## Performance

- **Duration:** ~30 min
- **Started:** 2026-05-21T15:55Z
- **Completed:** 2026-05-21T16:24Z
- **Tasks:** 3 (all TDD)
- **Files modified:** 10 created (6 source + 4 test), 0 modified

## Accomplishments
- The load-bearing EventEngine substrate (RESEARCH §Summary) exists as PURE TypeScript: `(life, player, world, rng, defs) → (life', cascadeSteps[], firedEvents, interrupts, minorEvents)`.
- D-05 organic gating proven: a `has_partner`-gated event does NOT fire when partner is null; `evalAll` requires ALL conditions to pass.
- D-03 narrated cascade proven: a multi-effect affair-discovered choice (modify reputation → terminate sponsors → modify netWorth) emits an ORDERED `cascadeSteps` array.
- D-04 generic stateful arcs proven: start/end/set_arc_data/schedule_event drive an arbitrary arc id with no bespoke per-arc code; scheduled follow-ups surface when their `fireAtBeat` arrives.
- D-06b variant selection proven: deterministic same-seed pick of event ids AND variant indices in `[1, variantCount]`.
- SC5 end-to-end: exhaustive switches with `never` defaults make an unhandled (forged) verb a compile error AND a runtime throw, layered on 03-01's Zod allow-list (T-03-04).
- Determinism preserved: golden multi-league career test still byte-identical (engine not yet wired into the football loop).

## Task Commits

Each task was committed atomically (TDD: test-and-impl together per task):

1. **Task 1: EventDef schema + read-model + exhaustive condition evaluator** - `4436f56` (feat) — 16 tests
2. **Task 2: Effect applier with narrated cascade steps + stateful arcs** - `5275e07` (feat) — 11 tests
3. **Task 3: Deterministic event selector + runLifeBeat orchestrator** - `2adb72d` (feat) — 11 tests

## Files Created/Modified
- `src/domain/events/eventDef.ts` - Zod EventDef (id regex `^evt\.[a-z]+\.[a-z0-9_]+$`, systemId/severity enums, when[], weight/variantCount defaults, 1-4 choices)
- `src/domain/events/readModel.ts` - `buildReadModel` pure flatten of life+player+world into `{ stats, relationships, flags, arcs, sponsors, injury }`
- `src/domain/events/evaluate.ts` - `evalCondition` exhaustive switch over every Condition op + `never` guard; `evalAll` (D-05)
- `src/domain/events/apply.ts` - `applyEffects` exhaustive switch emitting ordered `CascadeStep[]`; `SCHEDULE_ARC` constant; injury/proneness/arc state mutation
- `src/domain/events/select.ts` - `selectEvents` gating + due follow-ups → weighted pick (≤1 major + ≤2 minor) → variant index; `MAX_MINOR_PER_BEAT`
- `src/domain/events/engine.ts` - `runLifeBeat` orchestrator + `FiredEvent`/`RunLifeBeatResult` types
- `tests/unit/events/{evaluate,apply,select,engine}.test.ts` - 38 unit tests across the four pipeline stages

## Decisions Made
- **schedule_event follow-ups stored under a reserved `__scheduled` arc** as `data[eventId] = fireAtBeat`. The DSL's `schedule_event` carries `eventId` + `inBeats`, and `ArcStateV3.data` is `Record<string, number>` — encoding the absolute fire beat as the numeric value fits the existing schema with NO change. The selector reads it back to force-surface due events (D-04 arc continuation).
- **Major events are NOT auto-resolved.** `runLifeBeat` auto-applies the first choice of MINOR events only (collecting cascade steps); MAJOR events are returned as `interrupts` for the player to choose in the modal — 03-05 wires the choice→`applyEffects`. This matches D-06 mixed-severity presentation (interrupt modal vs Life-tab badge).
- **`modify` on `age`/`form`/`fitness` is a narrate-only no-op** in `apply.ts` (those signals have no persisted home in the `life` block — they live on player/match state). The cascade step still narrates the intent so 03-05 can route the real mutation. `reputation`/`mental` clamp to [0,100]; `netWorth` is unbounded incl. negative (risk-of-ruin).
- **`season_phase` condition is permissive (returns `true`)** until 03-05 surfaces the live world clock into the read-model — chosen so the engine never silently swallows a beat that should fire.
- **High-level resolvers (`grant_entity`, `resolve_affair_discovery`, `apply_divorce_settlement`) do generic state mutation here** (flag/clear-partner/end-arc + narrate); 03-03/03-04 own the procedural-generation, exposure-roll, and proportional-split math. `apply_injury` exposes `RECOVERY_MATCHDAYS` so 03-04 wires the precise recovery + proneness-drift formula.

## Deviations from Plan

None - plan executed exactly as written. All three tasks built the files and behaviors specified; acceptance criteria met (exhaustive switches compile with `never` guards, organic gating asserted, EventDef rejects bad id + empty choices, ordered cascade asserted, ≤1 major/beat asserted, lint 0 — engine imports nothing outside domain + zod + schema types).

## Issues Encountered
- **Jest `testPathIgnorePatterns` excludes `/.claude/`** (a Phase-1 fix to stop leftover worktree copies doubling test collection). Since this worktree itself lives under `.claude/worktrees/`, jest collected 0 tests by default. Resolved by running the test runner with `--testPathIgnorePatterns="/node_modules/"` for in-worktree verification — a test-invocation concern only; no source change. On the merged main checkout the default pattern works normally.

## User Setup Required
None - no external service configuration required. No packages installed (T-03-SC: zero packages this plan).

## Next Phase Readiness
- **03-03 (relationships/money/image)** and **03-04 (health/injury)** can now plug their procedural-generation + math hooks into the generic `grant_entity` / `apply_injury` / resolver effects; the engine + arcs/flags substrate is proven.
- **03-05 (UI wiring)** can call `runLifeBeat` from the `advanceMatchday` season cadence, render `interrupts` as modals (wiring choice→`applyEffects`), `minorEvents` as a badge queue, and `cascadeSteps` as the signature cascade card.
- **03-07 (≥150-event corpus + harness)** can author EventDef JSON against the validated schema and run the engine headlessly in `tools/balance-sim` (no store/ui imports).
- CONTENT-01 engine substrate is proven by 38 unit tests independent of any authored corpus.

## Self-Check: PASSED

All six source files + four test files exist on disk; all three task commits (`4436f56`, `5275e07`, `2adb72d`) are present in `git log`. 48 events tests pass (38 new + 10 from 03-01's dsl.test.ts), tsc 0, lint 0, golden determinism unaffected.

---
*Phase: 03-four-life-systems-thin-integrated-slice*
*Completed: 2026-05-21*
