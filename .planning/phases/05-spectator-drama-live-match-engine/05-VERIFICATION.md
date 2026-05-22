---
phase: 05-spectator-drama-live-match-engine
verified: 2026-05-22T12:00:00Z
status: human_needed
score: 4/5 must-haves verified (automated); SC4 playtest + SC5 device-perf are manual gates
overrides_applied: 0
human_verification:
  - test: "SC4 — outside playtest gate: ≥3 testers rate ≥3 of 5 late-KO matches 'exciting'"
    expected: "≥3 testers each play ≥5 late-KO live matches and rate ≥3 of them as 'exciting' (a 3/5 or higher Likert score)"
    why_human: "Subjective dramatic-quality bar; cannot be automated; requires external testers, not internal QA"
  - test: "SC5 PERF — ≥50fps live match screen + shootout micro-mode on a physical low-end Android device (Galaxy A14-tier)"
    expected: "Live auto-paced beats + shootout tally + penalty chooser all render at ≥50fps on the agreed low-end Android validation device; no major jank on beat reveal or chooser interaction"
    why_human: "Physical device required; emulator proxy is in use per D-18 (same deferred pattern as Phase-4 SC5); Galaxy A14-tier unavailable in the current dev environment"
---

# Phase 5: Spectator Drama — Live Match Engine Verification Report

**Phase Goal:** Late knockout matches transform from one-line summaries into the most dramatic moments of the game — spectator-only during open play, with one bounded exception: the player chooses corner + power on their own penalty in a shootout (Phase 5 D-16, the single in-match input of the entire game).
**Verified:** 2026-05-22
**Status:** human_needed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: Trigger ruleset is locked, documented, and unit-verified (continental R16+, WC/Euros/Copa KO; D-04 player-must-play gate) | VERIFIED | `src/domain/competitions/liveTrigger.ts` — pure `playerLiveTie` predicate; `QUALIFYING_CONTINENTAL = new Set(['R16','QF','SF','F'])` for continental, all KO rounds for WC/Euros/Copa. Test file `src/domain/competitions/__tests__/liveTrigger.test.ts` covers R16, QF, pre-R16 no-trigger, absent-team null, all three intl kinds, domesticCup null. 65 Phase-5-targeted tests pass. Wired into `intlWindow.ts` `acceptCallup` at the single canonical continental-resolve site; `needsShootout: true` for genuine KO. |
| 2 | SC2: Live matches present a persistent header (scoreline + minute + live player rating that climbs/drops), 8–15 second-person dramatized beats, skip-to-result always available; spectator-only during open play | VERIFIED | `LiveHeader.tsx` mounts 4-element row (competition·round Pill, scoreline with crest glyphs, minute clock, `LiveRatingIndicator`). `LiveRatingIndicator.tsx` reads `timeline.line.rating` verbatim — no UI recomputation (UI-SPEC flag 8). `BeatRow.tsx` is display-only: `grep "onChoice\|choice=" src/ui/screens/live/BeatRow.tsx` = 0. `SkipControl.tsx` always visible. `buildLiveTimeline` locks `MIN_BEATS=8`, `MAX_BEATS=15`; liveTimeline tests confirm 8–15 invariant over 1000-scoreline fuzz. `LiveMatchScreen.tsx` filters out shootout beats, playing only open-play beats. |
| 3 | SC3: Penalty shootout runs kick-by-kick; on player's OWN penalty the choice drives the outcome; penalty chooser is the SOLE interactive surface (CD-06 guard test) | VERIFIED | `ShootoutScreen.tsx` pre-resolves with default, re-resolves deterministically on `onTake(choice)` via `resolveShootout({...ctx, playerChoice: validated}, so.seed)` — CR-01 fix confirmed in code. `validatePenaltyChoice` validates at the trust boundary. `liveMatch.guard.test.tsx` asserts: (a) all open-play beat kinds → zero choosers; (b) NPC-only shootout beats → zero choosers; (c) player-penalty beat → exactly one `PenaltyChooser`. CR-01 integration test in guard file asserts the displayed kick outcome matches `resolveShootout` for the chosen corner+power, and that a different choice CAN produce a different outcome over 500 seeds. `BeatRow` has no `onChoice`/`choice` prop (grep = 0). |
| 4 | SC5 (automated half): tools/balance-sim harness:long runs 1k-match aggregate-vs-live distribution comparison; liveMatch sub-stream consumes zero base draws; goldens byte-identical | VERIFIED | `npm run harness:long` exits 0 with `OK SC5: 1000 matches × 2 profiles — aggregate-vs-live PlayerLineV1 goal/assist/rating distributions consistent (CD-07)`. `assertLiveVsAggregateConsistency` in `tools/balance-sim/invariants.ts` at line 621 — imports only `src/domain` (boundary: `grep "expo-sqlite\|src/ui\|src/stores" tools/balance-sim/invariants.ts` = 0). `tests/domain/rng/phase5SubStreams.test.ts` asserts `baseState === 3` after adding liveMatch, and stream independence. Golden snapshot byte-identical (621/621 tests pass, 1 snapshot passes). |
| 5 | SC4: ≥3 outside playtesters rate ≥3 of 5 late-KO matches as "exciting" | HUMAN NEEDED | Subjective playtest bar; cannot be automated. See Human Verification section. |
| 5b | SC5 (perf half): ≥50fps live screen + shootout on physical low-end Android (Galaxy A14-tier) | HUMAN NEEDED | Physical device required per D-18 (same deferred pattern as Phase 4 SC5). Emulator-proxy only. See Human Verification section. |

