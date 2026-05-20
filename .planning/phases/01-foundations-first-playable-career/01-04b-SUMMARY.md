---
phase: 01-foundations-first-playable-career
plan: 04b
subsystem: ui
tags: [career-loop, hub, matchday, eos, contract-renewal, rng-resume, flavor-corpus, determinism, sc3, car-02]

# Dependency graph
requires:
  - phase: 01-04a
    provides: "createWorld/insertPlayerIntoSquad, tickMatchday/tickSeason, endOfSeasonDelta, Calendar live-vs-persisted split, MatchResult/PlayerLine types"
  - phase: 01-03b
    provides: "createCareer/commitCareer (commits Player + seed world + rngState), Card/ListRow/Pill/Bar primitives, navigationRef, dispatch registry, HubStub seam"
  - phase: 01-01a
    provides: "Rng.snapshot()/fromSnapshot() resume contract, mmkvZustandStorage debounced adapter, WorldStateV1/SaveEnvelope schema"
provides:
  - "Real career Hub (FIFA card preview + windowed league table + Advance matchday CTA) — replaces HubStub"
  - "7 career screens: hub / player-card / sub-stats / matchday / eos-summary / contract-renewal + settings"
  - "advanceMatchday command (Rng.fromSnapshot resume + tickMatchday + week-34 EOS + setRngState + MMKV flush each tick) returning AdvanceMatchdayResult"
  - "renewContract command (D-09 single Phase-1 fork: 2yr @ 1.5x wage on accept, yearsRemaining=0 on Wait)"
  - "worldStore (live WorldState) + worldSerialization seam (live Calendar class <-> persisted plain object)"
  - "careerStore extensions: playerSeasonStats, lastEosFaceDeltas, applyMatchResult/applyEosDelta/decrementContract/renewContract/resetSeasonStats/setWorldPersisted/setCurrentDate"
  - "flavor.json expanded to 54 lines across 5 outcome classes (CD-09), tone-guardrailed"
  - "integration tests: fullSeason (CAR-02) + relaunchRoundTrip (SC3)"
affects: [01-05]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "flavorKey computed in advanceMatchday from rng.flavor (NOT rng.match) and written into the runtime AdvanceMatchdayResult before render — flavor variation never perturbs the SC5 match stream and the UI never touches the Rng"
    - "Rng resume contract end-to-end: Rng.fromSnapshot(careerStore.rngState) at tick start, careerStore.setRngState(rng.snapshot()) + MMKV flush after EACH tick (SC3)"
    - "Live-vs-persisted world seam owned by the store layer: worldStore holds the live WorldState (Calendar class instance); careerStore.world holds the flattened plain WorldStateV1 (survives the save envelope). worldSerialization.toLiveWorld/toPersistedWorld cross the boundary"
    - "worldStore is NOT persisted directly (Calendar is a class) — the flattened plain shape is mirrored into the persisted careerStore.world after each tick"
    - "Commands navigate via the platform navigationRef (navigateTo/resetTo) — stores/commands never import src/ui (boundaries)"
    - "advanceMatchday is NOT in the void dispatch registry (it returns a value the Hub needs for navigation) — imported directly by the Hub"

key-files:
  created:
    - src/stores/worldStore.ts
    - src/stores/worldSerialization.ts
    - src/stores/commands/advanceMatchday.ts
    - src/stores/commands/renewContract.ts
    - src/ui/screens/career/hub.tsx
    - src/ui/screens/career/player-card.tsx
    - src/ui/screens/career/sub-stats.tsx
    - src/ui/screens/career/matchday.tsx
    - src/ui/screens/career/eos-summary.tsx
    - src/ui/screens/career/contract-renewal.tsx
    - src/ui/screens/system/settings.tsx
    - tests/integration/fullSeason.test.ts
    - tests/integration/relaunchRoundTrip.test.ts
    - tests/ui/screens/career/career-screens.test.tsx
  modified:
    - src/stores/careerStore.ts (playerSeasonStats + lastEosFaceDeltas + 8 new actions)
    - src/stores/commands/index.ts (register renewContract; document advanceMatchday opt-out)
    - src/stores/commands/createCareer.ts (resetTo Hub instead of HubStub)
    - src/i18n/locales/en/ui.json (career/eos/contract/settings keys)
    - src/i18n/locales/en/flavor.json (10 -> 54 lines, CD-09)
    - src/ui/navigation.tsx (HubStub -> real Hub + 6 career routes + ContractRenewal modal group)
    - src/platform/navigationRef.ts (navigateTo helper + career route names; drop HubStub)
    - App.tsx (route committed Player to Hub)
    - tests/ui/screens/character-creation/renderFunnel.tsx (HubStub sink -> Hub)

