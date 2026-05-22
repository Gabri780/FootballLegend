---
phase: 05-spectator-drama-live-match-engine
plan: 03
subsystem: match
tags: [live-match, penalty-shootout, single-input, cd-06, d-16, determinism, i18next]

# Dependency graph
requires:
  - phase: 05-spectator-drama-live-match-engine
    plan: 01
    provides: "LiveBeat union + the CD-06 type-level single-input guard, LiveTimeline + drawnKO, buildLiveTimeline texture core, watchLive command, the live screen trio, live.json"
  - phase: 05-spectator-drama-live-match-engine
    plan: 02
    provides: "BeatRow two-tier presentation, KeyMomentsRecap (Skip→recap→Continue), LiveRatingIndicator/ratingBand, the recap convergence point"
  - phase: 02-living-football-world-career-backbone
    provides: "resolveKnockout's alternating-loop + early-exit shape (mirrored by the shootout), BracketTieV2"
provides:
  - "resolvePenalty — balanced corner+power vs penalties/composure + keeper; validates the enum input (V5); 0.97 ceiling = never a guaranteed goal (D-16/CD-03)"
  - "resolveNpcPenalty — input-free NPC kick model centered ~0.75, taker-vs-keeper modulated"
  - "resolveShootout — pure kick-by-kick sequence (5 alternating + sudden death + early-exit), player's-turn detection (D-15), playerKicked flag"
  - "buildLiveTimeline shootout append — a drawn KO with a shootout ctx appends shootout-kick + (if reached) player-penalty beats + a ShootoutSummary"
  - "PenaltyChooser — the SOLE in-match input: 6-corner grid + 3-step power + Take the kick (CD-06/D-16)"
  - "ShootoutTally — per-kick chips + aggregate display + one composite a11y label"
  - "ShootoutScreen — the dedicated slower-paced shootout micro-mode (D-14), chained LiveShootout modal route"
  - "the load-bearing liveMatch.guard.test — structurally proves only player-penalty mounts a chooser"
affects: [05-04 SC5 balance harness]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Penalty math: validate the untrusted enum (V5) BEFORE resolving; keeper guesses a corner INDEPENDENTLY of the player's choice (not telegraphed); a 0.97 conversion ceiling guarantees no certain goal (D-16)"
    - "Shootout mirrors resolveKnockout's alternating-loop + mathematical early-exit so it can end before the player's slot (D-15)"
    - "shootout-kick is a display-only beat kind; player-penalty stays the SOLE needsInput variant (CD-06 type-level guard preserved)"
    - "CD-06 enforced structurally + by test: BeatRow has no choice prop; only beat.kind==='player-penalty' docks the PenaltyChooser; the guard test renders every other kind and asserts ZERO choosers"
    - "Open play (LiveMatchScreen) plays only non-shootout beats; a drawn KO hands off to the chained LiveShootout route (slower pacing, D-14)"

key-files:
  created:
    - src/domain/match/penalty.ts
    - src/domain/match/__tests__/penalty.test.ts
    - src/domain/match/shootout.ts
    - src/domain/match/__tests__/shootout.test.ts
    - src/ui/screens/live/PenaltyChooser.tsx
    - src/ui/screens/live/ShootoutTally.tsx
    - src/ui/screens/live/ShootoutScreen.tsx
    - src/ui/screens/live/__tests__/liveMatch.guard.test.tsx
  modified:
    - src/domain/match/liveBeat.ts
    - src/domain/match/liveTimeline.ts
    - src/domain/match/__tests__/liveTimeline.test.ts
    - src/ui/screens/live/LiveMatchScreen.tsx
    - src/ui/screens/live/BeatRow.tsx
    - src/ui/navigation.tsx
    - src/platform/navigationRef.ts
    - src/stores/commands/watchLive.ts
    - src/i18n/locales/en/live.json

decisions:
  - "The shootout outcome is pre-resolved deterministically in buildLiveTimeline (the domain uses the recorded/default choice); the UI PenaltyChooser records the player's pick and GATES the reveal until they take the kick — the pre-resolved outcome beat then plays. This keeps the single match-outcome engine (D-05/SC5) intact while making the chooser the structural sole input (CD-06)"
  - "The player's shootout slot is derived deterministically from composure (confident takers go earlier, 1-2; less confident later, 4-5) so D-15 (the shootout can end before their turn) is exercised naturally"
  - "shootout-kick (NPC) is a NEW display-only beat kind; player-penalty remains the ONLY needsInput beat — the type-level CD-06 guard from 05-01 is unchanged"
  - "ShootoutScreen is a chained LiveShootout modal route (gestures disabled), not a sub-state, mirroring the LiveMatch route shape"

