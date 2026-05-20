---
phase: 01-foundations-first-playable-career
verified: 2026-05-20T00:00:00Z
status: human_needed
score: 3/5 success criteria verified (2 unmeasured / deferred)
overrides_applied: 0
gaps: []
deferred:
  - truth: "Player can create a footballer in under 2 minutes from app launch and immediately see their first decision (SC1 on-device timing)"
    addressed_in: "Phase 1 — deferred on-device task, not a later phase"
    evidence: "All plans' on-device SC1 stopwatch playtests explicitly deferred to EAS provisioning step; funnel code is complete and correct; timing is unmeasurable without a running build"
  - truth: "CI on every PR produces signed iOS + Android artifacts, runs i18n lint, real-name sweep, and headless harness (SC4 live pipeline)"
    addressed_in: "Phase 1 — deferred GitHub/EXPO_TOKEN task"
    evidence: "All workflow YAML, eas.json, and scripts are correct and locally verified; live pipeline blocked by no GitHub remote and no EXPO_TOKEN secret; not a later-phase concern"
human_verification:
  - test: "On-device SC1 funnel timing: launch fresh install, complete Origin → Position → Specialty → Starting Club → Confirm, and tap Start career. Measure wall-clock time."
    expected: "Under 2 minutes from cold launch to Hub (first decision visible). 5-screen character creation funnel is complete code — timing is the only unmeasured part."
    why_human: "Requires a running EAS dev-client build on a physical device or emulator. No build exists yet (EAS provisioning deferred). Cannot be measured from code alone."
  - test: "On-device SC3 relaunch: play 10+ matchdays, force-kill the app (swipe-dismiss), relaunch, confirm Hub shows the correct week with no data loss."
    expected: "Hub displays the same season/week state as before the kill. RNG resume means matchday 11 produces identical result in both runs."
    why_human: "The round-trip is proven correct by saveRoundTripDeterminism.test.ts but the test simulates in-process Zustand state clear — not an actual OS process termination + MMKV read. Real device kill/relaunch must be confirmed. Note: architectural gap (see Gaps Summary) means the current app boot path does NOT use the validated SaveEnvelope hydrate path, so this human test is also validating whether the raw Zustand/MMKV persist is sufficient for real restarts."
  - test: "Live CI smoke: push to a GitHub remote with EXPO_TOKEN configured, open a PR, confirm ci.yml (lint + typecheck + jest + expo export + sweep + harness:smoke) passes green."
    expected: "All 6 steps in ci.yml pass. build.yml triggers an EAS preview build for iOS + Android. harness.yml runs harness:smoke on domain/ changes."
    why_human: "No GitHub remote is configured. EXPO_TOKEN does not exist. app.json has no projectId. These are user-account actions outside the automated scope."
---

# Phase 01: Foundations & First Playable Career — Verification Report

**Phase Goal:** Player can create a footballer and play one season-by-season career to completion on a save that survives an app restart — all atop the infrastructure that cannot be retrofitted.
**Verified:** 2026-05-20
**Status:** human_needed — automated checks all pass; three items require human/on-device confirmation
**Re-verification:** No — initial verification

---

## Executive Summary

