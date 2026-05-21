---
phase: 03-four-life-systems-thin-integrated-slice
plan: 08
subsystem: life-events-runtime
tags: [gap-closure, events, corpus-wiring, reputation-tier, schedule-arc, integration, CR-01, CR-02]
requires:
  - "03-01: frozen EventDef + Condition/Effect allow-list DSL (eventDef.ts)"
  - "03-02: runLifeBeat engine + selectEvents + applyEffects + evaluate (pure, headless-safe)"
  - "03-03: reputation.ts canonical reputationTier + sponsors tier gating"
  - "03-05: lifeBeat command envelope (runLifeBeatCommand / resolveLifeEvent)"
  - "03-07: 163-event starter corpus across 12 per-system JSON files"
provides:
  - "loadEventCorpus() — RN-safe (static-import + Zod-validated) loader returning the 163-event EventDef[] for the live bundle"
  - "loadEventDefs() in lifeBeat.ts now returns the wired corpus (no longer the permanent [] stub) — the LIVE game fires authored life events (SC1 + SC3 live playability)"
  - "evaluate.ts reputation_tier_gte gates on the canonical reputationTier (35/55/75) — event gating and sponsor gating agree at every tier boundary (CR-01 closed)"
  - "selectEvents returns SelectResult { selected, clearedScheduleIds }; engine.ts consumes it to drop fired scheduled ids from arcs[SCHEDULE_ARC].data — a scheduled follow-up fires exactly once (CR-02 closed)"
  - "live-path integration proof (lifeEventsFire.test.ts): events fire, schedule fires once, affair->reputation->sponsor cascade observable end-to-end"
affects:
  - "src/domain/events/select.ts (return-shape change rippled to engine.ts + select.test.ts)"
  - "src/domain/events/engine.ts (consumes clearedScheduleIds; new SCHEDULE_ARC import)"
  - "src/stores/commands/lifeBeat.ts (loadEventDefs wired; stale comments updated)"
tech-stack:
  added: []
  patterns:
    - "RN-safe content load = static `import x from './x.json'` (mirrors leagueProvider.ts) + EventDef.parse at load — never node:fs / tools/ in the app bundle"
    - "select.ts stays a PURE selector: it REPORTS clearedScheduleIds, the engine performs the deletion (fire-once consumed on FIRE, not merely on due, so a CD-03-capped due-but-unselected follow-up keeps its slot)"
    - "Single canonical reputationTier shared by event gating (evaluate.ts) and the sponsor economy (sponsors.ts) — no divergent local threshold tables"
    - "Live-path integration test drives runLifeBeatCommand/resolveLifeEvent (the wired store path), constructing preconditions via setLife per plan guidance — proving the pipeline, not a specific RNG roll"
key-files:
  created:
    - src/content/events/eventCorpus.ts
    - tests/integration/lifeEventsFire.test.ts
  modified:
    - src/domain/events/evaluate.ts
    - src/domain/events/select.ts
    - src/domain/events/engine.ts
    - src/stores/commands/lifeBeat.ts
    - tests/unit/events/evaluate.test.ts
    - tests/unit/events/select.test.ts
decisions:
  - "CR-02 clears a scheduled id on FIRE (selected this beat) rather than on DUE — a follow-up outcompeted by the CD-03 single-major/two-minor cap stays scheduled for a later beat instead of being silently dropped; a follow-up that fires is removed and can never re-fire forever (T-03-08-02 DoS mitigation)"
  - "selectEvents return shape changed from SelectedEvent[] to SelectResult { selected, clearedScheduleIds }; engine.ts is the sole src consumer that performs the schedule deletion (select stays pure — does not mutate the ReadModel)"
  - "eventCorpus.ts memoizes the parsed corpus at module level (parse once per session) — correctness-neutral micro-optimization"
metrics:
  duration: ~30m
  tasks: 3
  files_created: 2
  files_modified: 6
  completed: 2026-05-21
---

# Phase 3 Plan 08: Life-Events Runtime Gap Closure Summary

Wired the authored 163-event corpus into the LIVE app and fixed the two coupled domain defects (CR-01 divergent reputation tiers, CR-02 infinite scheduled re-fire) so SC1 (relationships/affair/divorce) and SC3 (reputation/sponsor gating/beef) are now playable on the real runtime, not just in the harness.

## What Was Built

Three tightly-coupled gaps from `03-VERIFICATION.md`, fixed in dependency order:

1. **CR-01 — unified reputation tiers (pure domain).** Deleted `evaluate.ts`'s divergent local `REPUTATION_TIER_THRESHOLDS` (40/65/85) and its private `reputationTier`; imported the canonical `reputationTier` from `@/domain/life/image/reputation` (35/55/75). The `reputation_tier_gte` gate now agrees with the sponsor economy at every boundary. Verified by new boundary cases at rep 34/35/54/55/74/75 and an explicit "tier-3 at rep 60 agrees with `reputationTier(60)`" assertion.

2. **CR-02 — scheduled follow-ups fire exactly once (pure domain).** `selectEvents` now returns `SelectResult { selected, clearedScheduleIds }`; `engine.ts` consumes `clearedScheduleIds` and drops those ids from the next life state's `arcs[SCHEDULE_ARC].data`. select.ts stays a pure selector (reports, never mutates). Clearing happens on FIRE, not merely on DUE, so a follow-up the CD-03 cap left unselected this beat stays scheduled.

