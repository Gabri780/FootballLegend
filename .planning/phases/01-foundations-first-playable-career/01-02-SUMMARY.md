---
phase: 01-foundations-first-playable-career
plan: 02
subsystem: infra
tags: [ci, github-actions, eas, real-name-sweep, dependabot, tsx, hermes, infra-04, infra-06]

# Dependency graph
requires:
  - "01-01a: realNames.json content keys, package.json toolchain (jest 29 pin, babel-preset-expo), ESLint flat config (i18next no-literal-string + boundaries)"
  - "01-01b: code trunk (deferred EAS provisioning — eas.json was NOT written by 01-01b; created here)"
provides:
  - "tools/realname-sweep/sweep.ts — Node CLI exiting 1 on any real-name leak in build bundle (scans .js/.json/.map/.html/.txt/.hbc/.bundle incl. Hermes bytecode), 0 on clean / missing realNames.json"
  - "tools/realname-sweep/README.md — usage, exit codes, CI placement, scan policy"
  - ".github/workflows/ci.yml — per-PR + push-to-main pipeline: lint -> typecheck -> jest -> expo export -> sweep:realnames -> harness:smoke; node 24, npm cache, concurrency cancel-in-progress, 10min timeout"
  - ".github/workflows/build.yml — per-PR EAS Cloud Build (signed iOS .ipa + Android .apk) via expo/expo-github-action@v8 + secrets.EXPO_TOKEN; preview profile; --no-wait"
  - ".github/workflows/harness.yml — push-to-main + path-filtered PR harness; runs harness:smoke stub, uploads balance-sim-*.csv; Plan 05 swaps the script body (workflow unchanged)"
  - ".github/dependabot.yml — weekly npm (limit 5) + github-actions update PRs, deps: prefix"
  - "eas.json — development/preview/production profile triplet (deferred by 01-01b, created here); preview+production EXPO_PUBLIC_USE_REAL_NAMES=false"
  - "package.json scripts: ci, harness:smoke (stub), lint:i18n, sweep:realnames; tsx@^4 devDependency"
affects: [01-03b, 01-04a, 01-04b, 01-05]

# Tech tracking
tech-stack:
  added: [tsx@^4.22.3]
  patterns:
    - "Real-name sweep scans Hermes .hbc bytecode (Hermes does NOT obfuscate string literals — static-imported real names survive into the compiled bundle)"
    - "harness:smoke stub script name is the stable CI seam — Plan 05 replaces the body, ci.yml/harness.yml never change"
    - "expo export locally on the CI runner (not EAS artifact download) feeds the sweep — same runner, no network round-trip"

key-files:
  created:
    - tools/realname-sweep/sweep.ts
    - tools/realname-sweep/README.md
    - .github/workflows/ci.yml
    - .github/workflows/build.yml
    - .github/workflows/harness.yml
    - .github/dependabot.yml
    - eas.json
  modified:
    - package.json (4 scripts + tsx devDep; scripts re-alphabetized)
    - package-lock.json (tsx)

key-decisions:
  - "eas.json CREATED here (Rule 3): 01-01b deferred it, but build.yml's --profile preview invocation and the Task 3 acceptance criterion (preview.env.EXPO_PUBLIC_USE_REAL_NAMES === 'false') both require it. Wrote the canonical PATTERNS.md triplet verbatim."
  - "Sweep file regex extended to .hbc + .bundle (plan-instructed) — this is what empirically caught the leak below."
  - "harness:smoke is a stub (echo + exit 0); Plan 05 rewrites the body only."

requirements-completed: []
requirements-partial: [INFRA-03, INFRA-04, INFRA-06]

# Metrics
duration: ~30min
completed: 2026-05-20
---

# Phase 1 Plan 02: CI Pipeline + EAS Build + Real-Name Sweep Summary

**Three GitHub Actions workflows (ci.yml PR pipeline, build.yml EAS PR build, harness.yml Plan-05 stub), the real-name sweep CLI that empirically guards INFRA-04 against built Hermes bytecode, Dependabot config, the eas.json profile triplet (deferred by 01-01b, created here), and the ci/lint:i18n/sweep:realnames/harness:smoke package.json scripts — Tasks 1-3 complete and committed. Task 4 (push to GitHub, set EXPO_TOKEN, watch live workflows) is a blocking human-verify checkpoint that requires the user's GitHub remote + Expo provisioning, which remain deferred. CRITICAL FINDING: the sweep, run against a real `expo export`, detected real country names embedded in the Hermes `.hbc` bundle even with `EXPO_PUBLIC_USE_REAL_NAMES=false` — a genuine INFRA-04 defect in contentProvider.ts (a static import of realNames.json) that the sweep is built to catch. See "Critical Finding" below.**

