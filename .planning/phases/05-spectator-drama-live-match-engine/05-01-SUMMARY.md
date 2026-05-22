---
phase: 05-spectator-drama-live-match-engine
plan: 01
subsystem: ui
tags: [live-match, rng-substream, prando, react-navigation, flashlist, i18next, zustand, determinism]

# Dependency graph
requires:
  - phase: 02-living-football-world-career-backbone
    provides: "shared aggregate bracket resolver (tournament.ts), continental cup (continental.ts/rng.cont), BracketTieV2/TournamentV2 schema"
  - phase: 03-four-life-systems-thin-integrated-slice
    provides: "named sub-stream pattern (PHASE3_SUBSTREAMS), injury state (life.health.injury), flavor-in-command pattern"
  - phase: 04-persistence-hardening-bitlife-ui-shell
    provides: "PersistentHeader/FeedEntry shell, FlashList feed, Reanimated D-07 flash, primitives, navigation tab shell"
provides:
  - "liveMatch named RNG sub-stream (zero base draws, baseState stays 3)"
  - "playerLiveTie — the locked CAR-03 trigger predicate (continental R16+, WC/Euros/Copa any KO)"
  - "synthesizeLine — PlayerLineV1 for tournament ties with position-weighted rating (D-09)"
  - "buildLiveTimeline — deterministic 8-15 beat texture engine (CD-01)"
  - "LiveBeat type with the structural single-input guard (CD-06)"
  - "watchLive command + acceptCallup auto-live wiring (D-01/D-04)"
  - "dedicated LiveMatch fullScreenModal route + LiveHeader/BeatRow/SkipControl screens"
  - "live.json beat-variant pools + chrome copy + the live i18n namespace"
affects: [05-02 live rating + recap, 05-03 penalty shootout + opt-in WatchLiveButton, 05-04 SC5 balance harness]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Phase-5 named sub-stream (liveMatch) — name-derived, zero base draws (Pitfall 1)"
    - "Texture layer reads the aggregate scoreline, never recomputes (D-05, SC5 by construction)"
    - "Discriminated beat union with a type-level single-input guard (only player-penalty has needsInput)"
    - "Dedicated full-screen modal route (gestures disabled) instead of the interrupt layer (CD-04)"
    - "Auto-pace timer in the screen controller, screen-reader-aware via AccessibilityInfo (D-06)"

key-files:
  created:
    - src/domain/competitions/liveTrigger.ts
    - src/domain/match/synthesizeLine.ts
    - src/domain/match/liveBeat.ts
    - src/domain/match/liveTimeline.ts
    - src/stores/commands/watchLive.ts
    - src/ui/screens/live/LiveMatchScreen.tsx
    - src/ui/screens/live/LiveHeader.tsx
    - src/ui/screens/live/BeatRow.tsx
    - src/ui/screens/live/SkipControl.tsx
    - src/i18n/locales/en/live.json
  modified:
    - src/domain/rng/index.ts
    - src/stores/commands/intlWindow.ts
    - src/platform/navigationRef.ts
    - src/ui/navigation.tsx
    - src/i18n/index.ts

key-decisions:
  - "Open Q2 RESOLVED: continental live-trigger fires at the single canonical acceptCallup site (NOT tickSeason)"
  - "Live timeline treated as ephemeral — only the synthesized PlayerLineV1 persists (no new schema)"
  - "D-04 fit gate reuses the league injury-availability signal (life.health.injury.recoveryMatchdaysRemaining)"
  - "Synthesized line persists via the league seam: applyMatchResult (season stats) + matchHistory append (SQLite flush)"

patterns-established:
  - "liveMatch sub-stream mirrors PHASE3 block verbatim — name-derived, baseState stays 3"
  - "buildLiveTimeline imports no SC5 attribute-weight constants (texture never touches outcome math)"
  - "BeatRow mirrors FeedEntry verbatim (memo + FadeInDown + composite a11y, display-only CD-06)"

requirements-completed: [CAR-03, CAR-04]

# Metrics
duration: ~70min
completed: 2026-05-22
---

# Phase 5 Plan 01: Live Match Engine — First Vertical Slice Summary