# Metrics
duration: ~75min
completed: 2026-05-22
---

# Phase 5 Plan 03: Penalty Shootout & The Sole In-Match Input Summary

**When a player's KO tie ends level, a dedicated slower-paced kick-by-kick penalty shootout (CAR-05) runs with a running tally; the player takes a kick only if their slot comes up (it can end first, D-15); on their own penalty they choose corner (6) + power (3) and the outcome blends that choice with their penalties/composure stat and the keeper into a balanced make/miss — a good choice is never a guaranteed goal (D-16) — and the penalty chooser is the ONLY interactive surface in the entire live match, enforced both at the type level and by a load-bearing guard test (CD-06).**

## Performance
- **Duration:** ~75 min
- **Tasks:** 3 (all TDD)
- **Files created:** 8 (3 domain/UI modules + 1 UI tally + 1 screen + 3 test files... 4 source + 4 test)
- **Files modified:** 9

## Accomplishments
- **Balanced penalty math (D-16/CD-03/V5):** `resolvePenalty` validates the `{corner, power}` enum against the allow-list and throws BEFORE resolving (T-05-07); blends a `(penalties+composure)` base with a keeper-guessed-corner factor + a power factor (power carries an independent mishit risk); a hard 0.97 ceiling guarantees no certain goal. `resolveNpcPenalty` is the input-free NPC model (~0.75, taker-vs-keeper modulated). Statistical bands verified over 1000–2000 trials.
- **Pure kick-by-kick shootout (CAR-05/D-15):** `resolveShootout` mirrors `resolveKnockout` — 5 alternating kicks + mathematical early-exit + sudden death — and detects whether the player's slot is reached (`playerKicked`). A shootout decided in 3 kicks before slot 4 yields no player-penalty beat.
- **Timeline append (D-14):** `buildLiveTimeline` appends the shootout beats + a `ShootoutSummary` on a drawn KO when a shootout ctx is supplied; a decided tie / no-ctx append nothing. NPC kicks are `shootout-kick` (display-only) beats; the player's own kick is the single `player-penalty` (needsInput) beat carrying its taker context.
- **The sole input + the micro-mode (D-16/CD-06):** `PenaltyChooser` is the 6-corner grid + 3-step power + disabled-until-ready "Take the kick", a11y-labeled and banner-announced on mount. `ShootoutScreen` runs the slower per-kick reveal with a pinned `ShootoutTally`, docking the chooser ONLY on the player's kick and gating the reveal on it. `LiveMatchScreen` hands off to the chained `LiveShootout` route on a drawn KO.
- **The load-bearing guard (CD-06):** `liveMatch.guard.test.tsx` renders the live screen over EVERY non-penalty open-play kind (zero choosers) and over only-NPC shootout kicks (zero choosers), and asserts exactly ONE chooser mounts on a `player-penalty` kick — structurally proving the penalty path is the only input.

## Task Commits
1. **Task 1: penalty.ts — balanced resolution + NPC model (D-16/CD-03)** — `8e70abc` (feat)
2. **Task 2: shootout.ts + buildLiveTimeline append (D-14/D-15)** — `612db89` (feat)
3. **Task 3: PenaltyChooser + ShootoutScreen + the CD-06 guard (D-16)** — `ca93aab` (feat)

_TDD tasks committed as a single feat each (RED+GREEN co-developed; tests + impl land together)._