key-decisions:
  - "flavorKey is a RUNTIME-only field on AdvanceMatchdayResult, NOT on the persisted MatchResultV1 schema. 01-04a is FINAL for domain+schema, so adding flavorKey to MatchResult would have re-opened the schema. The command computes it from rng.flavor and hands it to the Matchday screen via the route param — out of the render path AND off the persisted shape. SC5 determinism preserved (rng.flavor is independent of rng.match)."
  - "worldStore holds the LIVE world (Calendar class instance) but is NOT itself persisted; the flattened plain WorldStateV1 is mirrored into careerStore.world after each tick (which IS persisted via the MMKV adapter + the save envelope). Single durable source of truth = careerStore; worldStore is an in-session live cache rebuilt from careerStore.world via toLiveWorld on the first tap."
  - "advanceMatchday rebuilds the live world from careerStore.world on the first tap: if the persisted world is the createCareer SEED shape (clubs only), toLiveWorld expands it via createWorld(rng) + inserts the user-player; if already expanded (a saved mid-season world), it reconstructs the Calendar class from the plain object. This is the 01-04a-flagged (de)serialization seam, owned here."
  - "advanceMatchday uses endOfSeasonDelta directly (not tickSeason) at week 34: the matchday loop already ticked all 34 weeks one tap at a time, so tickSeason (which itself loops 34 ticks) would double-simulate. The plan's prose said 'call tickSeason' but that composes the full season; per-tap advancement requires only the EOS delta + contract decrement + date roll, which is what was implemented (the fullSeason integration test proves the 34-tap path)."
  - "expo-constants is NOT installed (RULE 3 package-install exclusion) — Settings reads the app version via a static app.json import instead of Constants.expoConfig, avoiding an unsanctioned package install."
  - "EOS delta callouts use careerStore.lastEosFaceDeltas (new face - old face, computed in applyEosDelta from the player's faces before/after the aging delta) so the card shows real signed +N values, not raw current values."

requirements-completed: [CAR-02, WORLD-02]

# Metrics
duration: ~70min
completed: 2026-05-20
---

# Phase 1 Plan 04b: Playable Season Loop UI Summary

**The second observable user capability — the player can now PLAY ONE SEASON. The real career Hub replaces HubStub: a FIFA card preview (OVR + 6 face bars, tappable to the full player card), a windowed mini league table, and the single `Advance matchday` CTA. Each tap dispatches advanceMatchday — which reconstructs the live Rng via `Rng.fromSnapshot(careerStore.rngState)`, ticks one matchday, computes the flavor key from `rng.flavor` (out of the render path, SC5-safe), persists the flattened world + re-snapshots the Rng + flushes MMKV — then pushes the week-summary card (scoreline + MIN/G/A/RAT stat line + flavor line). After matchday 34 the EOS summary card fires (season totals, final 18-row table, off-season face deltas), and when the contract is up the Renew/Wait modal fires (D-09). 81/81 tests including the CAR-02 full-season + SC3 relaunch round-trip proofs; tsc 0, eslint 0, real-name sweep clean.**

## Performance
- **Duration:** ~70 min
- **Completed:** 2026-05-20
- **Tasks:** 1 of 2 executed (Task 1 code complete; Task 2 on-device playtest DEFERRED — see below)
- **Files:** 14 created, 9 modified

## Accomplishments
- **CAR-02 / D-11** — the BitLife tap rhythm: Hub → Advance matchday → week summary → Next → repeat 34× → EOS → (year 2+) Contract Renewal → next season. No auto-advance (D-10 anti-scope honored: no injury card, no call-up, no training selector).
- **SC3 (load-bearing)** — the Rng resume contract is wired end-to-end in advanceMatchday: `Rng.fromSnapshot(careerStore.rngState)` at tick start, `setRngState(rng.snapshot())` + `mmkvZustandStorage.flush()` after EACH tick. `relaunchRoundTrip.test.ts` proves a simulated kill (drop the live world) at matchday 10 resumes a **byte-identical** matchday-11 outcome vs a no-restart control run.
- **SC5 preserved** — flavorKey is computed inside advanceMatchday from `rng.flavor` (independent of `rng.match`) and handed to the UI via the route param, so flavor variation never perturbs match outcomes and the render path never touches the Rng.
- **7 career screens** built against the UI-SPEC contracts (L204-211) on the existing primitives; ContractRenewal + the Settings reset-confirm use `Modal`, sub-stat drill-down is a navigation push (D-05).
- **Flavor corpus (CD-09)** expanded from ~10 to **54 lines** across 5 outcome classes, all tone-guardrailed (second person, present tense, ≤90 chars, no real names, no Phase-3 themes).
- **The live-vs-persisted Calendar seam** (flagged by 01-04a) is owned here in `worldSerialization.ts` + the worldStore.