**A fit player's continental R16+ knockout now opens a dedicated, auto-paced, second-person beat feed (8-15 beats matching the aggregate scoreline) instead of the aggregate summary — built on a new zero-base-draw `liveMatch` RNG sub-stream so every golden fixture stays byte-identical.**

## Performance

- **Duration:** ~70 min
- **Tasks:** 3 (all TDD)
- **Files created:** 10 (+ 4 test files)
- **Files modified:** 6

## Accomplishments
- **Deterministic domain core:** the `liveMatch` named sub-stream (zero base draws, `baseState` stays 3), the locked `playerLiveTie` predicate (CAR-03), the position-weighted `synthesizeLine` (CD-02/D-09), and the pure `buildLiveTimeline` 8-15 beat engine (CD-01) — goal beats exactly match the scoreline.
- **The single-input guard by construction (CD-06):** only the `player-penalty` beat variant carries `needsInput`; the discriminated union prevents any other beat kind from growing a chooser.
- **End-to-end wired path:** `acceptCallup` calls `playerLiveTie` after the canonical continental resolve, gates on D-04 fitness, and routes the SAME resolved tie through `watchLive` → the `LiveMatch` route — the aggregate `continental.champion` is unchanged.
- **The live screen trio:** `LiveMatchScreen` (auto-paced, screen-reader-aware, back→Skip), `LiveHeader` (mirrors PersistentHeader, scoreline + crest + minute + rating placeholder), `BeatRow` (mirrors FeedEntry, display-only), `SkipControl` (always-visible footer).
- **Beat copy:** `live.json` with 11 second-person beat-variant pools + chrome/shootout/a11y copy, all `t()` keys, names via `displayName(id)` — sweep stays leak=0.

## Task Commits

1. **Task 1: liveMatch RNG sub-stream + trigger predicate + synthesized line** — `e87abb7` (feat)
2. **Task 2: buildLiveTimeline pure core + LiveBeat type** — `2c41a4d` (feat)
3. **Task 3: watchLive + auto-live wiring + route + screens + live.json** — `e682d90` (feat)

_Note: TDD tasks were committed as a single feat each (RED+GREEN co-developed; tests + impl land together)._

## Files Created/Modified
- `src/domain/rng/index.ts` — added `PHASE5_SUBSTREAMS=['liveMatch']`, field, constructor line, RngBundle entry
- `src/domain/competitions/liveTrigger.ts` — `playerLiveTie` locked ruleset
- `src/domain/match/synthesizeLine.ts` — `PlayerLineV1` synthesis with D-09 position-weighted rating
- `src/domain/match/liveBeat.ts` — `LiveBeat` discriminated union + `LiveTimeline` (CD-06 guard)
- `src/domain/match/liveTimeline.ts` — `buildLiveTimeline` 8-15 beat texture engine
- `src/stores/commands/watchLive.ts` — synthesize + build + persist + navigate command
- `src/stores/commands/intlWindow.ts` — auto-live trigger + D-04 fit gate in `acceptCallup`
- `src/platform/navigationRef.ts` / `src/ui/navigation.tsx` — `LiveMatch` fullScreenModal route
- `src/ui/screens/live/{LiveMatchScreen,LiveHeader,BeatRow,SkipControl}.tsx` — the live screen trio
- `src/i18n/locales/en/live.json` + `src/i18n/index.ts` — beat pools + chrome copy + `live` namespace

