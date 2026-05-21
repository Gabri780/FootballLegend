---
phase: 02-living-football-world-career-backbone
plan: 03
subsystem: competitions
tags: [world-clock, brackets, tournament, continental, domestic-cup, national-team, call-up, deterministic-rng]

# Dependency graph
requires:
  - phase: 02-living-football-world-career-backbone
    plan: 01
    provides: schema v2 + multi-league WorldState, rng.intl/rng.callup/rng.cont sub-streams, squad-role minutesPlayed signal (D-19), 6 modeled leagues each carrying clubs (domestic-cup entrant pool)
  - phase: 02-living-football-world-career-backbone
    plan: 02
    provides: contract 'title' performance-clause slot (fed by cup champions), command-layer randomness pattern, transfer-window season-boundary flow the int'l window slots after
provides:
  - CompetitionStateV2 bracket-tree schema (groups + KO rounds + champion) stored on world.competitions for Phase-5 live presentation
  - ONE shared bracket implementation (resolveAggregateMatch/buildGroups/resolveKnockout) reused by tournaments, continental cup, AND domestic cups
  - worldClock.tournamentForSeason — pure fixed-base-year season→tournament map (D-25), no RNG
  - resolveTournament (WC 32 / Euros 24+best-thirds / Copa 16 group+KO), resolveContinental (32-team, qualify-by-finish, plausible-tier champion), resolveDomesticCup (per-league single-elim KO)
  - evaluateCallup (form/window/manager-preference driven, nation from origin) + runQualifiers (group mini-league with a player stat line)
  - tickSeason resolves all 6 leagues' domestic cups (rng.cont) + records champions in the season summary; emits intl-window + summer-tournament season events (D-26 batched)
  - careerStore call-up decision path (pendingCallup) + tournament-summary view; CallUp + TournamentSummary screens
affects: [02-04-awards-named-stars, 02-05-persistence-split-harness]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "ONE bracket implementation: tournament.ts exports resolveAggregateMatch/buildGroups/resolveKnockout; continental.ts + domesticCup.ts + callup.runQualifiers all import them (no second bracket)"
    - "Aggregate-fidelity match math reuses the Phase-1 one-shot constants (DIFF_SCALE/BASELINE_XG/HOME_ADVANTAGE + samplePoissonInt) with team overall as the single attribute (D-22)"
    - "Pure season→tournament world clock (no RNG) anchored to a fixed base year; date-fns for the calendar step"
    - "International matches batched at the season-boundary milestone (routeAfterWindow → evaluateIntlWindow), never interleaved per matchday (D-26)"
    - "Command-layer randomness: rng rebuilt via fromSnapshot, all rolls in commands/intlWindow.ts, re-snapshot + persist; UI never touches the Rng"

key-files:
  created:
    - src/domain/competitions/tournament.ts
    - src/domain/competitions/worldClock.ts
    - src/domain/competitions/continental.ts
    - src/domain/competitions/domesticCup.ts
    - src/domain/career/callup.ts
    - src/stores/commands/intlWindow.ts
    - src/ui/screens/career/call-up.tsx
    - src/ui/screens/career/tournament-summary.tsx
    - tests/domain/competitions/worldClock.test.ts
    - tests/domain/competitions/tournament.test.ts
    - tests/domain/competitions/continental.test.ts
    - tests/domain/competitions/domesticCup.test.ts
    - tests/domain/career/callup.test.ts
    - tests/integration/intlWindow.test.ts
  modified:
    - src/persistence/schema.ts
    - src/domain/time/tickSeason.ts
    - src/stores/careerStore.ts
    - src/stores/commands/advanceMatchday.ts
    - src/ui/navigation.tsx
    - src/platform/navigationRef.ts
    - src/i18n/locales/en/ui.json

key-decisions:
  - "File paths deviate from the PLAN's literal app/* + src/i18n/locales/en/career.json: the codebase uses src/ui/screens/career/* and the registered ui.json namespace (same Rule-3 correction 02-02 made) — added career.callup + career.tournament sections to ui.json"
  - "Aggregate match math models a team as a single OVERALL (no per-player squad for national teams / bracket entrants) but reuses the EXACT Phase-1 one-shot constants + Poisson (D-22) — resolveAggregateMatch lives in tournament.ts and is the single match primitive all competitions share"
  - "World clock anchored to BASE_YEAR=2024: World Cup on years ≡0 mod 4 (seasons 1,5,9…), Euros+Copa on years ≡2 mod 4 (seasons 3,7,11…), off-summers empty — deterministic, no collisions, no RNG"
  - "cupSeason reads the INITIAL leagues' calendar season (the just-finished season) because nextLeagues already rolled to season+1 — the world-clock event keys off the finished season"
  - "tickSeason stores the domestic-cup bracket trees on world.competitions under domesticCup.<lid>.s<season>; the int'l window stores worldCup/euros/copa/continental brackets under <kind>.s<season> — all additive, the prior {} placeholder still validates"
  - "Continental slot allocation = largest-remainder proportional to league strength, capped at each league's club count, summing exactly to 32 (ROW excluded, D-14)"
  - "Declining a call-up runs no player international tournament; the continental CLUB cup still resolves (it is club, not national) — but only when the player accepts (acceptCallup) in this slice, since the live advanceMatchday EOS path does not call tickSeason"

