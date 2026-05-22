---
phase: 05-spectator-drama-live-match-engine
plan: 02
subsystem: ui
tags: [live-match, live-rating, reanimated-d07, key-moments-recap, watch-live-optin, i18next, determinism]

# Dependency graph
requires:
  - phase: 05-spectator-drama-live-match-engine
    plan: 01
    provides: "LiveTimeline + LiveBeat + the live screen trio (LiveMatchScreen/LiveHeader/BeatRow/SkipControl), watchLive command, synthesizeLine, buildLiveTimeline, live.json namespace"
  - phase: 04-persistence-hardening-bitlife-ui-shell
    provides: "PersistentHeader D-07 flash mechanism, FeedEntry pattern, primitives (Button/Card/Text/Glyph/Pill), Reanimated jest mock"
provides:
  - "LiveRatingIndicator — 0-10 band-colored live rating with the exact D-07 flash (accent rise / destructive drop), reads timeline.line.rating verbatim (UI-SPEC flag 8)"
  - "ratingBand(0-10) helper — repColor banding remapped to 10 over colors.bar.* (flag 4, no new colors)"
  - "BeatRow big-moment tier — heading-size headline (GOAL!/PENALTY/RED CARD/INJURY/FULL TIME) + 32px tinted glyph; standard stays compact (no new tokens)"
  - "KeyMomentsRecap — Skip→recap→Continue: goal + final-whistle beats only, final scoreline tinted by win/loss/draw, accent Continue (D-07)"
  - "LiveMatchScreen convergence — Skip AND watch-to-end both reach the SAME recap; Continue is the single consequence-application + return point"
  - "watchLiveLeagueMatch — the D-02/CD-05 opt-in: builds a tie from the resolved league scoreline (no re-roll) and routes through watchLive"
  - "WatchLiveButton — the matchday-surface opt-in entry point"
affects: [05-03 penalty shootout + drawnKO recap tint, 05-04 SC5 balance harness]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "LiveRatingIndicator mirrors the PersistentHeader D-07 flash VERBATIM (useSharedValue + withTiming TICK_MS/2 + useAnimatedStyle opacity), prevRef-guarded so unrelated re-renders never animate"
    - "Two-tier beat presentation via beat.tier — intensity from a heading-size headline + 32px glyph + accent/destructive tint, NEVER a new color or type size (D-17)"
    - "Skip and watch-to-end converge on a single recap state (showRecap) — D-07 'consequences identical' enforced by a single Continue → finish() return point"
    - "The opt-in reuses the already-resolved scoreline (CD-05) — watchLiveLeagueMatch reads userMatch.homeGoals/awayGoals, never calls resolveMatch again (T-05-05, golden byte-identical)"

key-files:
  created:
    - src/ui/screens/live/LiveRatingIndicator.tsx
    - src/ui/screens/live/KeyMomentsRecap.tsx
    - src/ui/screens/live/WatchLiveButton.tsx
    - src/ui/screens/live/__tests__/liveRating.test.tsx
    - src/ui/screens/live/__tests__/beatRow.test.tsx
    - src/ui/screens/live/__tests__/keyMomentsRecap.test.tsx
    - src/ui/screens/live/__tests__/watchLiveButton.test.tsx
    - src/stores/commands/__tests__/watchLiveOptIn.test.ts
  modified:
    - src/ui/screens/live/LiveHeader.tsx
    - src/ui/screens/live/BeatRow.tsx
    - src/ui/screens/live/LiveMatchScreen.tsx
    - src/stores/commands/advanceMatchday.ts
    - src/ui/screens/career/matchday.tsx
    - src/i18n/locales/en/live.json

key-decisions:
  - "The live rating is rendered VERBATIM from timeline.line.rating — the LiveRatingIndicator does zero recomputation, so the header always agrees with the persisted line (UI-SPEC flag 8 / T-05-06)"
  - "The big-moment headline lives in live.json under headlines.* (GOAL!/CONCEDED/RED CARD/INJURY/PENALTY/FULL TIME); the body copy stays at `body` size — the headline carries the heading, so no second type size is introduced"
  - "watchLiveLeagueMatch tags the league fixture as kind:'continental' to satisfy the TournamentV2 kind enum; the live layer never branches on kind for a league match (drawnKO=false → no shootout)"
  - "Both Skip and watch-to-end set a single showRecap flag — the recap is the sole completion surface, so D-07 'identical consequences' is structural, not duplicated"