## Decisions Made
- **Open Q2 (continental resolution site):** RESOLVED to the single canonical `acceptCallup` site at L156 (the PLAN's directive). No double-resolution; `tickSeason` is not touched.
- **Persistence shape:** the live timeline is ephemeral (a route param). Only the synthesized `PlayerLineV1` persists, through the SAME path league matches use — `applyMatchResult` (season-stats tally → avg rating + EOS flush) plus a `MatchResultV1` appended to `world.matchHistory` (→ `player_match` SQLite flush). No schema change (T-05-01: rows are Zod-validated on read).
- **D-04 gate:** reuses the league injury-availability signal (`life.health.injury.recoveryMatchdaysRemaining === 0` = fit).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Registered the `live` namespace in the i18n missing-key audit**
- **Found during:** Task 3 (live.json)
- **Issue:** `tests/i18n/missingKeys.test.ts` audits `t('ns:key')` calls against a hardcoded `resources` map of four namespaces; the new `live:` keys in LiveHeader/BeatRow/SkipControl resolved to "missing", failing the audit.
- **Fix:** imported `live.json` into the audit's `resources` and updated the namespace-count assertion (four → five).
- **Files modified:** `tests/i18n/missingKeys.test.ts`
- **Verification:** the audit passes; all `live:` static keys resolve.
- **Committed in:** `e682d90`

**2. [Rule 1 - Bug] Removed an invalid `ctx.tie` reference + dead copyVars placeholder in buildLiveTimeline**
- **Found during:** Task 2 (liveTimeline)
- **Issue:** the first draft's `makeBeat` referenced `ctx.tie` (not a field on `BuildCtx`) and emitted a meaningless `h` placeholder var.
- **Fix:** copyVars now carries only the stable `club` id (UI resolves the scoreline from the timeline's tie via `displayName`); INFRA-04 preserved.
- **Files modified:** `src/domain/match/liveTimeline.ts`
- **Verification:** `tsc --noEmit` clean; liveTimeline tests pass.
- **Committed in:** `2c41a4d`

**3. [Rule 3 - Blocking] Wrapped `beats` in useMemo in LiveMatchScreen**
- **Found during:** Task 3 (LiveMatchScreen)
- **Issue:** `npm run lint --max-warnings 0` failed on 3 `react-hooks/exhaustive-deps` warnings (the `beats` logical expression re-created each render, destabilizing the auto-pace effect deps).
- **Fix:** memoized `beats` (the timeline is a static route param).
- **Files modified:** `src/ui/screens/live/LiveMatchScreen.tsx`
- **Verification:** lint exits 0.
- **Committed in:** `e682d90`

---

**Total deviations:** 3 auto-fixed (2 blocking, 1 bug)
**Impact on plan:** All necessary for correctness / passing the existing gates. No scope creep — the live timeline shape and trigger ruleset match the PLAN exactly.

## Issues Encountered
- **Jest ignores the `.claude/` worktree path** (`jest.config.js` testPathIgnorePatterns includes `/\.claude/`). This is the known Windows worktree gotcha (MEMORY.md). Tests were run with `--testPathIgnorePatterns "/node_modules/" "/android/" "/ios/"` to override; the full suite (96 suites / 557 tests) passes. The orchestrator's post-merge run on `main` (outside `.claude/`) will pick these up normally.

## Threat Flags
None — no new network/auth/file surface. The synthesized line persists through the existing Zod-validated history path (T-05-01 mitigated); all beat copy is `t()` keys with `displayName(id)` interpolation (T-05-02 mitigated, sweep leak=0); the liveMatch stream is name-derived with zero base draws (T-05-03 mitigated, goldens byte-identical).

## Known Stubs
- **LiveHeader live-rating slot** shows the synthesized line's final rating as a static value; the animated `LiveRatingIndicator` with the D-07 tick lands in 05-02 (documented in the PLAN). Not a blocking stub — the rating is the real persisted value.
- **LiveMatchScreen completion** currently `resetTo('Hub')` after the last beat; the `KeyMomentsRecap` "Continue" surface is deferred to 05-02 (PLAN-stated). Consequences already apply (persisted in watchLive), so the slice is functionally complete.

## Next Phase Readiness
- 05-02 (live rating indicator + recap) builds on `LiveHeader`'s rating slot and `LiveMatchScreen`'s completion hook.
- 05-03 (penalty shootout + opt-in) consumes `drawnKO` on the timeline, the `player-penalty` beat kind + `needsInput` guard, and adds `WatchLiveButton`.
- 05-04 (SC5 harness) imports `synthesizeLine` headlessly (domain-only, no UI/SQLite) for the aggregate-vs-live distribution comparison.

---
*Phase: 05-spectator-drama-live-match-engine*
*Completed: 2026-05-22*

## Self-Check: PASSED

All 11 created/key files verified on disk; all 4 commits (e87abb7, 2c41a4d, e682d90, 63ff3e7) present in git log. Full suite 96/96 suites, 557/557 tests pass; tsc clean; lint 0; realname sweep leak=0; match.golden snapshot byte-identical.