3. **Gap 1 — corpus wired into the live app (integration).** New `src/content/events/eventCorpus.ts` statically imports the 12 corpus JSON files (the leagueProvider pattern), concatenates them in the Node-loader's byte-identical stable order, and `EventDef.parse`s each (load-time injection-proof guarantee). `lifeBeat.ts`'s `loadEventDefs()` returns `loadEventCorpus()` instead of `[]`.

A live-path integration test (`tests/integration/lifeEventsFire.test.ts`) drives `runLifeBeatCommand`/`resolveLifeEvent` and asserts: (a) real `evt.`-prefixed events surface via `pendingLifeEvent`/`lifeBadgeQueue`, (b) a scheduled `affair_exposure_check` fires exactly once and is cleared from `SCHEDULE_ARC`, (c) the affair → reputation → sponsor cascade drops reputation AND terminates the sponsor deal end-to-end through the live store.

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Unify reputation tiers (CR-01) + consume fired schedule (CR-02) | `37b8934` | evaluate.ts, select.ts, engine.ts, evaluate.test.ts, select.test.ts |
| 2 | RN-safe corpus loader + wire into loadEventDefs() | `450cd1d` | eventCorpus.ts (new), lifeBeat.ts |
| 3 | Live-path integration proof | `1b1847d` | lifeEventsFire.test.ts (new) |

## Deviations from Plan

**1. [Rule 3 - Blocking] selectEvents return-shape ripple required editing engine.ts**
- **Found during:** Task 1
- **Issue:** The plan's `files_modified` listed `select.ts` for CR-02 but noted the actual schedule clearing happens in `engine.ts` (it consumes `selectEvents`' output and builds the next life state). select.ts must stay a pure selector, so it cannot delete the schedule entry itself.
- **Fix:** Changed `selectEvents` to return `SelectResult { selected, clearedScheduleIds }` and made `engine.ts` perform the deletion from `arcs[SCHEDULE_ARC].data`. Updated `select.test.ts`'s existing call sites to read `.selected`. This was flagged as an expected, in-scope deviation in the plan's parallel-execution note.
- **Files modified:** src/domain/events/engine.ts (new SCHEDULE_ARC import + clearing block), src/domain/events/select.ts (return type), tests/unit/events/select.test.ts (call-site updates)
- **Commit:** `37b8934`

**2. [Design refinement] CR-02 clears on FIRE, not on DUE**
- **Found during:** Task 3 (integration test exposed the semantics)
- **Issue:** An initial implementation cleared every DUE scheduled id each beat (whether or not the weighted pick selected it). Under the CD-03 single-major/two-minor cap, a due-but-outcompeted follow-up would be silently dropped and never fire.
- **Fix:** `clearedScheduleIds` reports only the scheduled ids that were due AND won selection. A follow-up that loses the cap stays scheduled for a later beat; one that fires is removed and can never re-fire. This is the correct fire-once invariant and the T-03-08-02 DoS mitigation. The unit tests use dominant weights so the behavior is unambiguous.
- **Files modified:** src/domain/events/select.ts
- **Commit:** `37b8934` (refined before commit)

## Threat Model Mitigations Applied

| Threat ID | Mitigation | Where |
|-----------|------------|-------|
| T-03-08-01 (Tampering) | `EventDef.parse()` runs on each raw event at load → unknown DSL verb throws, never silently executes | `eventCorpus.ts` `loadEventCorpus()` |
| T-03-08-02 (DoS) | Fired scheduled ids deleted from `SCHEDULE_ARC.data` → no infinite per-beat re-fire that would soft-lock the Life tab | `engine.ts` consumes `clearedScheduleIds` |
| T-03-08-03 (Tampering) | Single canonical `reputationTier` from reputation.ts → no divergent tier gating | `evaluate.ts` |

## Verification

- `npx tsc --noEmit` — exits 0.
- `npx eslint src/ --max-warnings 0` — exits 0 (eventCorpus.ts boundary-clean: no node/tools/store/ui imports).
- `npx jest tests/unit/events tests/integration/lifeEventsFire.test.ts` — 88 tests pass.
- Golden fixtures byte-identical: career/match/offers/rng-subStreams golden suites report NO snapshot changes (life sub-streams draw zero base-stream values; baseState unperturbed).
- `npm run validate:content` — OK: 163 events valid.
- Full suite: `npx jest` — 72 suites / 431 tests pass, 1 snapshot passed.

`loadEventCorpus()` returns 163 EventDef objects (verified at runtime).

## Notes for Future Work

- The Windows worktree under `.claude/` is excluded by `jest.config.js`'s `testPathIgnorePatterns: ['/\\.claude/']`; all jest runs in this worktree required `--testPathIgnorePatterns "/node_modules/" "/android/" "/ios/"` to override. This is a known environment gotcha (see user memory) and does not affect CI on the merged main branch.
- The cascade integration test (c) uses a dedicated deterministic seed (`cascade-1`) under which the scheduled `affair_exposure_check` wins the single major slot on the first beat while the sponsor deal is still active — proving `terminate_sponsors` (not deal expiry) removes it.

## Self-Check: PASSED

- FOUND: src/content/events/eventCorpus.ts
- FOUND: tests/integration/lifeEventsFire.test.ts
- FOUND commit: 37b8934
- FOUND commit: 450cd1d
- FOUND commit: 1b1847d