patterns-established:
  - "LiveRatingIndicator + ratingBand are reusable for the shootout rating moves (05-03)"
  - "KeyMomentsRecap.keyMoments(beats) is the canonical key-moment filter the recap + any future highlight reel reuse"

requirements-completed: [CAR-03, CAR-04]

# Metrics
duration: ~55min
completed: 2026-05-22
---

# Phase 5 Plan 02: Live Rating, Recap & Watch-Live Opt-In Summary

**The live slice is now the full CAR-04 broadcast: a band-colored 0-10 live rating that flashes accent/destructive on change (tied verbatim to the persisted line), two-tier beats where goals/cards/injuries read heightened without any new token, a Skip→key-moments-recap→Continue flow where skipping and watching converge on identical consequences, and a matchday "Watch live" opt-in (D-02/CD-05) that plays any of the player's own league matches live on the SAME resolved scoreline.**

## Performance
- **Duration:** ~55 min
- **Tasks:** 3 (all TDD)
- **Files created:** 8 (3 components + 5 test files)
- **Files modified:** 6

## Accomplishments
- **LiveRatingIndicator (D-09 / flag 4 + flag 8):** a tabular 0-10 value + a `colors.bar.*` band dot (≥8 legend / ≥7 high / ≥6 mid / ≥5 low / <5 muted — the PersistentHeader `repColor` remapped to 10, NO new colors), with the EXACT D-07 flash (accent on a rise, destructive on a drop) guarded by a `prevRef`. The value is `timeline.line.rating` verbatim — no UI recomputation.
- **BeatRow two-tier (D-08/D-17):** big-moment beats now render a `heading`-size headline (GOAL!/PENALTY/RED CARD/INJURY/FULL TIME) tinted accent/destructive + the 32px glyph; standard beats stay compact (20px, no headline). Intensity comes from layout/glyph/color — never a new type size or hue.
- **KeyMomentsRecap (D-07):** the Skip path shows only the goal + final-whistle beats ending on the final scoreline (tinted accent/destructive/textPrimary by win/loss/draw) with an accent Continue. Watching to the final beat ALSO transitions into this recap, so the two paths converge on one completion surface — consequences (already persisted by watchLive) apply identically.
- **WatchLiveButton + watchLiveLeagueMatch (D-02/CD-05):** the matchday surface offers a "Watch live" opt-in on the player's own (league) match; it builds a `BracketTieV2` from the already-resolved `userMatch` scoreline (NEVER a second `resolveMatch`) and routes through `watchLive`. The default advance path (aggregate Matchday summary) is unchanged.

## Task Commits
1. **Task 1: LiveRatingIndicator + big-moment beat tier** — `4749a34` (feat)
2. **Task 2: KeyMomentsRecap Skip path + LiveMatchScreen convergence** — `0dc0d85` (feat)
3. **Task 3: WatchLiveButton opt-in + advanceMatchday wiring** — `ce1c920` (feat)

_TDD tasks committed as a single feat each (RED+GREEN co-developed; tests + impl land together)._

## Files Created/Modified
- `src/ui/screens/live/LiveRatingIndicator.tsx` — 0-10 band + D-07 flash; exports `ratingBand`
- `src/ui/screens/live/KeyMomentsRecap.tsx` — Skip recap surface; exports `keyMoments`
- `src/ui/screens/live/WatchLiveButton.tsx` — the opt-in entry point
- `src/ui/screens/live/LiveHeader.tsx` — mount LiveRatingIndicator in the trailing slot (dropped the inline placeholder + its local ratingColor)
- `src/ui/screens/live/BeatRow.tsx` — HEADLINE_KEY map + big-moment headline render
- `src/ui/screens/live/LiveMatchScreen.tsx` — showRecap convergence (Skip + watch-to-end → recap; Continue → finish)
- `src/stores/commands/advanceMatchday.ts` — `watchLiveLeagueMatch(userMatch)`
- `src/ui/screens/career/matchday.tsx` — WatchLiveButton beside AVANZAR for the player's own match
- `src/i18n/locales/en/live.json` — headlines.* + recap.* + chrome.watchLive/watchLiveBody + a11y.watchLive