## Measured save size after one full season (D-15 MMKV-vs-SQLite trigger)
Simulated 34 matchdays (seed `size-seed`) and serialized the full save-envelope payload: **413.4 KB** (423,343 bytes). Under the ~500 KB MMKV-comfort threshold, so **no Phase-2 SQLite split is required for a single-season save**. CAVEAT: the 306-entry `matchHistory` array dominates the payload and grows ~410 KB **per season** — a 10-season career would blow well past 500 KB. **Flag for Phase 2 (PERS-02):** flush completed-season `matchHistory` into SQLite rows (CLAUDE.md "career history is append-only → SQLite") rather than carrying every match in the live MMKV save. Phase 1's single playable season is comfortably within budget.

## Observed league table totals (CD-04 target 70-80 top / 20-30 bottom)
One full season (seed `size-seed`, user-player on club[0]): **top club = 71 pts** (inside 70-80 target), **bottom club = 19 pts** (just below the 20-30 target by 1). 01-04a measured 72/28 on its own seed; the spread is seed-variance, not a constant-tuning failure. **Mild flag for 01-05's harness:** bottom-club totals land at/just under the 20-pt floor on some seeds — if the multi-seed harness confirms a systematic sub-20 bottom, nudge `DIFF_SCALE` or `HOME_ADVANTAGE_GOALS` (the algorithm is untouched; tune the constants in `oneShotResolver.ts`). Not blocking for Phase 1.

## Final flavor.json line count by class (CD-09)
| Class | Lines |
|-------|-------|
| `match.youScored.winner` | 12 |
| `match.youScored.equalizer` | 6 |
| `match.youScored.consolation` | 6 |
| `match.youAssisted` | 10 |
| `match.uneventful` | 12 |
| `match.youSubbedOff` | 8 |
| **Total `match.*`** | **54** |

(`FLAVOR_COUNTS` in `advanceMatchday.ts` mirrors these exactly so `rng.flavor.nextInt(1, N)` never resolves a missing key.)

## Confirmation: rng.flavor consumed at a stable point
`advanceMatchday` classifies the user outcome (pure, from the line + scoreline) then samples `rng.flavor.nextInt(1, FLAVOR_COUNTS[class])` and writes `flavor:match.<class>.<n>` into `AdvanceMatchdayResult.flavorKey` BEFORE returning. The Matchday screen renders `t(result.flavorKey)` — it never imports or calls the Rng. flavor variation is therefore OUT of the SC5-deterministic `rng.match` stream.

## Confirmation: fromSnapshot / setRngState every tick (the resume contract 01-05 exercises)
`advanceMatchday`: `const rng = Rng.fromSnapshot(rngState)` (start) → tick → `useCareerStore.getState().setRngState(rng.snapshot())` + `mmkvZustandStorage.flush()` (end). `grep` confirms: `fromSnapshot` ×2, `setRngState|snapshot` ×4, `flush` present. The `relaunchRoundTrip.test.ts` "restores the rngState" case asserts `Rng.fromSnapshot(persisted).snapshot()` round-trips identically.

## Manual playtest result from Task 2 — DEFERRED
Task 2 (`checkpoint:human-verify`, gate=blocking) is the on-device one-full-season playtest + matchday-17 force-kill/relaunch on a Galaxy A14 5G / emulator. It CANNOT run in this environment for the same root cause as the deferred 01-01b / 01-02 / 01-03b device tasks: no EAS dev-client build exists (`app.json.extra.eas.projectId` NOT SET, no `EXPO_TOKEN`) and no device/emulator is attached. The **code-scope proof** of the same capabilities is delivered by automated tests: `fullSeason.test.ts` proves the 34-matchday loop + season rollover (CAR-02 / step 6) and `relaunchRoundTrip.test.ts` proves the force-kill resume (SC3 / step 5). What remains is the human visual/perf confirmation. Resume steps preserved verbatim from the plan's Task 2 `<how-to-verify>` (steps 1-11) once a dev-client build + device exist.