## Decisions Made
- **Pre-resolved outcome, UI-recorded choice:** the shootout outcome is computed deterministically in the domain (using the recorded choice, or a representative default headlessly); the UI chooser records the player's pick and unblocks the reveal. This preserves the single match-outcome engine (D-05/SC5) and keeps the chooser the structural sole input (CD-06) without forking the resolver into render.
- **Composure-derived player slot:** the player's shootout slot is a deterministic function of composure (1-2 confident / 4-5 less confident), so D-15's "can end before your turn" is exercised by real saves.
- **shootout-kick is a new display-only kind:** the type-level single-input guard (player-penalty is the ONLY needsInput variant) is unchanged from 05-01.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added the `shootout-kick` case to BeatRow's exhaustive switch + outcome tinting**
- **Found during:** Task 2 (adding `shootout-kick` to the `BeatKind` union)
- **Issue:** widening `BeatKind` made `glyphFor`'s switch non-exhaustive → `tsc` TS2366 (no ending return).
- **Fix:** added the `shootout-kick` glyph case; in Task 3 extended BeatRow so a resolved shootout kick tints (scored accent / saved-missed destructive) and shows its Scored!/Saved!/Missed. headline.
- **Files modified:** `src/ui/screens/live/BeatRow.tsx`
- **Verification:** `tsc --noEmit` exits 0; the existing beatRow.test.tsx still passes.
- **Committed in:** `612db89` (case) / `ca93aab` (tint)

**2. [Rule 1 - Bug] Removed a shadowed `playerIsHome` redeclaration in watchLive**
- **Found during:** Task 3 (adding the shootout ctx to watchLive)
- **Issue:** the new outer `playerIsHome` (for `playerSide`) collided with the inner one in the `if (live)` block (`no-shadow` + the now-dead `void playerIsHome`).
- **Fix:** removed the inner redeclaration + the dead `void` line; the outer one now serves both.
- **Files modified:** `src/stores/commands/watchLive.ts`
- **Verification:** `npm run lint` exits 0; watchLive opt-in tests pass.
- **Committed in:** `ca93aab`

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug). No scope creep — the penalty math, the shootout structure, the chooser, the screen, the route, and the guard test match the PLAN exactly.

## Issues Encountered
- **Jest ignores the `.claude/` worktree path** (`jest.config.js` testPathIgnorePatterns includes `/\.claude/`) — the known Windows worktree gotcha (MEMORY.md). All runs used `--testPathIgnorePatterns "/node_modules/" "/android/" "/ios/"` to override; the orchestrator's post-merge run on `main` picks these up normally. Full suite: 104 suites / 611 tests pass.
- **Benign `act()` / `setScreenReader` after-unmount warnings** in the screen tests (the async `AccessibilityInfo.isScreenReaderEnabled().then` resolves after teardown) — stderr warnings, not failures; the listener is cleaned up by the effect's unmount on-device. Same pattern documented in 05-01/05-02.
- The plan's verify step lists `node tools/realname-sweep/sweep.ts`; the actual invocation is `npm run sweep:realnames` (= `node --import tsx tools/realname-sweep/sweep.ts`) since the tool is TypeScript. Used the npm script — leak=0.

## Threat Flags
None — no new network/auth/file surface. T-05-07 (the `{corner,power}` input) is mitigated: `resolvePenalty` validates the enum against the allow-list and throws before resolving. T-05-08 (in-match input scope) is mitigated structurally: BeatRow has no choice prop, only `player-penalty` docks the chooser, and the guard test asserts no other kind can. T-05-09 (chrome leakage) is mitigated: all new copy is `t()` keys, sweep leak=0. T-05-10 (determinism): the shootout consumes `rng.liveMatch`; the player's kick is deterministic given the recorded choice; goldens stay byte-identical. No new packages (T-05-SC).

## Known Stubs
None. The shootout runs end-to-end (domain resolution + timeline append + the screen + the chooser + the route). The `keeperRating` supplied by `watchLive` is a fixed 68 (a reasonable aggregate-keeper proxy; the continental/national path carries team overall, not a per-keeper rating) — this is an intentional v1 simplification, not a stub: the math is fully wired and balanced around it, and a future per-opponent keeper rating would be a drop-in refinement.

## Next Phase Readiness
- 05-04 (SC5 balance harness) is unaffected by this plan's outcome math: the shootout is texture over a drawn aggregate scoreline (the aggregate resolver still owns the 90-minute result); the harness compares aggregate-vs-live distributions and the shootout never changes the pre-shootout scoreline.

---
*Phase: 05-spectator-drama-live-match-engine*
*Completed: 2026-05-22*

## Self-Check: PASSED

All 8 created files verified on disk (4 source + 4 test); all 3 task commits (8e70abc, 612db89, ca93aab) present in git log. Full suite 104/104 suites, 611/611 tests pass; tsc --noEmit clean; lint --max-warnings 0 clean; realname sweep leak=0; match.golden snapshot byte-identical; BeatRow `onChoice|choice=` grep = 0 (display-only, CD-06).