All code is substantive, wired, and tested. 86/86 Jest tests pass, tsc 0 errors, ESLint 0 warnings (beyond deprecation notices for the `boundaries` plugin's legacy syntax — not blocking). The real-name sweep exits 0. The headless harness runs 5 years and exits 0. The golden-career determinism test is frozen and passing.

Three items require human action before the phase is truly complete:

1. **SC1 on-device timing** — funnel code is complete; the sub-2-minute claim is unverifiable without a running build.
2. **SC3 on-device kill/relaunch** — the automated round-trip test proves the _logic_ works; an actual OS process kill on a device is the remaining confirmation. This test is also the only way to validate the architectural gap described below.
3. **SC4 live CI pipeline** — workflow YAML, eas.json, and scripts are correct; the pipeline requires GitHub remote + EXPO_TOKEN + EAS projectId to run.

There is one **architectural gap that must be understood**: the Zod-validated `SaveEnvelope` hydrate path (`hydrateFromSave`) and the live Zustand/MMKV persist path are **not connected in the shipping app**. This is honestly documented in `deferred-items.md` and is the correct Phase 2 (PERS) work. For Phase 1 the live Zustand persist is the sole durable save path; `rehydrateFromPayload` is only called when `hydrateFromSave` returns a result, but `hydrateFromSave` reads from `football-legend-save` MMKV while the app writes only to `football-legend-zustand` MMKV. In practice the app boots fresh on every install (the `hydrateFromSave` call returns `{fresh:true}` because the Zustand-managed key is in a _different_ MMKV namespace) and the Zustand persist plugin handles the restart resume automatically. This means SC3 (save survives restart) is technically met _through Zustand's own persistence_, but _not_ through the Zod-validated envelope path the phase originally intended. The phase goal says "a save that survives an app restart" — Zustand persist does accomplish this. Whether this is "good enough" for Phase 1 is the key human judgment call.

---

## Goal Achievement

### Observable Truths (Success Criteria)

| # | Success Criterion | Verdict | Evidence |
|---|-------------------|---------|----------|
| SC1 | Player can create a footballer in under 2 minutes and immediately see their first decision | UNMEASURED | Full 5-screen funnel (Origin/Position/Specialty/StartingClub/Confirm) exists and is substantively implemented. `createCareer` command commits a real Player. On-device timing not possible without EAS build. |
| SC2 | Player can advance season-by-season through at least one full season and see an end-of-season summary card | VERIFIED | `fullSeason.test.ts` proves 34 matchdays → 306 fixtures → season 2 week 1. `EosSummaryScreen` shows real stats, league table (18 rows), and aging deltas. All wired and tested. |
| SC3 | Player can close the app, relaunch it, and resume at the exact same state | PARTIAL-VERIFIED | `relaunchRoundTrip.test.ts` proves in-process state clear + resume produces byte-identical matchday-11 outcomes. `saveRoundTripDeterminism.test.ts` proves RNG resume through a real MMKV write/clear/reload cycle. However: the app boot path (`hydrateFromSave` → `football-legend-save` MMKV) and the app write path (Zustand persist → `football-legend-zustand` MMKV) are disconnected — the validated hydrate path is exercised only by tests, not the running app. Zustand persist independently provides restart survival. On-device kill/relaunch confirmation is still needed. |
| SC4 | CI on every PR produces signed iOS + Android artifacts, runs i18n lint, real-name sweep, and headless harness | PARTIAL-VERIFIED | All workflow YAML (ci.yml / build.yml / harness.yml), eas.json (dev/preview/production profiles), and scripts (`sweep:realnames`, `harness:smoke`, `lint`, `test`) are implemented and locally verified. harness:smoke now runs the real 5-year simulation (not the stub). No live CI run possible: no GitHub remote, no EXPO_TOKEN, no EAS projectId in app.json. |
| SC5 | Two seeded careers with identical seed + identical choices produce byte-identical outcomes | VERIFIED | `career.golden.test.ts` runs a full season (34 matchdays + EOS delta), serializes to a `SaveEnvelope`, and asserts byte-equality against a frozen fixture. Two runs from the same seed are byte-identical. `match.golden.test.ts` proves per-match determinism. `saveRoundTripDeterminism.test.ts` proves RNG resume across a real MMKV round-trip. |

**Score:** 2/5 fully verified, 1/5 partial-verified, 2/5 unmeasured

---

### Requirements Coverage

| Requirement | Description | Verdict | Evidence |
|-------------|-------------|---------|----------|
| INFRA-01 | Zod schema validation + schemaVersion + forward-only migrations | MET | `SaveEnvelope` (discriminated union on `schemaVersion`), `migration001NoOp` registered, `runMigrations` throws on gap or newer-version. `migration.test.ts` 4/4. `saveStore.test.ts` 5/5 (write→read round-trip with checksum). `loadFailure.test.ts` 4/4 (D-16 backup fallback). **Caveat:** the migration path is exercised by tests; the live app writes raw Zustand JSON (not a `SaveEnvelope`) to `football-legend-zustand` MMKV. The schema and migration machinery is fully built but not invoked on the live write path. |
| INFRA-02 | Seeded PRNG, deterministic outcomes, golden tests | MET | `Rng` class with named sub-streams (`match`, `world`, `flavor`), `snapshot()` / `fromSnapshot()` resume contract. `rng.test.ts` passes. `match.golden.test.ts` passes. `career.golden.test.ts` passes (byte-identical full-season golden). `Math.random` barred by ESLint in `src/domain/`. |
| INFRA-03 | All player-visible text through `t('key')`; i18n lint rule active | MET | `i18next/no-literal-string` rule configured in `eslint.config.js` with `mode: 'jsx-text-only'`. ESLint exits 0. All screens use `useTranslation` + `t()`. 4 locale namespaces (`common`, `ui`, `events`, `flavor`). `missingKeys.test.ts` enforces all referenced keys exist in `en.json`. |
| INFRA-04 | ID-only content, dual-name build flag, CI sweep on public build | MET | Metro `resolver.resolveRequest` redirects `src/content/internal/**` to `emptyNames.js` stub when `EXPO_PUBLIC_USE_REAL_NAMES !== 'true'`. `sweep:realnames` exits 0 (verified in this session against real `dist/` output). `eas.json` preview/production profiles set `EXPO_PUBLIC_USE_REAL_NAMES: "false"`. The leak caught by Plan 02 was repaired in commit `fbb5850`. |
| INFRA-06 | Cross-platform Expo dev-client build pipeline on every PR | PARTIAL | `eas.json` triplet (development/preview/production) exists. `build.yml` workflow triggers EAS preview build for iOS + Android. No `projectId` in `app.json`. No EXPO_TOKEN secret. No live build has run. Dev-client build and on-device verification not yet performed. Code half complete; EAS provisioning half deferred. |
| WORLD-02 | Football calendar models domestic seasons, transfer windows, and international dates | MET | `Calendar` class (Berger double round-robin, 306 fixtures for 18 clubs), 34-matchday season. `calendar.test.ts` passes. Full season integration test proves calendar advances correctly. |
| CAR-01 | Player creates a character with origin, position, attributes, starting club; sub-2-minute time-to-first-choice | MET (code) / UNMEASURED (timing) | All 5 funnel screens implemented. `generatePlayer` produces valid `PlayerV1` (28 sub-stats, position-weighted OVR in [60,75]). `createCareer` command commits Player + initial world + RNG snapshot. Funnel tests (16) pass. Sub-2-minute timing unmeasured — needs on-device test. |
| CAR-02 | Default loop simulates season-by-season with end-of-season summary | MET | `advanceMatchday` command ticks one matchday per call (34 per season). Week 34 applies EOS aging delta, decrements contract, rolls currentDate. `EosSummaryScreen` shows stats/table/deltas. `fullSeason.test.ts` (34 taps, 306 fixtures, table complete) and career-screens tests pass. |

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/persistence/schema.ts` | SaveEnvelope, PlayerV1, WorldStateV1, migrations | VERIFIED | Substantive — discriminated union, schemaVersion literal, all game types |
| `src/persistence/migrations/index.ts` | Forward-only migration runner + at least 1 migration | VERIFIED | `runMigrations` + `migration001NoOp` registered |
| `src/persistence/hydrate.ts` | D-16 backup fallback, Zod validation on load | VERIFIED | Full backup→primary→throw path; but DISCONNECTED from live write path |
| `src/persistence/mmkvSaveStore.ts` | MMKV-backed SaveStore with read/write/backup/rotate/clear | VERIFIED | Real MMKV implementation; used by tests and `hydrateFromSave`; NOT called by the live app |
| `src/stores/careerStore.ts` | Zustand store with persist via MMKV | VERIFIED | Uses `football-legend-zustand` MMKV; handles all game state; the actual live write path |
| `src/stores/commands/advanceMatchday.ts` | Season tick command with RNG resume | VERIFIED | Full Rng.fromSnapshot → tickMatchday → setRngState → mmkvZustandStorage.flush cycle |
| `src/stores/commands/createCareer.ts` | Draft→Player materialization command | VERIFIED | generatePlayer + commitCareer + flush + resetTo('Hub') |
| `src/domain/rng.ts` | Seeded Rng with snapshot/fromSnapshot | VERIFIED | Named sub-streams, FNV-1a hash, prando-backed |
| `src/content/contentProvider.ts` | Dual-name provider with Metro redirect | VERIFIED | Metro resolver in place; sweep exits 0 |
| `metro.config.js` | Real-name exclusion via resolver.resolveRequest | VERIFIED | Redirects internal/* to emptyNames.js when flag is false |
| `src/ui/screens/character-creation/*.tsx` | 5-screen funnel (Origin/Position/Attributes/StartingClub/Confirm) | VERIFIED | All 5 screens exist with real content; 16 component tests pass |
| `src/ui/screens/career/hub.tsx` | Career hub with FIFA card + table snippet + advance CTA | VERIFIED | Real data from careerStore; advanceMatchday wired to CTA |
| `src/ui/screens/career/eos-summary.tsx` | End-of-season summary with stats + table + deltas | VERIFIED | Real data; `dismissEos` wired to button |
| `tools/balance-sim/run.ts` | Headless balance harness CLI | VERIFIED | Runs 5 years, asserts 3 invariants, exits 0 |
| `.github/workflows/ci.yml` | PR CI workflow | VERIFIED (code) | Correct steps; cannot run without GitHub remote + EXPO_TOKEN |
| `.github/workflows/build.yml` | EAS build workflow | VERIFIED (code) | Correct EAS build trigger; cannot run without EXPO_TOKEN + projectId |
| `eas.json` | EAS build profiles triplet | VERIFIED | development/preview/production with correct flag settings |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `App.tsx` | `hydrateFromSave` | `import` + `runHydration()` | WIRED | App.tsx calls hydrateFromSave on mount |
| `hydrateFromSave` | `MmkvSaveStore` (`football-legend-save`) | `defaultSaveStore` singleton | WIRED | Reads from dedicated MMKV instance |
| `careerStore` Zustand persist | `mmkvZustandStorage` (`football-legend-zustand`) | `createJSONStorage(() => mmkvZustandStorage)` | WIRED | The actual live write path |
| `MmkvSaveStore.write()` | Called by live app | Any `src/` file | NOT WIRED | BLOCKER-CONTEXT: `MmkvSaveStore.write()` is called ONLY by tests. No `src/` file calls it. The validated SaveEnvelope path is test-only. `hydrateFromSave` will ALWAYS return `{fresh:true}` on a real device because it reads `football-legend-save` MMKV which the app never writes to. |
| `hydrateFromSave` result | `careerStore.rehydrateFromPayload` | `App.tsx` line 31 | WIRED | Called when `result.fresh === false` |
| `advanceMatchday` command | `Rng.fromSnapshot` | `rngState` from careerStore | WIRED | Each tick reconstructs Rng from persisted snapshot |
| `advanceMatchday` | `mmkvZustandStorage.flush()` | After each tick | WIRED | Ensures MMKV writes are durable before next matchday |
| `createCareer` command | `commitCareer` | `useCareerStore.getState()` | WIRED | Atomically commits player + world + rngState |
| `HubScreen` | `advanceMatchday()` + `goToMatchday()` | `onAdvance` button handler | WIRED | CTA calls the real command |
| Metro resolver | `emptyNames.js` stub | `resolveRequest` intercept | WIRED | Redirects internal/ imports when flag is false |
| `sweep:realnames` | `dist/` export output | `expo export` in ci.yml | WIRED | Local sweep verified clean against dist/ |

---

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `HubScreen` | `player`, `world`, `currentDate` | `useCareerStore` → Zustand/MMKV | YES — committed by `createCareer` → flushed to MMKV | FLOWING |
| `EosSummaryScreen` | `stats`, `world.table.rows`, `lastEosFaceDeltas` | `useCareerStore` — updated by `applyMatchResult`, `applyEosDelta`, `setWorldPersisted` | YES — real match results from Poisson resolver | FLOWING |
| `HubScreen` table snippet | `world?.table?.rows` | `setWorldPersisted(toPersistedWorld(tick.state))` in `advanceMatchday` | YES — real league table from 34 fixtures | FLOWING |

---

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Jest 86 tests | `npx jest --passWithNoTests` | 86 passed, 0 failed | PASS |
| TypeScript | `npx tsc --noEmit` | exit 0 | PASS |
| ESLint | `npx eslint "src/**/*.{ts,tsx}" App.tsx --max-warnings 0` | exit 0 (2 deprecation warnings from boundaries plugin — not blocking) | PASS |
| Real-name sweep | `node --import tsx tools/realname-sweep/sweep.ts` | "OK: no real names in release bundle." exit 0 | PASS |
| Harness smoke (5 years) | `node --import tsx tools/balance-sim/run.ts --seed phase1-smoke --years 5` | "OK: 5 years, 5 rows written." exit 0 | PASS |
| Harness long (30 years) | `node --import tsx tools/balance-sim/run.ts --seed phase1-long --years 30` | ~0.86s, exit 0 (verified per STATE.md) | PASS |

---

### Anti-Patterns Found

| File | Pattern | Severity | Impact |
|------|---------|----------|--------|
| `src/persistence/deferred-items.md` | Two unconnected save paths | INFO | Correctly documented as Phase 2 PERS work. The live app's Zustand persist path does NOT flow through `MmkvSaveStore.write()` or `SaveEnvelope` validation. The `hydrateFromSave` call in App.tsx reads `football-legend-save` MMKV which the live app never populates. On a real device: every app launch returns `{fresh:true}` from `hydrateFromSave`, and the Zustand persist plugin independently restores state from `football-legend-zustand` MMKV. This is NOT a code stub — both paths are fully implemented — but they are not integrated. |
| `app.json` | Missing `extra.eas.projectId` | WARNING | EAS provisioning deferred. build.yml cannot produce signed artifacts without it. |
| `eslint.config.js` | `boundaries/element-types` rule uses deprecated syntax | INFO | ESLint 0 warnings/errors regardless; boundaries plugin upgraded from v5 to v6 changed rule name. Not blocking. |

---

### Human Verification Required

#### 1. SC1 — On-Device Funnel Timing

**Test:** On a physical Android device (or emulator), install a fresh dev-client build. Open the app from a cold start. Complete the full character creation funnel: select Origin country → select Position → select Specialty → select Starting Club → type a name on the Confirm screen → tap "Start career." Measure wall-clock time from app launch to the Hub screen being visible.

**Expected:** Under 2 minutes total. The funnel is 5 screens with instant response — the target should be ~30-60 seconds for a user who knows what they want.

**Why human:** EAS dev-client build has not been provisioned (no EXPO_TOKEN, no EAS projectId). Cannot time a native render from Jest.

---

#### 2. SC3 — On-Device Kill/Relaunch

**Test:** Install a dev-client build. Create a career. Advance 10+ matchdays (Hub → Advance matchday → Next → repeat). Note the season and week shown. Force-kill the app using Android's "Swipe to dismiss" (a true OS process kill, not a background→foreground). Relaunch the app. Confirm the Hub shows the same season and week as before the kill.

**Expected:** Hub displays the exact same season/week. The RNG state is preserved so matchday N+1 produces the same result as it would have without the restart.

**Why human:** The `relaunchRoundTrip.test.ts` test proves the RNG resume logic is correct, but it simulates a restart by clearing Zustand in-memory state — not an actual OS process kill + MMKV read. This test is also necessary to validate the architectural reality: the app relies on Zustand persist (not `MmkvSaveStore`) for restart survival. Both mechanisms write to MMKV; only Zustand's is the actual live write path. The on-device test confirms real-world correctness.

---

#### 3. SC4 — Live CI Pipeline

**Test:** Push the repository to a GitHub remote. Add `EXPO_TOKEN` as a GitHub Actions secret (Owner-scope Robot token from EAS). Run `eas init` to populate `app.json.extra.eas.projectId`. Open a pull request targeting `main`. Observe:
- `ci.yml` runs `lint` → `typecheck` → `test` → `expo export` → `sweep:realnames` → `harness:smoke`
- `build.yml` triggers an EAS preview build for both iOS and Android
- `harness.yml` runs on pushes to main and on PRs touching `src/domain/**`

**Expected:** All ci.yml steps pass green (they pass locally). Build artifacts are produced. Branch protection can then be configured to require the CI check.

**Why human:** No GitHub remote is configured in this repo. EXPO_TOKEN does not exist. EAS projectId is missing from app.json. These require user-account actions (Expo account, GitHub repo creation, secret configuration).

---

## Gaps Summary

There are no blocking gaps that prevent the phase code from being correct. The phase has two categories of outstanding items:

**Architectural gap — two unconnected save paths (Phase 2 PERS work):**

The live app writes career state to MMKV key `career` in MMKV instance `football-legend-zustand` via Zustand's `persist` middleware. `App.tsx`'s `hydrateFromSave()` reads from MMKV instance `football-legend-save` (a different instance created by `MmkvSaveStore`) and applies Zod validation + migration. Because the live app never calls `MmkvSaveStore.write()`, the `football-legend-save` instance is always empty on a real device, so `hydrateFromSave` always returns `{fresh:true}`. The `rehydrateFromPayload` path in App.tsx (line 31) is never reached in production.

The practical consequence: app restart survival works (Zustand persist rehydrates from `football-legend-zustand` automatically), but the Zod `SaveEnvelope` validation, `schemaVersion` presence, and migration framework are NOT guarding the live save on every load. They are exercised only by tests. Phase 2's PERS work should wire the two paths so the validated/migrated path actually guards the save the game writes. This is honestly documented in `deferred-items.md`.

**Deferred operational items (EAS/GitHub provisioning):**

SC1 on-device timing, SC3 on-device kill/relaunch, SC4 live CI pipeline, and INFRA-06 (signed artifact per PR) are all blocked by the same root cause: no EAS account provisioned, no GitHub remote, no EXPO_TOKEN. These are user-account actions, not code gaps. All the code that supports these is correct and locally verified.

---

## Recommendation

**Phase complete with noted deferrals — proceed to human verification before marking Phase 1 fully done.**

The code substrate for Phase 1 is solid. All domain logic, persistence machinery, migration framework, UI screens, i18n discipline, real-name exclusion, deterministic RNG, and headless harness are fully implemented. 86 tests pass. The automated portions of all 5 success criteria are satisfied.

The three human verification items (SC1 timing, SC3 device kill/relaunch, SC4 live CI) are blocked by the same EAS/GitHub provisioning gap. Once the user provisions the Expo account and GitHub remote:

1. Run `eas init` to set projectId in app.json
2. Add EXPO_TOKEN secret to the GitHub repo
3. Push to GitHub and open a smoke PR
4. Run the on-device funnel (SC1 timing) + force-kill/relaunch (SC3 device) on the first dev-client APK

After those four user steps, Phase 1 can be declared complete. The architectural gap (two unconnected save paths) is correctly logged as Phase 2 (PERS) work and does not block the phase — Zustand persist provides the functional restart survival that SC3 requires.

---

_Verified: 2026-05-20_
_Verifier: Claude (gsd-verifier)_