## Decisions Made
- **No UI rating divergence (flag 8 / T-05-06):** the LiveRatingIndicator takes `rating` as a prop and renders `rating.toFixed(1)` — there is no recomputation path, so the header value always equals the persisted `PlayerLineV1.rating`.
- **Recap convergence is one state:** rather than two completion paths, both Skip and the watch-to-end settle set a single `showRecap` flag; `finish()` (resetTo Hub) is the only return. This makes "identical consequences whether watched or skipped" structural.
- **League opt-in tie shape:** `watchLiveLeagueMatch` builds a `BracketTieV2` with `advancerId = higher-scoring side (home on a draw)` purely to satisfy the schema; the live layer never reads `advancerId` for a league match.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Merged a duplicate `@/persistence/schema` import in advanceMatchday.ts**
- **Found during:** Task 3
- **Issue:** adding `import type { BracketTieV2T }` as a second import from `@/persistence/schema` tripped `import/no-duplicates` → `npm run lint --max-warnings 0` failed.
- **Fix:** folded `BracketTieV2T` into the existing `MatchResultV1T, PlayerLineV1T` type import.
- **Files modified:** `src/stores/commands/advanceMatchday.ts`
- **Verification:** `npm run lint` exits 0.
- **Committed in:** `ce1c920`

---

**Total deviations:** 1 auto-fixed (blocking). No scope creep — the components, the opt-in wiring, and the live.json keys match the PLAN exactly.

## Issues Encountered
- **Jest ignores the `.claude/` worktree path** (`jest.config.js` testPathIgnorePatterns includes `/\.claude/`) — the known Windows worktree gotcha (MEMORY.md). All test runs used `--testPathIgnorePatterns "/node_modules/" "/android/" "/ios/"` to override; the orchestrator's post-merge run on `main` picks these up normally. Full suite (101 suites / 580 tests) passes.
- A benign `setScreenReader` after-unmount warning appears in the LiveMatchScreen tests (the async `AccessibilityInfo.isScreenReaderEnabled().then` resolves after teardown). It is a stderr warning, not a failure; on-device the listener is cleaned up by the effect's unmount.

## Threat Flags
None — no new network/auth/file surface. All new copy is `t()` keys with `displayName(id)` interpolation (T-05-04 mitigated, sweep leak=0); the opt-in reuses the resolved scoreline with no second `resolveMatch` (T-05-05 mitigated, golden byte-identical); the rating display reads `timeline.line.rating` verbatim (T-05-06 mitigated). No new packages (T-05-SC).

## Known Stubs
- **Draw-into-shootout recap tint** stays `textPrimary` on a level scoreline — the shootout resolution (and the "It's going to penalties." path) lands in 05-03 (PLAN-stated; `drawnKO` already flows on the timeline). Not a blocking stub: a league opt-in match never draws into a shootout, and a continental KO draw is resolved by 05-03 before this surface needs the win/loss tint.
- **WatchLiveButton late-KO suppression** is handled by placement (it renders only on the MatchdayScreen for the player's own league match); the auto-live continental KO (D-01) never reaches this surface, so no explicit hide flag is needed here.

## Next Phase Readiness
- 05-03 (penalty shootout + opt-in penalty input) consumes `drawnKO`, the `player-penalty` beat kind, and reuses `LiveRatingIndicator`/`ratingBand` for the shootout rating move and the recap's draw tint.
- 05-04 (SC5 harness) is unaffected — this plan added no outcome math (texture + presentation only).

---
*Phase: 05-spectator-drama-live-match-engine*
*Completed: 2026-05-22*

## Self-Check: PASSED

All 3 created components + 8 created files verified on disk; all 3 task commits (4749a34, 0dc0d85, ce1c920) present in git log. Full suite 101/101 suites, 580/580 tests pass; tsc --noEmit clean; lint --max-warnings 0 clean; realname sweep leak=0; match.golden snapshot byte-identical.