## Performance
- **Duration:** ~30 min
- **Completed:** 2026-05-20
- **Tasks:** 3 of 4 executed (Task 4 is a blocking human-verify checkpoint — not executable in this environment)
- **Files:** 7 created, 2 modified

## Accomplishments
- **Task 1 — Real-name sweep CLI + scripts.** `tools/realname-sweep/sweep.ts` (copied near-verbatim from PATTERNS.md L811-846 with the 6 plan-instructed robustness adjustments: `.expo/web-build` scan dir; `.hbc`+`.bundle` file extensions; structured JSON to stderr + human summary to stdout; missing-realNames.json => exit 0 + warning; depth-8 recursion cap; node_modules skip). README (40 non-blank lines). package.json scripts `ci`, `harness:smoke` (stub), `lint:i18n`, `sweep:realnames` (alphabetized). `tsx@^4` devDep. **All 7 acceptance assertions pass** (clean exit 0, leak exit 1, missing-file exit 0, README >=15 lines, 4 scripts present, sweep:realnames exit 0, tsx in devDeps). Commit `03d38b6`.
- **Task 2 — ci.yml + harness.yml + dependabot.yml.** ci.yml: `on: pull_request + push[main]`, `contents:read + pull-requests:write`, `concurrency cancel-in-progress`, `timeout 10`, node `'24'` + npm cache, steps checkout -> setup-node -> npm ci -> lint -> typecheck -> `npm test -- --ci --coverage=false --maxWorkers=2` -> `npx expo export --platform all --output-dir dist` -> sweep:realnames -> harness:smoke. harness.yml: push-to-main + path-filtered PR (`src/domain/**`, `tools/balance-sim/**`), uploads `balance-sim-*.csv` (`if-no-files-found: ignore`). dependabot.yml: weekly npm (limit 5) + github-actions, `deps:` prefix. **All acceptance assertions pass** (3 files valid YAML, ci triggers, 4 CI steps, node 24, concurrency block, harness path filters, 2 ecosystems). Commit `adb1ac9`.
- **Task 3 — build.yml + eas.json.** build.yml: PR-only, `contents:read`, `timeout 30`, `expo/expo-github-action@v8` + `secrets.EXPO_TOKEN`, `eas build --profile preview --platform all --non-interactive --no-wait`, cost-trade-off comment header. eas.json: canonical development/preview/production triplet; preview+production `EXPO_PUBLIC_USE_REAL_NAMES: "false"`. **All acceptance assertions pass** (valid YAML, expo-github-action@v8 + secrets.EXPO_TOKEN, eas build invocation, PR-only [push count 0], eas.json preview env "false", cost comment). Commit `255d9fd`.

## Local CI-chain validation (the parts not needing GitHub/EAS)
Ran the `npm run ci` chain locally on this Windows runner:

| Step | Result |
|------|--------|
| `npm run lint` | exit 0 (only the documented informational `boundaries/element-types` v6 deprecation warning, same as 01-01a/01-03a) |
| `npm run typecheck` | exit 0 |
| `npm test` | 34/34 tests pass |
| `npm run sweep:realnames` (no bundle present) | exit 0 — "OK: no real names" |
| `npm run harness:smoke` | exit 0 (stub) |
| `npx expo export --platform android --output-dir dist` | exit 0 — produced a 5MB `index-*.hbc` |
| `npm run sweep:realnames` (against the real .hbc) | **exit 1 — REAL NAME LEAK DETECTED** (see below) |

The sweep's leak/clean/missing-file behavior was also unit-smoke-tested (inject `dist/test-leak.js` "hello Ajax" -> exit 1; remove realNames.json -> exit 0 + warning).

## CRITICAL FINDING — INFRA-04 real-name leak in the built bundle (sweep working as designed) — HIGH-PRIORITY OPEN REPAIR

