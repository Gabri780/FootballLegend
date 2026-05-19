---
phase: 01
slug: foundations-first-playable-career
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-05-19
updated: 2026-05-20
---

# Phase 01 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Authoritative source: `01-RESEARCH.md` §"Validation Architecture" (every Phase-1 requirement mapped to file + command, full Wave 0 gap list).

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Jest 30 + jest-expo + @testing-library/react-native (per STACK.md / 01-01a Task 1) |
| **Config file** | `jest.config.js` (Wave 1 / 01-01a Task 1 creates — greenfield) |
| **Quick run command** | `npx jest --bail` |
| **Full suite command** | `npx jest` |
| **Estimated runtime** | ~30s for the Phase 1 unit + golden + harness slice |

---

## Sampling Rate

- **After every task commit:** Run `npx jest --bail`
- **After every plan wave:** Run `npx jest`
- **Before `/gsd:verify-work`:** Full suite must be green, real-name CI sweep must be green, headless harness scaffold must boot N years without crashing
- **Max feedback latency:** ~30s (if Jest startup balloons past 60s, fix with `--maxWorkers=50%`)

---

## Per-Task Verification Map

> One row per auto/tdd task across all (split) plans. Each row references the task's `<verify><automated>` block. Checkpoint tasks (human-verify) are excluded — they appear under "Manual-Only Verifications" / per-plan checkpoint signals. Status `⬜ pending` until the executor runs the task; `❌ W0` marks files that do not exist yet (greenfield — every test file is a Wave 0 gap created by the task itself).