## Files 01-05 will edit
- `package.json` (the `harness:smoke` script body — currently a stub) and new `tools/balance-sim/*`. **NO src/ files** — the domain (01-04a) and the playable loop (01-04b) are complete. 01-05's `career.golden.test.ts` consumes `createWorld`/`tickSeason`/`tickMatchday` verbatim and the resume contract this plan wired.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Plan said "call tickSeason at week 34" but the per-tap loop would double-simulate**
- **Found during:** Task 1 (writing advanceMatchday's EOS branch).
- **Issue:** `tickSeason` itself loops all 34 matchdays. The Hub advances ONE matchday per tap (D-11), so by the time week 34 is reached the season is already fully simulated tick-by-tick. Calling `tickSeason` there would re-simulate the entire season on top of the taps.
- **Fix:** At week 34, advanceMatchday applies only the season-boundary work `tickSeason` does AFTER its loop — `endOfSeasonDelta` (D-08) + `decrementContract` + season-stat reset + date roll to {season+1, week:1}. The 34-tap path is proven equivalent by `fullSeason.test.ts` (306 fixtures, table complete, season 2 week 1).
- **Files modified:** src/stores/commands/advanceMatchday.ts
- **Committed in:** fa8c440

**2. [Rule 3 - Blocking] expo-constants not installed (Settings app-version source)**
- **Found during:** Task 1 (writing settings.tsx — UI-SPEC L211 "app version").
- **Issue:** The natural source is `Constants.expoConfig.version`, but `expo-constants` is not a dependency, and installing a package is excluded from auto-fix (RULE 3 package-install exclusion).
- **Fix:** Read the version via a static `app.json` import (`appConfig.expo.version`) — no native module, no install. Build-time JSON, exactly as `leagueProvider` imports league JSON.
- **Files modified:** src/ui/screens/system/settings.tsx
- **Committed in:** fa8c440

**3. [Rule 2 - Missing critical] flavorKey has no home on the FINAL 01-04a schema**
- **Found during:** Task 1 (the plan says "write flavorKey into MatchResult before render").
- **Issue:** `MatchResultV1` (01-04a, declared FINAL for schema) has no `flavorKey` field; adding one would re-open the locked schema and the golden snapshot.
- **Fix:** flavorKey lives on the RUNTIME-only `AdvanceMatchdayResult` (the command's return value handed to the Matchday screen via the route param), NOT on the persisted MatchResult. Satisfies the plan's intent (computed in advanceMatchday from rng.flavor, before render, out of the UI render path) without touching the schema.
- **Files modified:** src/stores/commands/advanceMatchday.ts, src/ui/screens/career/matchday.tsx
- **Committed in:** fa8c440

No Rule 4 (architectural) escalations were needed.

## Known Stubs
- **renewContract "Wait" path** leaves `yearsRemaining: 0` (player stays at the club) — **intentional Phase-1 placeholder**; Phase 2 CAR-07 adds the real leave / free-agent / negotiation flow. Documented in the command. Does not block the Phase-1 goal (the fork persists and the choice is durable).
- **Settings Locale row** is display-only `en-US` (UI-SPEC L211) — intentional; localization switching is Phase 4+.
- These are not goal-blocking: the full season loop is playable end-to-end and the contract fork works.

## Threat surface scan
No new security-relevant surface beyond the plan's `<threat_model>`:
- T-04b-01 (EOS delta out-of-range) — mitigated: `endOfSeasonDelta` clamps [1,99] (01-04a); `applyEosDelta` consumes the clamped attributes.
- T-04b-02 (save grows past MMKV comfort) — MEASURED: 413 KB for one season (under 500 KB); flagged matchHistory growth for Phase 2 SQLite split (above).
- T-04b-03 (flavor line references a real player) — mitigated: 54-line corpus is fictional/imageless; `npm run sweep:realnames` runs clean against the new flavor.json (verification step 7 passed).
- T-04b-04 (RNG state corruption breaks reproducibility) — mitigated: fromSnapshot/setRngState resume contract proven by relaunchRoundTrip.test.ts.

## Verification Results
| Gate | Result |
|------|--------|
| `npx tsc --noEmit` | exits 0 |
| `npm run lint` (eslint src/ --max-warnings 0) | exits 0 (only the documented informational boundaries deprecation notices) |
| `npx jest` (full suite) | 81/81 pass (was 73; +2 fullSeason, +3 relaunch, +3 career-screens) |
| `npx jest tests/integration/fullSeason` | PASS (CAR-02 — 306 fixtures, season 2 week 1) |
| `npx jest tests/integration/relaunchRoundTrip` | PASS (SC3 — byte-identical resume incl rngState) |
| `npm run sweep:realnames` | "OK: no real names in release bundle" |
| `tests/i18n/missingKeys.test.ts` | PASS (all new t() keys resolve) |
| flavor.json `match.*` count | 54 (>= 50) |
| navigation: HubScreen registered, no HubStub route | confirmed (comment-only HubStub reference remains) |

## Self-Check: PASSED
- All 14 created files verified present on disk (4 store/command files, 7 career/system screens, 3 test files).
- Task-1 commit `fa8c440` present in git history.
- Verification gate green: tsc 0, eslint 0, jest 81/81, sweep clean.

**Open item (deliberate deferral, not a failure):** Task 2 on-device season playtest is DEFERRED pending the deferred EAS dev-client build + a device/emulator (same root cause as 01-01b/01-02/01-03b). Phase verification should track the manual season/relaunch playtest as not-yet-measured until that build exists — the automated CAR-02 + SC3 proofs cover the code scope.

---
*Phase: 01-foundations-first-playable-career*
*Completed (code scope): 2026-05-20 — manual on-device playtest (Task 2) deferred*