**INFRA-04 is NOT actually satisfied yet.** The sweep CLI (the tooling that *guards* INFRA-04) is built and working, but it caught a genuine real-name leak in the release bundle — which means the requirement it protects is not met until the leak is fixed. INFRA-04 is therefore marked PARTIAL (see frontmatter `requirements-partial`), and this leak is a HIGH-priority open repair tracked in STATE.md. **A dedicated repair is being dispatched separately by the orchestrator — Plan 02 does NOT fix it (Rule 4: another plan's owned src/ file).**

Running the sweep against an actual `npx expo export --platform android` bundle detected real country names (`Japan`, `South Korea`, `Australia`, `Saudi Arabia`, `Iran`, `Ghana`, ...) embedded in the Hermes `.hbc` bytecode. **This reproduces with `EXPO_PUBLIC_USE_REAL_NAMES=false` set** — the runtime flag does NOT remove the names from the bundle.

- **Root cause:** `src/content/contentProvider.ts` L5 does `import realNames from './internal/realNames.json'` — a static, unconditional import. The bundler includes the entire realNames.json in the Hermes bytecode regardless of the runtime `USE_REAL` flag (which only selects which dict is *read*, not which is *bundled*). Hermes does not obfuscate string literals, so the real names appear verbatim in the `.hbc`. The `.hbc` scan (a plan-instructed sweep adjustment) is exactly what caught this.
- **Why this is NOT a Plan 02 fix:** Plan 02 is a pure tooling/CI plan and explicitly "does NOT touch any src/ code." `contentProvider.ts` is owned by 01-01a (created) / 01-03a (extended the dictionaries). Making the real-names import conditional is an **architectural change to the dual-name routing mechanism** (lazy `require` gated on the flag, OR a Metro/Babel transform that strips `src/content/internal/**` from release builds, OR splitting the import behind the build flag) — that is Rule 4 territory and another plan's file. Plan 02 correctly surfaces it rather than silently editing src/.
- **Impact on CI:** As written, ci.yml's `expo export` + `sweep:realnames` steps will **fail (red) on the first real run** until the contentProvider static-import defect is fixed. This is the intended INFRA-04 safety behavior (PITFALLS #1 / threat T-01b-01 / T-02-02) — CI is now empirically catching a real leak that would otherwise have shipped. **A repair/follow-up plan must fix contentProvider.ts's static import before ci.yml can pass green.**
- **Recommended fix (for the owning plan):** gate the `internal/realNames.json` import behind `EXPO_PUBLIC_USE_REAL_NAMES` so release bundles never statically include it — e.g. a conditional dynamic `require` in dev only, or a Babel/Metro transform that resolves `./internal/realNames.json` to an empty object when the flag is not `'true'`. Then re-run `expo export` + sweep to confirm exit 0.

## Task 4 — DEFERRED (gate="blocking" human-verify checkpoint)

**Status: DEFERRED — same root cause as the 01-01b EAS deferral.** Task 4 cannot run because no GitHub remote is configured and no `EXPO_TOKEN` exists yet (the token depends on the deferred EAS provisioning). The tooling/workflow deliverable (Tasks 1-3) is built and locally validated — that is the code-scope completion. Task 4 is the human/live-verification half and is deferred pending the user's GitHub remote + Expo account.

**Needs (to un-defer Task 4):** GitHub remote + `EXPO_TOKEN` repo secret + smoke-PR validation.

**Exact resume steps (preserved verbatim from the PLAN's Task 4 checkpoint):**
1. Push the project to a GitHub remote (no remote configured; cannot push from this environment): `git remote add origin git@github.com:<user>/FootballLegend.git` then push the current branch.
2. Set `EXPO_TOKEN` as a repo secret (GitHub repo > Settings > Secrets and variables > Actions > New repository secret. Name: `EXPO_TOKEN`. Value: the Owner-scope Robot token from 01-01b Task 2 — not yet generated; EAS provisioning deferred).
3. Open a smoke PR and watch ci.yml / build.yml / harness.yml run live: `git checkout -b ci-smoke-test && echo "" >> README.md && git add README.md && git commit -m "ci: smoke test workflows" && git push -u origin ci-smoke-test`, then `gh pr create --fill --draft`.
4. Confirm the three workflows: `PR CI` (ci.yml) passes all steps; `PR Build` (build.yml) queues `eas build --profile preview --platform all` (visible at https://expo.dev/accounts/[account]/projects/footballlegend/builds); `Harness` (harness.yml) is SKIPPED (README-only change does not match the `src/domain/**` / `tools/balance-sim/**` path filter).
5. Confirm `app.json.extra.eas.projectId` is populated (still `NOT SET` — EAS deferred; `eas init` provides it).
6. If all green: close the PR without merging, delete the branch.
7. Resume signal: type "ci-green" if all workflows pass; "ci-failed-<workflow>-<step>" + the error lines if any fail.

**IMPORTANT — known blocker for the live run:** until the `contentProvider.ts` real-name leak (below) is repaired, ci.yml's `expo export` + `sweep:realnames` steps will be RED on the first live run. The leak repair must land before Task 4 can go green.

Per the checkpoint protocol (`gate="blocking"`), the workflows + sweep + eas.json are all statically validated and locally exercised; the live-PR confirmation is the user's step and is DEFERRED.

## Status of plan outputs (from `<output>`)
- **CI smoke-PR URL + status checks:** NOT AVAILABLE — no PR opened (Task 4 deferred).
- **First EAS preview build URL:** NOT AVAILABLE — EAS not provisioned (no projectId, no EXPO_TOKEN).
- **User approaching EAS free-tier limits?** UNKNOWN — no builds run yet. build.yml ships the `--platform all` default; narrow to `--platform android` per the in-file cost comment if limits are hit.
- **harness:smoke remains a stub returning exit 0:** CONFIRMED. Plan 05 overwrites the script body only.
- **Deviations from PATTERNS verbatim:** the `.hbc` scan addition (plan-instructed) revealed the contentProvider leak — documented above.
- **Files Plan 05 will edit:** `package.json` (rewire `harness:smoke` to `node tools/balance-sim/run.ts ...`); new `tools/balance-sim/*` files (run.ts + sim harness). ci.yml/harness.yml unchanged.
- **Branch protection on main:** NOT ENABLED — user's responsibility (GitHub Settings > Branches; require the `PR CI` check). Reported here per `<output>`.

## Wave file-conflict coordination
- `package.json`: Plan 02 added `ci`, `harness:smoke`, `lint:i18n`, `sweep:realnames` (alphabetized). 01-01b's deferred Task 3 will add `build:*`, `prebuild`, `test:watch` etc. — keep scripts alphabetized to minimize merge surface.
- `eas.json`: Plan 02 created the full triplet. If 01-01b's deferred Task 3 runs later, it should NOT re-create eas.json — it already exists and matches the canonical shape; only `app.json.extra.eas.projectId` (via `eas init`) remains.

## Deviations from Plan

### Auto-fixed / scope-adjusted

**1. [Rule 3 - Blocking] eas.json did not exist (01-01b deferred it)**
- **Found during:** Task 3.
- **Issue:** Task 3's acceptance criterion asserts `eas.json.build.preview.env.EXPO_PUBLIC_USE_REAL_NAMES === "false"` and build.yml invokes `--profile preview`, but 01-01b deferred writing eas.json. The plan's interface note assumed Plan 01 already created it.
- **Fix:** Created `eas.json` from the canonical PATTERNS.md L911-933 triplet verbatim (development real=true, preview/production real=false, cli >=18 remote, submit.production {}).
- **Verification:** YAML/JSON valid; preview+production env = "false".
- **Committed in:** `255d9fd`

### Surfaced (NOT fixed — Rule 4, another plan's owned src/ file)

**2. [Rule 4 - Architectural] INFRA-04 real-name leak via static import in contentProvider.ts**
- **Found during:** Task 3 local validation (sweep against real `expo export`).
- **Issue:** Static `import realNames from './internal/realNames.json'` bundles all real names into the Hermes `.hbc` regardless of the runtime flag — confirmed leaking with the flag set to false.
- **Why surfaced not fixed:** Plan 02 is pure CI/tooling and does not touch src/; the fix is an architectural change to the dual-name routing in 01-01a/01-03a's owned file. Documented above for a repair plan.
- **Impact:** ci.yml will be red until fixed — this is the sweep doing its job.

## Known Stubs
- `harness:smoke` (package.json) is `echo ...; exit 0`. **Intentional** — Plan 05 implements the real headless harness (`tools/balance-sim/run.ts`). Stable script name keeps ci.yml/harness.yml unchanged across the swap.

## Threat Flags
| Flag | File | Description |
|------|------|-------------|
| threat_flag: info-disclosure (realized) | src/content/contentProvider.ts | Static import of realNames.json leaks real names into the release Hermes bundle (T-02-02 / T-01b-01). Sweep catches it; fix is in the owning plan. |

## Self-Check: PASSED
- Created files verified present: `tools/realname-sweep/sweep.ts`, `tools/realname-sweep/README.md`, `.github/workflows/{ci,build,harness}.yml`, `.github/dependabot.yml`, `eas.json`.
- Commits present in git history: `03d38b6` (Task 1 feat), `adb1ac9` (Task 2 ci), `255d9fd` (Task 3 ci).
- Verification gates: sweep clean=0 / leak=1 / missing=0; 3 workflow YAMLs + dependabot.yml parse valid; eas.json preview+production env "false"; lint 0, typecheck 0, jest 34/34, harness:smoke 0 locally.

---
*Phase: 01-foundations-first-playable-career*
*Completed (Tasks 1-3): 2026-05-20 — Task 4 blocked on user GitHub push + EAS provisioning; INFRA-04 leak surfaced for repair*