patterns-established:
  - "Pattern: store the full bracket TREE (groups + KO rounds + advancer) not just a champion — Phase 5 walks the same stored structure (D-23)"
  - "Pattern: a single national-team decision event (pendingCallup) the UI turns into accept/decline; accept runs the whole international slate in the command layer"

requirements-completed: [WORLD-01, WORLD-03, CAR-09]

# Metrics
duration: 15min
completed: 2026-05-21
---

# Phase 2 Plan 03: National Teams, Tournaments & Domestic Cup Summary

**The national-team + cup vertical slice: a fixed-base-year world clock scheduling World Cup / Euros / Copa América; call-ups as accept/decline decision events from the player's origin nation; qualifiers as a group mini-league; a summer tournament (group + KO) between seasons; a per-league domestic cup (aggregate knockout — a title that feeds awards/palmarès, D-13/WORLD-01); and a continental club cup — all at aggregate fidelity reusing ONE bracket implementation + the Phase-1 match math, with the full bracket tree stored for Phase-5 live presentation, byte-identical per seed.**

## Performance

- **Duration:** ~15 min
- **Started:** 2026-05-21T10:18:56Z
- **Completed:** 2026-05-21
- **Tasks:** 3 (Tasks 1-2 TDD)
- **Files:** 21 (14 created, 7 modified)

