---
phase: 05-spectator-drama-live-match-engine
plan: 04
subsystem: harness
tags: [sc5, balance-sim, distribution-comparison, determinism, cd-07, domain-only-boundary]

# Dependency graph
requires:
  - phase: 05-spectator-drama-live-match-engine
    plan: 01
    provides: "synthesizeLine (the live PlayerLineV1 distribution, D-09 position-weighted), liveMatch sub-stream"
  - phase: 05-spectator-drama-live-match-engine
    plan: 03
    provides: "shootout texture (unaffected — the aggregate resolver still owns the pre-shootout scoreline)"
  - phase: 01-foundations-first-playable-career
    provides: "resolvePlayerLine (the aggregate baseline distribution), tools/balance-sim harness scaffold"
provides:
  - "assertLiveVsAggregateConsistency — the SC5 1k-match aggregate-vs-live PlayerLineV1 distribution comparison (CD-07)"
  - "SC5_DEFAULT_PROFILES (attacker + defender) + SC5 tolerance bands wired into harness:long"
  - "Jest coverage proving the band has teeth (consistent passes / skewed throws naming the metric)"
affects: [phase-05-verification]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Accumulate-then-band-assert-with-tolerance (mirrors LifeInvariantContext / RUIN_MAX_FRACTION)"
    - "Both comparison paths share ONE sampled scoreline; independent rng.match / rng.liveMatch streams — same math, different stream → same distribution within tolerance"
    - "Hold position constant (attacker + defender) so the D-09 position-weighted rating is compared like-for-like"
    - "Minimal SquadMember cast feeds the aggregate path the SAME finishing/vision the live profile uses (domain-only, no SQLite/UI/stores)"

key-files:
  created:
    - tools/balance-sim/__tests__/liveVsAggregate.test.ts
  modified:
    - tools/balance-sim/invariants.ts
    - tools/balance-sim/run.ts
    - .planning/ROADMAP.md

decisions:
  - "D-13 stale 'pre/post-match agency hooks' phrasing was ALREADY absent from ROADMAP (grep -c = 0) — a prior pass had cleaned line 26 to the accurate 'penalty-shootout micro-mode'. The acceptance criterion is satisfied by construction; no re-edit was needed and the D-16 Goal/SC2 amendments were left byte-unchanged."
  - "SC5 comparison runs ONCE per harness run (after the season + life loops), not per-year — it is a distribution comparison, not a per-season invariant."
  - "Phase-5 Progress row left 'In Progress' (only plan-count updated to 4/4) — phase completion is the verifier's call (SC4 manual playtest + SC5 device-pending PERF half remain). Not over-claimed (Phase-4 verify-gate lesson)."

requirements-completed: [CAR-03, CAR-04, CAR-05]

# Metrics
duration: ~20min
completed: 2026-05-22
---

# Phase 5 Plan 04: SC5 Aggregate-vs-Live Distribution Comparison Summary

**A headless 1k-match comparison (`assertLiveVsAggregateConsistency`, CD-07) now band-asserts that the live-mode synthesized `PlayerLineV1` (CD-02/D-09) and the aggregate-mode `resolvePlayerLine` produce statistically consistent goal/assist/rating distributions within tolerance — wired into `npm run harness:long`, proving SC5's automated half holds for the NEW synthesized distribution, not just by construction for the scoreline.**

## Performance
- **Duration:** ~20 min
- **Tasks:** 2
- **Files created:** 1 (test)
- **Files modified:** 3

## Accomplishments
- **The SC5 comparison invariant (CD-07):** `assertLiveVsAggregateConsistency` accumulates mean goals/assists/rating over 1000 synthetic KO matches for each held-constant profile, for BOTH paths — the aggregate `resolvePlayerLine` (drawing `rng.match`) and the live `synthesizeLine` (drawing `rng.liveMatch`) — and band-asserts each pair within a documented tolerance (goals ±0.10, assists ±0.10, rating ±0.30). Both paths consume the SAME per-match scoreline (sampled from `rng.world`), so the only variable is the synthesis math + its independent stream.
- **Like-for-like position handling (D-09):** two default profiles — an attacking `ST` (where the D-09 defensive rating term is 0, so both paths run the IDENTICAL `6.0 + goals*1.2 + assists*0.7 + jitter` formula — the tightest check) and a defender `CB` (where `synthesizeLine` adds the clean-sheet + defending-scaled term, validating the position-weighting stays within the rating band).
- **The band has teeth:** the Jest test proves a genuinely consistent pair passes at 1k matches AND that deliberately-skewed synthesizers throw with the failing metric named — a doubled goal chance trips `mean GOALS`, a +2.0 rating inflation trips `mean RATING`.
- **Wired into the long harness:** `run.ts` calls the comparison once per run after the season + life loops; `npm run harness:long` now exits 0 with `OK SC5: 1000 matches × 2 profiles … consistent (CD-07)` alongside the existing 7-invariant world set + the 3-invariant life sweep.
- **Boundary held (Pitfall 5):** `grep -c "expo-sqlite\|src/ui\|src/stores" tools/balance-sim/invariants.ts` = 0. The aggregate path uses a minimal `SquadMember` cast (the resolver reads only id/positionId/subStats.{finishing,vision}); no native/UI/store import reaches the pure-Node harness.