**Score:** 4/5 truths verified (automated); 2 items need human verification (SC4 playtest, SC5 device perf — same pattern as Phase-4 SC5 deferred device gate D-18)

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/domain/competitions/liveTrigger.ts` | Pure CAR-03 trigger predicate | VERIFIED | Exports `playerLiveTie`; QUALIFYING_CONTINENTAL set; domesticCup null path; 8 test cases all green |
| `src/domain/match/liveTimeline.ts` | `buildLiveTimeline` 8–15 beat texture engine | VERIFIED | MIN_BEATS=8, MAX_BEATS=15; goal beats match scoreline; final-whistle always last; drawnKO flag; shootout append on ctx supplied |
| `src/domain/match/synthesizeLine.ts` | Synthesized `PlayerLineV1` (CD-02/D-09) | VERIFIED | Position-weighted rating (GK/CB defensive term); caps goals to teamGoals; `synthesizeLine.test.ts` passes |
| `src/domain/match/liveBeat.ts` | `LiveBeat` discriminated union; CD-06 guard | VERIFIED | `player-penalty` is the ONLY variant with `needsInput: true`; `shootout-kick` is display-only |
| `src/domain/match/penalty.ts` | Balanced penalty resolution; V5 enum guard | VERIFIED | `PENALTY_CORNERS` (6), `PENALTY_POWERS` (3); `validatePenaltyChoice` at trust boundary; 0.97 ceiling; `penalty.test.ts` passes with statistical bands |
| `src/domain/match/shootout.ts` | Kick-by-kick sequence; D-15 player's-turn detection | VERIFIED | `resolveShootout`; 5-kick alternating + mathematical early-exit + sudden death; `playerKicked` flag; accepts `playerChoice` for player's kick |
| `src/stores/commands/watchLive.ts` | Command: synthesize + build + persist + navigate | VERIFIED | `needsShootout` flag (CR-02 fix); `validatePenaltyChoice` at trust boundary; navigates to `LiveMatch`; `synthesizeLine` + `buildLiveTimeline` + persist via careerStore seam |
| `src/stores/commands/intlWindow.ts` | Auto-live wiring in `acceptCallup` (D-01/D-04) | VERIFIED | Calls `playerLiveTie` after continental resolve at single canonical site; `isPlayerFit()` gate; `needsShootout: true`; falls through to TournamentSummary on no qualifying tie |
| `src/ui/screens/live/LiveMatchScreen.tsx` | Full-screen modal; auto-paced; Skip→recap | VERIFIED | Filters out shootout beats; both Skip and watch-to-end converge on `showRecap`; `doneRef` prevents double-navigation |
| `src/ui/screens/live/LiveHeader.tsx` | Persistent header: scoreline + minute + rating | VERIFIED | 4-element row (Pill + scoreline + minute + LiveRatingIndicator); composite a11y label; 56px + safe-area inset |
| `src/ui/screens/live/BeatRow.tsx` | Display-only beat row; two-tier visual | VERIFIED | No `onChoice`/`choice=` (grep = 0); `beat.tier` drives standard vs big presentation; shootout-kick tinting |
| `src/ui/screens/live/SkipControl.tsx` | Always-visible Skip button | VERIFIED | `≥56px` min height + bottom inset; `outline` Button; `t('live:chrome.skip')` |
| `src/ui/screens/live/LiveRatingIndicator.tsx` | 0–10 band-colored rating with D-07 flash | VERIFIED | Reads `rating` prop verbatim; `colors.bar.*` bands (no new hex literals); Reanimated D-07 flash; `prevRef`-guarded |
| `src/ui/screens/live/KeyMomentsRecap.tsx` | Skip→recap: goal+final-whistle beats + Continue | VERIFIED | Filters to goal + final-whistle beats; win/loss/draw tint; accent Continue; single `finish()` return |
| `src/ui/screens/live/WatchLiveButton.tsx` | Opt-in button for any own match (D-02) | VERIFIED | `t('live:chrome.watchLive')`; routes through `watchLiveLeagueMatch`; rendered beside AVANZAR on matchday |
| `src/ui/screens/live/PenaltyChooser.tsx` | 6-corner grid + 3-step power + Take the kick | VERIFIED | 6 corner `Pressable` cells (≥44×44, a11y-labeled); 3 power steps; disabled until both chosen; emits `{corner,power}` on confirm |
| `src/ui/screens/live/ShootoutTally.tsx` | Per-kick chips + aggregate score display | VERIFIED | Scored accent / Missed-Saved destructive / pending textMuted chips; composite a11y label |
| `src/ui/screens/live/ShootoutScreen.tsx` | Slower-paced shootout micro-mode (D-14) | VERIFIED | CR-01 fix: `onTake(choice)` calls `resolveShootout({...ctx, playerChoice: validated}, seed)` and rebuilds beats; `awaitingInput` gate blocks reveal until player takes kick |
| `src/i18n/locales/en/live.json` | Beat-copy variant pools + chrome copy (D-18) | VERIFIED | ≥3 variants per beat category; second-person; all via `t()`; real-name sweep leak=0 |
| `tools/balance-sim/invariants.ts` | `assertLiveVsAggregateConsistency` (CD-07) | VERIFIED | At line 621; accumulates 1000 matches × 2 profiles; band-asserts goals ±0.10, assists ±0.10, rating ±0.30; domain-only imports |
| `tools/balance-sim/__tests__/liveVsAggregate.test.ts` | Jest coverage of SC5 invariant | VERIFIED | File exists at `tools/balance-sim/__tests__/liveVsAggregate.test.ts`; passes in full suite (6 tests) |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `intlWindow.ts` acceptCallup | `liveTrigger.ts` `playerLiveTie` | `playerLiveTie(continental, player.contract.clubId, 'continental')` | WIRED | Line 200 in intlWindow.ts; import at line 7; returns to watchLive + guards with `isPlayerFit()` |
| `watchLive.ts` | `liveTimeline.ts` `buildLiveTimeline` | `buildLiveTimeline(tie, ctx, rng.liveMatch)` | WIRED | `watchLive.ts` line 96; imports at line 6 |
| `LiveMatchScreen.tsx` | route params timeline | `route.params?.timeline` | WIRED | Line 47; `route.params?.timeline` read |
| `ShootoutScreen.tsx` | `resolveShootout` (CR-01 re-resolve on input) | `onTake(choice)` → `resolveShootout({...so.context, playerChoice: validated}, so.seed)` | WIRED | Lines 68–90; `validatePenaltyChoice` at trust boundary; `buildShootoutBeats` rebuilds displayed beats |
| `advanceMatchday.ts` `watchLiveLeagueMatch` | `watchLive.ts` | `watchLive(tie, { kind: 'league', needsShootout: false })` | WIRED | Lines 317–323; CR-02 fix: `kind: 'league'` + `needsShootout: false` — no shootout for league draws |
| `matchday.tsx` | `WatchLiveButton.tsx` | `WatchLiveButton` rendered beside AVANZAR | WIRED | Per 05-02-SUMMARY.md and `WatchLiveButton.tsx` existence; `watchLiveLeagueMatch` callback |
| `tools/balance-sim/run.ts` | `assertLiveVsAggregateConsistency` | called once per harness run after season loop | WIRED | Per 05-04-SUMMARY.md + `harness:long` output `OK SC5: 1000 matches × 2 profiles` |

---

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|--------------|--------|--------------------|--------|
| `LiveMatchScreen.tsx` | `timeline.beats` | `route.params.timeline` set by `watchLive` command | Real domain-synthesized beats from `buildLiveTimeline`; aggregate scoreline from existing resolver | FLOWING |
| `LiveHeader.tsx` | `rating` prop | `timeline.line.rating` from `synthesizeLine` | Real position-weighted calculation from player `subStats`; persisted to history | FLOWING |
| `ShootoutScreen.tsx` | `resolvedBeats` | Pre-resolved from `timeline.beats`; re-resolved from `resolveShootout({...ctx, playerChoice: validated}, seed)` on `onTake` | Player choice drives real `resolvePenalty` math (CR-01 confirmed); NPC kicks from rng.liveMatch | FLOWING |
| `LiveRatingIndicator.tsx` | `rating` | `timeline.line.rating` verbatim (no recomputation) | Same value persisted to `SqliteHistoryStore` via `PlayerLineV1` — no UI-only divergence | FLOWING |

---

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full test suite (621 tests) | `npm test` | 621/621 pass, 1 snapshot pass | PASS |
| Phase-5 targeted tests (65 tests) | `npm test -- --testPathPattern="liveTrigger\|liveTimeline\|penalty\|shootout\|liveVsAggregate\|liveMatch.guard"` | 65/65 pass | PASS |
| Golden determinism | `npm test` (includes match.golden.test.ts) | 1/1 snapshot byte-identical | PASS |
| Real-name sweep | `npm run sweep:realnames` | `OK: no real names in release bundle.` | PASS |
| TypeScript | `npx tsc --noEmit` | 0 errors (no output) | PASS |
| Long harness (SC5 + 7 world invariants + 3 life invariants) | `npm run harness:long` | Exit 0; `OK SC5: 1000 matches × 2 profiles — consistent (CD-07)` | PASS |
| liveMatch sub-stream zero base draws | `tests/domain/rng/phase5SubStreams.test.ts` | `baseState === 3` assertions pass | PASS |
| CR-01 integration: choice drives outcome through screen | `liveMatch.guard.test.tsx` CR-01 describe block | Both assertions pass (choice matches domain, different choices produce different outcomes) | PASS |
| CR-02: drawn league match does not spawn shootout | `watchLive.ts` `needsShootout` flag; `watchLiveLeagueMatch` passes `false` | Structural fix verified in source; `kind: 'league'`, `needsShootout: false` at advanceMatchday.ts lines 317–323 | PASS |
| CD-06 single-input guard | `liveMatch.guard.test.tsx` CD-06 describe block | 4/4 guard assertions pass: open-play→0 choosers, NPC shootout→0 choosers, player-penalty→exactly 1 chooser | PASS |
| BeatRow display-only (no choice prop) | `grep "onChoice\|choice=" src/ui/screens/live/BeatRow.tsx` | 0 matches | PASS |
| Harness import boundary (Pitfall 5) | `grep "expo-sqlite\|src/ui\|src/stores" tools/balance-sim/invariants.ts` | 0 matches | PASS |

---

### Probe Execution

No conventional `scripts/*/tests/probe-*.sh` probes for this phase. Behavioral spot-checks above serve as the automated verification contract.

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| CAR-03 | 05-01, 05-02 | Match-by-match live simulation triggers for late knockout rounds | SATISFIED | `playerLiveTie` locked predicate + `intlWindow.ts` wiring + 8 unit tests; opt-in `WatchLiveButton` via `advanceMatchday.ts` |
| CAR-04 | 05-01, 05-02 | Live matches present persistent header + 8–15 dramatized beats + skip-to-result; spectator-only | SATISFIED | LiveHeader (4-element), LiveRatingIndicator (verbatim from persisted line), LiveMatchScreen (8–15 beats, Skip→recap), BeatRow display-only (0 choice props) |
| CAR-05 | 05-03 | Penalty shootout micro-mode; player chooses corner+power on own penalty; balanced outcome | SATISFIED | `resolvePenalty` (V5 guard, 0.97 ceiling), `resolveShootout` (D-15 player's-turn detection), `PenaltyChooser` (6-corner + 3-power), `ShootoutScreen` (CR-01 re-resolve on choice), load-bearing guard test |

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/stores/commands/watchLive.ts` | Line 110 | `keeperRating: 68` hardcoded (IN-01 from code review — acknowledged in 05-03-SUMMARY.md as "intentional v1 simplification, not a stub") | Info | The math is balanced around this constant; a future per-opponent keeper rating would be a drop-in refinement. Not a blocking stub. |
| `src/domain/match/synthesizeLine.ts` / `watchLive.ts` | Multiple | `?? 50` default for missing sub-stats (IN-02) | Info | Duplicated magic number; acceptable defensive default; flagged but not blocking |
| `src/domain/match/liveTimeline.ts` | Line ~272 | NPC shootout kick variant cycles by index instead of `pickVariant(..., rng)` (IN-04) | Info | Cosmetic inconsistency with other beat flavor selection; deterministic; not blocking |

No TBD/FIXME/XXX markers found in Phase-5 files. No unresolved debt markers.

---

### Human Verification Required

#### 1. SC4 — Outside Playtest Gate

**Test:** Recruit ≥3 outside testers (not internal developers). Each tester plays ≥5 late-KO live matches from a real career run (continental R16+, WC KO, or Euros KO). After each match, tester records a 1–5 "exciting" rating.

**Expected:** ≥3 of the 5 matches per tester score ≥3/5 (the documented playtest bar for this phase, per ROADMAP SC4 and 05-VALIDATION.md). The criterion is met when ≥3 testers each clear this bar.

**Why human:** Subjective dramatic quality cannot be automated. This is the phase's highest-design-risk gate (D-17 tone, D-18 variety, D-08 earned player prominence) and requires external perspectives to avoid developer blind spots.

---

#### 2. SC5 — Physical Low-End Android Performance

**Test:** On a Galaxy A14-tier (or equivalent agreed low-end Android validation device) running the dev-client build: launch a live continental KO match; observe the full auto-paced beat feed (8–15 beats at 2.2–3.0s dwell) and, if the tie ends level, the penalty shootout micro-mode with the PenaltyChooser. Profile frame rate.

**Expected:** ≥50fps during the live beat reveal, ShootoutTally updates, and PenaltyChooser interaction. Cold-start ≤3s. No visual jank on beat reveal animation (FadeInDown), LiveRatingIndicator D-07 flash, or ShootoutScreen chooser docking.

**Why human:** Physical device deferred per D-18 (same pattern as Phase-4 SC5; Galaxy A14-tier is not available in the current dev environment). Emulator proxy exists but is not a substitute for the physical low-end target. This is the only non-automated half of SC5.

---

### Gaps Summary

No automated gaps. All four plans executed; 621/621 tests pass; harness:long exits 0; tsc 0; lint 0; real-name sweep clean. The two CR blockers identified in the code review (CR-01: player choice inert; CR-02: drawn league match spawning shootout) were fixed in commits `3d671ea` and `dcc112a` respectively and the fixes are verified substantive in the codebase:

- **CR-01 fix** (`ShootoutScreen.tsx` lines 68–90): `onTake(choice)` now calls `resolveShootout({...so.context, playerChoice: validatePenaltyChoice(choice)}, so.seed)` and rebuilds the displayed beats from the re-resolved outcome. The new integration test (`liveMatch.guard.test.tsx` CR-01 section) proves the choice drives the outcome through the full screen path.
- **CR-02 fix** (`watchLive.ts` lines 46–54, `advanceMatchday.ts` lines 317–323): `watchLive` now accepts `needsShootout: boolean`; `watchLiveLeagueMatch` passes `kind: 'league'` and `needsShootout: false`, structurally preventing a drawn league match from ever spawning a shootout.

The only open items are the two human-only gates (SC4 playtest, SC5 device perf), which mirror the established Phase-4 SC5 device-deferred pattern (D-18).

---

_Verified: 2026-05-22_
_Verifier: Claude (gsd-verifier)_