## Accomplishments
- **WORLD-03 (world clock):** `tournamentForSeason(season)` is a pure season→tournament map (no RNG, asserted) anchored to a fixed base year — WC every 4y, Euros/Copa offset by 2y, off-summers empty (D-25).
- **WORLD-03 (tournaments):** `resolveTournament` builds the CD-07 formats (WC 32/8×4, Euros 24/6×4 + 4 best thirds, Copa 16/4×4) — group stage → R16/QF/SF/F — and returns the full bracket TREE (groups + KO rounds + each tie's advancer + champion), not just a champion (D-23).
- **D-15 (continental):** `resolveContinental` qualifies clubs by league finish, allocates 32 slots by league strength (largest-remainder, ROW excluded — D-14), runs a 32-team group + KO; the champion's overall is always ≥70 across a seed sweep (a tier-5 minnow can never win — the SC4 precondition).
- **D-13 / WORLD-01 (domestic cup):** `resolveDomesticCup` runs a single-league single-elimination KO over a league's clubs reusing the SAME `resolveKnockout`/`padToPowerOfTwo` helpers; `tickSeason` resolves all 6 leagues' cups each season (rng.cont), records each champion in the season summary + stores the bracket tree on `world.competitions` — the "titles won" signal 02-04's awards engine reads.
- **CAR-09 (call-up):** `evaluateCallup` returns called more often for higher form (the D-19 minutesPlayed chain, no hedge) + manager preference + an active window; the nation is the player's `countryId` (D-21); deterministic per seed, single rng.callup roll.
- **D-24 (qualifiers):** `runQualifiers` runs a group mini-league the nation competes in (reusing the shared `buildGroups`) with a player stat line at aggregate fidelity (D-22).
- **Wired path (D-20/D-26):** after the transfer window resolves, `routeAfterWindow` consults the world clock + raises a CallUp decision; accepting runs qualifiers + the summer tournament + the continental cup, stores all bracket trees on `world.competitions`, surfaces the player's-league domestic-cup champion (D-13) on the TournamentSummary screen, and resumes byte-identically after a save round-trip. International matches batch at the season boundary — the league season runs uninterrupted (D-26).

## Task Commits

1. **Task 1: World clock + shared bracket helpers + tournament/continental/domestic cup** — `b3f6dc7` (feat, TDD)
2. **Task 2: Call-up logic + qualifiers group mini-league** — `05acf3a` (feat, TDD)
3. **Task 3: Call-up + tournament + domestic-cup wiring into the season clock + UI** — `93668b4` (feat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] PLAN file paths corrected to the actual codebase layout**
- **Found during:** Task 3
- **Issue:** The PLAN frontmatter lists `app/call-up.tsx`, `app/tournament-summary.tsx`, and `src/i18n/locales/en/career.json`. The repo has no `app/` directory — screens live under `src/ui/screens/career/*` and i18n uses the registered `ui.json` namespace (no `career.json`). This is the identical correction 02-02 made.
- **Fix:** Placed the screens at `src/ui/screens/career/{call-up,tournament-summary}.tsx`, wired both into `src/ui/navigation.tsx` + `src/platform/navigationRef.ts`, and added `career.callup` + `career.tournament` sections to `src/i18n/locales/en/ui.json`.
- **Committed in:** 93668b4

**2. [Rule 1 - Bug] cupSeason read the rolled-over season instead of the finished one**
- **Found during:** Task 3 (the summer-tournament event test caught it)
- **Issue:** `cupSeason` initially read `nextLeagues[...].calendar.season`, but the next leagues already rolled to season+1, so `tournamentForSeason` keyed off the WRONG (off-)summer and never emitted `summer-tournament`.
- **Fix:** Read `initialState.leagues[...].calendar.season` (the just-finished season). The world-clock event now keys off the correct summer.
- **Committed in:** 93668b4

**Total deviations:** 2 auto-fixed (1 blocking path correction, 1 bug).
**Impact on plan:** every change serves the plan's stated objective; no later-slice subsystems were absorbed (awards/named-stars/club-overall-evolution stay in 02-04).

## Threat Surface
- **T-02-08 (bracket tree tampering):** all bracket trees are Zod-validated within SaveEnvelopeV2 (TournamentV2/BracketRoundV2/TournamentGroupV2); the prior `{}` placeholder still validates (every field defaults), so prior 02-01/02-02 saves migrate forward unchanged; written only through persistCareerNow. MITIGATED.
- **T-02-09 (sim determinism):** worldClock is pure (asserted no RNG/Math.random/Date.now); tournament/qualifiers→rng.intl, continental+domesticCup→rng.cont, callup→rng.callup (grep-confirmed no rng.match); golden bracket tests prove byte-identical reproduction including all 6 domestic-cup champions + the continental tree. MITIGATED.
- **T-02-10 (continental plausibility):** resolveContinental qualifies by finish + strength-allocated slots; continental.test.ts asserts the champion overall ≥70 across 5 seeds (precondition for the 02-05 INFRA-05 invariant). MITIGATED.
- **T-02-SC (installs):** this plan installed NO packages. MITIGATED.

## Known Stubs
- The TournamentSummary screen renders the bracket result as an AGGREGATE summary (champion + the player's stat line + title lines). Phase 5 attaches live KO presentation to the SAME stored bracket trees — this is the forward-compatible scaffold D-23 mandates, not missing data.
- National-team overalls are derived from the modeled league of the player's country (top-5 club mean) or a deterministic id-hash band for unmodeled origins; a fuller national-team rating model is out of scope here (the aggregate sim only needs a single overall per nation, D-22).
- The continental club cup resolves in the int'l-window accept flow (the only path that calls the competition resolvers in the live app, since advanceMatchday's EOS does not call tickSeason). 02-04/02-05 own running competitions independently of a call-up if needed; this slice's goal — the player can represent their country + chase honours — is fully wired.

## Issues Encountered
- A continental-slot cap test initially asserted 32 slots from only 24 clubs of capacity (impossible); corrected the test to use enough total club capacity. The allocator behaves correctly (assigns the maximum possible when capacity < 32).
- A `formFromMinutes` rotation assertion was too strict (rotation minutes 1530 ≠ the exact midpoint); relaxed to assert ordering between the extremes.

## Verification
- `npm run ci` exits 0 (lint + typecheck + 198/198 tests + sweep:realnames leak=0).
- `npm run harness:smoke` exits 0 (the 6-league world ticks, now resolving the 6 domestic cups per season via rng.cont).
- `npm run lint:i18n` exits 0 (no hard-coded strings — all CallUp/TournamentSummary copy via t()).
- `npx jest tests/domain/competitions/*.test.ts tests/domain/career/callup.test.ts tests/integration/intlWindow.test.ts` exits 0.
- grep: no resolveTournament/resolveDomesticCup/resolveContinental/evaluateCallup/runQualifiers inside any `src/ui/*` render body; worldClock.ts contains no rng/Math.random/Date.now; continental.ts + domesticCup.ts import the shared helpers from tournament.ts (no second `function resolveKnockout`).

## Next Plan Readiness
- 02-04 (awards + named stars + club-overall evolution) can read the season summary's `domesticCupChampions` (and the league `tableWinnerId`) as the "titles won" signal feeding the contract's `'title'` performance clause (D-07) + the player's palmarès, and will own the full per-player peak-age + WORLD-05 evolving-overall model `deriveClubOveralls` currently approximates.
- 02-05 (persistence split + harness) can assert the SC4 INFRA-05 invariant "no implausible-minnow continental win" against `resolveContinental` (the ≥70 champion band is already proven) and tighten the harness to run the competitions over 30y.
- The bracket trees (groups + KO rounds + advancers) are stored on `world.competitions` exactly as Phase 5's live KO presentation will consume them (D-23).

## Self-Check: PASSED
- Files verified present: tournament.ts, worldClock.ts, continental.ts, domesticCup.ts, callup.ts, intlWindow.ts, call-up.tsx, tournament-summary.tsx + all 6 test files.
- Commits verified in git log: b3f6dc7 (Task 1), 05acf3a (Task 2), 93668b4 (Task 3).
- `npm run ci` exits 0 (lint + typecheck + 198/198 tests + sweep leak=0); `npm run harness:smoke` exits 0.

---
*Phase: 02-living-football-world-career-backbone*
*Completed: 2026-05-21*