| Task ID | Plan | Wave | Requirement IDs | Threat Ref | Test Type | Automated Command | File Path | File Exists | Status |
|---------|------|------|-----------------|------------|-----------|-------------------|-----------|-------------|--------|
| 01-01a-T1 | 01-01a | 1 | INFRA-03 | T-01a-SC | config/lint | `npm install --no-audit --no-fund && npx tsc --noEmit && npx eslint --print-config App.tsx \| grep -q "no-literal-string" && npx eslint --print-config src/domain/rng/index.ts \| grep -q "boundaries"` | package.json, .eslintrc.js, app.json, tsconfig.json, jest.config.js, tests/setup.ts | ❌ W0 | ⬜ pending |
| 01-01a-T3 | 01-01a | 1 | INFRA-01 | T-01a-01 | unit/integration | `npx tsc --noEmit && npx eslint src/persistence src/stores --max-warnings 0 && npx jest tests/persistence --bail --silent` | tests/persistence/migration.test.ts, saveStore.test.ts, loadFailure.test.ts; tests/fixtures/golden-career-v1.json | ❌ W0 | ⬜ pending |
| 01-01a-T4 | 01-01a | 1 | INFRA-02, INFRA-03, INFRA-04 | T-01a-04 | unit/golden | `npx tsc --noEmit && npx jest tests/domain/rng.test.ts tests/i18n/missingKeys.test.ts --bail --silent && npx eslint src/domain src/i18n src/content src/ui/theme --max-warnings 0` | tests/domain/rng.test.ts (incl snapshot/fromSnapshot resume round-trip), tests/i18n/missingKeys.test.ts | ❌ W0 | ⬜ pending |
| 01-01b-T1 | 01-01b | 2 | INFRA-03, INFRA-04 | T-01b-03 | unit/lint | `npx tsc --noEmit && npx eslint src/ui App.tsx --max-warnings 0 && npx jest --testPathPattern="tests/(domain\|persistence\|i18n)" --bail --silent` | App.tsx, src/ui/primitives/*, src/ui/screens/character-creation/origin.tsx, src/ui/screens/system/save-unreadable.tsx, src/ui/navigation.tsx | ❌ W0 | ⬜ pending |
| 01-01b-T3 | 01-01b | 2 | INFRA-06 | T-01b-01 | config | `node -p ".../eas.json...preview/production EXPO_PUBLIC_USE_REAL_NAMES === 'false' && development.developmentClient === true" && npx tsc --noEmit` | eas.json, package.json, docs/dev-client-install.md | ❌ W0 | ⬜ pending |
| 01-02-T1 | 01-02 | 3 | INFRA-04 | T-02-02 | CI/cli | `npm install --save-dev tsx --no-audit --no-fund && node --import tsx tools/realname-sweep/sweep.ts && node -p "require('./package.json').scripts['sweep:realnames']" \| grep -q "sweep.ts"` | tools/realname-sweep/sweep.ts, README.md; package.json | ❌ W0 | ⬜ pending |
| 01-02-T2 | 01-02 | 3 | INFRA-03, INFRA-04 | T-02-05 | CI/yaml | `node -e "yaml.load(ci.yml); yaml.load(harness.yml); yaml.load(dependabot.yml); 'OK'" && grep -c "sweep:realnames" .github/workflows/ci.yml` | .github/workflows/ci.yml, harness.yml; .github/dependabot.yml | ❌ W0 | ⬜ pending |
| 01-02-T3 | 01-02 | 3 | INFRA-06 | T-02-01, T-02-04 | CI/yaml | `node -e "yaml.load(build.yml); 'OK'" && grep -c "EXPO_TOKEN\|eas build\|expo-github-action" .github/workflows/build.yml` | .github/workflows/build.yml | ❌ W0 | ⬜ pending |
| 01-03a-T1 | 01-03a | 3 | CAR-01 | T-03a-03 | unit (tdd) | `npx jest tests/domain --bail --silent && npx tsc --noEmit && npx eslint src/domain src/persistence --max-warnings 0` | tests/domain/attributes.test.ts, creation.test.ts | ❌ W0 | ⬜ pending |
| 01-03a-T2 | 01-03a | 3 | INFRA-04, WORLD-02 | T-03a-01 | unit/content | `node -e "...realNames/fictionalNames key parity + 18 clubs + >=30 countries + unique fictional names..." && npx tsc --noEmit && npx jest tests/i18n/missingKeys --bail --silent` | src/content/* (leagues, countries), src/content/leagueProvider.ts | ❌ W0 | ⬜ pending |
| 01-03b-T1 | 01-03b | 4 | CAR-01, INFRA-04 | T-03b-01 | unit (component) | `npx tsc --noEmit && npx eslint src/ui src/stores --max-warnings 0 && npx jest tests/ui/screens/character-creation --bail --silent` | tests/ui/screens/character-creation/{origin,position,attributes,starting-club,confirm}.test.tsx | ❌ W0 | ⬜ pending |
| 01-04a-T1 | 01-04a | 4 | WORLD-02, INFRA-02 | T-04a-02, T-04a-03 | unit/golden (tdd) | `npx tsc --noEmit && npx eslint src/domain src/persistence --max-warnings 0 && npx jest tests/domain tests/persistence/worldSchemaCompat --bail --silent` | tests/domain/{calendar,seasonBoundary,match,match.golden,endOfSeasonDelta,npcs}.test.ts; tests/persistence/worldSchemaCompat.test.ts | ❌ W0 | ⬜ pending |
| 01-04b-T1 | 01-04b | 5 | CAR-02, WORLD-02 | T-04b-04 | integration | `npx tsc --noEmit && npx eslint src/ui src/stores --max-warnings 0 && npx jest tests/integration tests/domain --bail --silent && npx jest tests/ui --bail --silent` | tests/integration/fullSeason.test.ts, relaunchRoundTrip.test.ts | ❌ W0 | ⬜ pending |
| 01-05-T1 | 01-05 | 6 | INFRA-06 | T-05-02, T-05-04 | CLI/harness (tdd) | `npm run harness:smoke 2>&1 \| grep -E "OK: 5 years" && ls balance-sim-phase1-smoke-5y.csv && head -1 ...csv \| grep "year,top_scorer_goals"` | tools/balance-sim/run.ts, invariants.ts, README.md; package.json | ❌ W0 | ⬜ pending |
| 01-05-T2 | 01-05 | 6 | INFRA-02 | T-05-01, T-04b-04 | golden/integration (tdd) | `npm run test:golden 2>&1 \| grep -E "Tests:.*3 passed"; npx jest tests/integration/saveRoundTripDeterminism --bail` | tests/domain/career.golden.test.ts; tests/fixtures/career-golden-snapshot.json; tests/integration/saveRoundTripDeterminism.test.ts | ❌ W0 | ⬜ pending |

---

## Wave 0 Requirements

Greenfield phase: every test file is a Wave 0 gap created by the owning task (the `<automated>` command in each task's `<verify>` block is the gate). See `01-RESEARCH.md` §"Validation Architecture" for the exhaustive list. Summary:

- [x] `jest.config.js` — jest-expo preset, RN testing-library setup (01-01a Task 1)
- [x] `package.json` — `test`, `lint`, `typecheck`, `sweep:realnames`, `lint:i18n`, `harness:smoke`, `test:golden` scripts (01-01b Task 3 + 01-02 Task 1 + 01-05)
- [x] `eas.json` — EAS Build profiles (development/preview/production) with Cloud Builder for iOS (01-01b Task 3)
- [x] `.github/workflows/ci.yml` — PR pipeline: install → lint → lint:i18n → test → real-name sweep → harness smoke (01-02 Task 2)
- [x] `.github/workflows/build.yml` — EAS build (Android + iOS via Cloud Builder) on PR (01-02 Task 3)
- [x] `.github/workflows/harness.yml` — headless harness on push to main + path-filtered PRs (01-02 Task 2; real CLI in 01-05)
- [x] `tests/persistence/{migration,saveStore,loadFailure}.test.ts` — Zod envelope round-trip + migration registry + D-16 load-failure (01-01a Task 3)
- [x] `tests/domain/rng.test.ts` — same-seed determinism + named-stream independence + snapshot/fromSnapshot resume round-trip (01-01a Task 4)
- [x] `tests/i18n/missingKeys.test.ts` — every `t()` key resolves; ESLint catches inline JSX strings (01-01a Task 4)
- [x] `tests/domain/{attributes,creation}.test.ts` — CAR-01 attribute math + generator OVR in [60,75] (01-03a Task 1)
- [x] `tests/persistence/worldSchemaCompat.test.ts` — 01-01a golden fixture validates against the expanded WorldStateV1 (01-04a Task 1)
- [x] `tests/domain/{calendar,seasonBoundary,match,match.golden,endOfSeasonDelta,npcs}.test.ts` — match engine + SC5 per-match golden (01-04a Task 1)
- [x] `tests/ui/screens/character-creation/*.test.tsx` — funnel render + interaction (01-03b Task 1)
- [x] `tests/integration/{fullSeason,relaunchRoundTrip}.test.ts` — CAR-02 + SC3 (01-04b Task 1)
- [x] `tests/domain/career.golden.test.ts` + `tests/fixtures/career-golden-snapshot.json` — SC5 full-career golden (01-05 Task 2)
- [x] `tests/integration/saveRoundTripDeterminism.test.ts` — RNG resume across MMKV save round-trip (01-05 Task 2)
- [x] `tools/balance-sim/{run,invariants}.ts` — headless harness + 3 smoke invariants CD-05 (01-05 Task 1)
- [x] `tests/fixtures/golden-career-v1.json` — frozen save fixture for migration regression (01-01a Task 3)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Sub-2-minute character creation flow (SC1) | CAR-01 | Time-to-first-decision is a UX claim; automation proves screens render + choices recorded, but cannot prove "the player feels it's fast enough." | Cold launch → reach Start career with stopwatch on a Galaxy A14 5G (CD-06). Target ≤ 120s including reading time. (01-03b Task 2 checkpoint.) |
| Walking Skeleton boot → tap → relaunch persistence (SC3, skeleton) | INFRA-01 | On-device MMKV round-trip after force-kill must be observed visually. | 01-01b Task 4 checkpoint: tap a country, kill, relaunch, confirm pre-selection. |
| Full season loop + EOS + contract renewal + resume at exact week (SC3, full loop) | CAR-02 | On-device season run + force-kill at matchday 17 must be observed. | 01-04b Task 2 checkpoint. (Automated coverage: fullSeason + relaunchRoundTrip + saveRoundTripDeterminism.) |

All other Phase 1 success criteria (SC2, SC4, SC5) have automated coverage above.

---

## Validation Sign-Off

- [x] All auto/tdd tasks have `<automated>` verify referenced in the per-task table (Wave 0 dependencies noted as `❌ W0`)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify (every auto/tdd task has one)
- [x] Wave 0 covers all MISSING references (greenfield — every row above is created by its owning task)
- [x] No watch-mode flags in any gate command
- [x] Feedback latency < 30s (quick run is `npx jest --bail`)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** ready (per-task table populated; `wave_0_complete` flips to true once the first wave's test scaffolds exist on disk).