## Task Commits
1. **Task 1: SC5 aggregate-vs-live distribution-comparison invariant (CD-07)** — `bebd4bd` (feat)
2. **Task 2: wire into harness:long + ROADMAP plan-progress** — `5ae8bab` (feat)

## Decisions Made
- **D-13 phrasing already clean:** the stale "pre/post-match agency hooks" string was NOT present in ROADMAP.md (`grep -c` returned 0 before any edit) — line 26 already read the accurate "penalty-shootout micro-mode". The acceptance criterion (`grep -c "pre/post-match agency hooks"` = 0) was satisfied by construction; no surgical removal was required, and the D-16 corner+power Goal block + SC2 (the already-correct amendments) were left byte-unchanged as the plan demanded.
- **SC5 runs once per run:** it is a 1k-match distribution comparison, not a per-season invariant — placed after the season + life loops in `main()`.
- **Comparison design:** both paths share one sampled scoreline per match index so any divergence is the synthesis math, never the (already-shared, D-05) outcome engine; the independent `rng.match` vs `rng.liveMatch` streams are the point — same math + different stream must still converge to the same distribution within tolerance.

## Deviations from Plan

None — plan executed exactly as written. The only nuance: the ROADMAP D-13 cleanup found the stale phrasing already absent (a prior pass had cleaned it), so that sub-step was a no-op verification rather than an edit; the plan-progress markers (Plans 3/4→4/4, 05-04 checkbox, Progress row) were updated as the sole-writer mandate required.

## Issues Encountered
- **Jest ignores the `.claude/` worktree path** (`jest.config.js` testPathIgnorePatterns includes `/\.claude/`) — the known Windows worktree gotcha (MEMORY.md). All runs used `--testPathIgnorePatterns "/node_modules/" "/android/" "/ios/"` to override; full suite 105 suites / 617 tests pass. This sequential run is on `main`, so no worktree merge step.
- The plan's verify lists `node tools/realname-sweep/sweep.ts`; the actual invocation is `npm run sweep:realnames` (the tool is TypeScript). Used the npm script — leak=0.

## Threat Flags
None — no new network/auth/file surface. T-05-11 (SC5 distribution drift) is mitigated: the 1k-match comparison band-asserts live-vs-aggregate consistency and a divergent synthesizeLine fails the long harness (CD-07). T-05-12 (harness import boundary) is mitigated: invariants.ts + run.ts import src/domain + src/content only; grep gate = 0. T-05-SC (npm installs): no new packages.

## Known Stubs
None.

## SC5 / Phase-Verification Note
- **SC5 automated half: DONE** — the 1k-match aggregate-vs-live distribution comparison passes within tolerance in `harness:long` (CD-07).
- **SC5 PERF half: DEVICE-PENDING (D-18)** — the ≥50fps live screen + shootout on a physical low-end Android device (Galaxy A14-tier) is emulator-proxy only; flag SC5 perf as PARTIALLY verified (mirrors Phase-1/4 deferred-device pattern).
- **SC4: manual playtest gate** — ≥3 testers rate ≥3/5 late-KO matches "exciting"; not an automated check.

## Verification Evidence
- `npm run harness:long` exits 0 — `OK SC5: 1000 matches × 2 profiles … consistent (CD-07)` + the 7-invariant world set + 3-invariant life sweep all green.
- `npx jest tools/balance-sim/__tests__/liveVsAggregate.test.ts` — 6/6 pass (consistent profiles pass; skewed GOALS/RATING throw with named metric).
- `npx jest match.golden.test.ts` — snapshot byte-identical (determinism preserved).
- Full suite: 105 suites / 617 tests pass (+6). `tsc --noEmit` 0; `npm run lint` 0; `sweep:realnames` leak=0.
- `grep -c "expo-sqlite\|src/ui\|src/stores" tools/balance-sim/invariants.ts` = 0 (boundary held).
- `grep -c "pre/post-match agency hooks" .planning/ROADMAP.md` = 0 (D-13 satisfied); Phase-5 Goal + SC2 byte-unchanged.

## Next Phase Readiness
- Phase 5 has all 4 plans executed. Ready for `/gsd:verify-work 05`: automated SC1/SC2/SC3/SC5(automated) covered by tests + the long harness; SC4 (playtest) + SC5 PERF (device) are the manual/device gates the verifier must flag, not over-claim.

---
*Phase: 05-spectator-drama-live-match-engine*
*Completed: 2026-05-22*

## Self-Check: PASSED

Created file verified on disk (`tools/balance-sim/__tests__/liveVsAggregate.test.ts`); SUMMARY present; both task commits (`bebd4bd`, `5ae8bab`) present in git log. Full suite 105/105 suites, 617/617 tests pass; tsc 0; lint 0; sweep leak=0; match.golden byte-identical; harness:long exit 0 with SC5 line; invariants.ts boundary grep = 0; ROADMAP D-13 grep = 0.
