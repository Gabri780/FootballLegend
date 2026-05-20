---
phase: 01-foundations-first-playable-career
plan: GAP-ci-realnames-resolution
subsystem: infra
tags: [ci, infra-04, metro, jest, eslint, real-name-sweep, gitignore, dual-name]

# Dependency graph
requires:
  - phase: 01-foundations-first-playable-career
    provides: "INFRA-04 dual-name content scheme (contentProvider/leagueProvider), metro real-name redirect (fbb5850), real-name sweep tool"
provides:
  - "Tracked, real-name-free stubs at every imported src/content/internal/*.json path so a clean checkout (CI) resolves all static imports"
  - "Real-name data relocated to gitignored *.private.json sidecars (local-dev only); real names never enter git"
  - "Metro resolver + jest moduleNameMapper redirect internal/<x>.json -> internal/<x>.private.json only when EXPO_PUBLIC_USE_REAL_NAMES=true AND sidecar exists"
  - "Sweep tool reads sidecar when present (full teeth locally), empty {} stub on CI (correctly clean)"
  - "CI now green on a clean checkout: lint, tsc, jest, expo export, sweep, harness:smoke all pass with sidecars absent"
affects: [INFRA-06, SC4, phase-2-pers, future-leagues, future-real-name-packs]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Stubs + sidecars: tracked real-name-free stub at the imported path; real data in gitignored *.private.json sidecar; build-tool resolver redirects to sidecar only under a dev flag"

key-files:
  created:
    - src/content/internal/realNames.json (tracked {} stub)
    - src/content/internal/countries.json (tracked {} stub)
    - src/content/internal/leagues/eredivisie.real.json (tracked ID-only league stub)
    - src/content/internal/realNames.private.json (gitignored sidecar, real data)
    - src/content/internal/countries.private.json (gitignored sidecar, real data)
    - src/content/internal/leagues/eredivisie.real.private.json (gitignored sidecar, real data)
  modified:
    - .gitignore (ignore only **/*.private.json under internal/, not the whole tree)
    - metro.config.js (reworked resolver: redirect stub -> sidecar when flag on)
    - jest.config.js (moduleNameMapper mirrors the sidecar redirect, flag-gated)
    - eslint.config.js (removed now-unnecessary import/no-unresolved ignore)
    - tools/realname-sweep/sweep.ts (read sidecar first, empty hunt set exits 0)
    - src/content/contentProvider.ts (header comment -> stubs + sidecars scheme)
    - src/content/leagueProvider.ts (header comment -> stubs + sidecars scheme)
  removed:
    - src/content/emptyNames.js (obsolete; stubs now exist on disk for every checkout)

key-decisions:
  - "League stub `name` set to the ID `league.NL1` (not 'Eredivisie') so the committed stub carries zero potentially-trademarked league display name; real 'Eredivisie' stays in the sidecar. Zod only requires a string, and flag-off release builds use the public mirror anyway."
  - "Removed emptyNames.js: the new scheme always has a real file on disk at the imported path, so the build never needs an alias-to-empty fallback. Resolver only redirects (stub -> sidecar) when the flag is on."
  - "Sweep reads sidecar-first then stub; empty hunt set is treated as a deliberate clean exit (0) rather than a skip-warning, so CI semantics are explicit."

patterns-established:
  - "Stubs + sidecars: import resolves to a tracked, content-free stub by default; a build-tool resolver swaps in the gitignored sidecar only under an opt-in dev flag. Keeps secrets/legal-sensitive data out of git AND keeps every tool green on a clean checkout."

requirements-completed: []

# Metrics
duration: ~22min
completed: 2026-05-20
---

# Phase 01 Plan GAP-ci-realnames-resolution: CI Clean-Checkout Real-Name Resolution Summary

**Replaced the gitignored-internal-pack scheme with tracked real-name-free stubs + gitignored `*.private.json` sidecars, so a clean GitHub checkout resolves every `internal/*.json` import (tsc/lint/jest/export all green) while real names live only in local sidecars that Metro/jest redirect to under `EXPO_PUBLIC_USE_REAL_NAMES=true`.**

## Performance

- **Duration:** ~22 min
- **Completed:** 2026-05-20
- **Tasks:** 7 (stubs, sidecars, gitignore, metro, jest, eslint, sweep) + comment reconciliation
- **Files modified:** 7 modified, 6 created, 1 removed

## Accomplishments

- **Root cause fixed:** static imports of `./internal/realNames.json` and `./internal/leagues/eredivisie.real.json` no longer break on a clean checkout. They resolve to tracked, real-name-free stubs committed at those exact paths.
- **Real data preserved & relocated:** the user's real-name data (53 keys incl. Ajax/PSV/Feyenoord, 35 countries, 18-club Eredivisie) moved into gitignored `*.private.json` sidecars — none lost, none in git.
- **Dual-path redirect:** Metro resolver and jest `moduleNameMapper` both redirect `internal/<x>.json` -> `internal/<x>.private.json` only when the flag is on AND the sidecar exists; otherwise the committed stub is used.
- **Sweep keeps its teeth:** with the flag on (sidecar injected into the bundle) the sweep detects the leak (exit 1, real names in `.hbc`); on a clean checkout the `{}` stub yields an empty hunt set and the sweep exits 0 correctly.
- **CI unblocked:** all six CI steps proven green with sidecars absent (the clean-checkout / GitHub Actions condition). Removes the INFRA-04 blocker on INFRA-06 / SC4 going green.

## Task Commits

1. **Stubs + gitignore (and emptyNames.js removal)** - `1ea125e` (fix)
2. **Metro + jest redirect, eslint reconcile, sweep update, provider comments** - `dc76746` (fix)

## Files Created/Modified

- `src/content/internal/realNames.json` - tracked `{}` stub (was gitignored real dict)
- `src/content/internal/countries.json` - tracked `{}` stub
- `src/content/internal/leagues/eredivisie.real.json` - tracked ID-only league stub (`name` = `league.NL1`)
- `src/content/internal/*.private.json` (3 files) - gitignored sidecars holding the real data
- `.gitignore` - now ignores only `src/content/internal/**/*.private.json`
- `metro.config.js` - resolver redirects stub -> sidecar when `EXPO_PUBLIC_USE_REAL_NAMES=true` and sidecar exists
- `jest.config.js` - `moduleNameMapper` mirrors the redirect, flag- and existence-gated
- `eslint.config.js` - dropped the `import/no-unresolved` ignore (imports now resolve)
- `tools/realname-sweep/sweep.ts` - reads sidecar first then stub; empty hunt set exits 0
- `src/content/contentProvider.ts`, `src/content/leagueProvider.ts` - header comments updated to the new scheme
- `src/content/emptyNames.js` - removed (obsolete under the new scheme)

## Verification (clean-checkout = CI condition; sidecars moved out of tree)

**Baseline (before fix), sidecars/real files absent:**
- `npm run typecheck` -> **RED**: `TS2307 Cannot find module './internal/realNames.json'` and `'./internal/leagues/eredivisie.real.json'`.

**After fix, sidecars ABSENT (mirrors fresh GitHub clone — only tracked stubs on disk):**

| CI step | Before | After |
|---------|--------|-------|
| `npm run lint` | (masked by ignore) | **exit 0** (only pre-existing boundaries deprecation warnings on stderr) |
| `npm run typecheck` | **exit 2 (RED)** | **exit 0** |
| `npm test` | would fail to resolve | **exit 0** — 25 suites, **89/89 tests pass** |
| `npx expo export --platform all` | n/a | **exit 0** — iOS + Android `.hbc` bundled |
| `npm run sweep:realnames` | n/a | **exit 0**, leak=0 (empty hunt set from `{}` stub) |
| `npm run harness:smoke` | n/a | **exit 0** — "OK: 5 years, 5 rows written." |

**Dev-with-real-names (sidecars restored), teeth + safety both confirmed:**

| Condition | Sweep result |
|-----------|--------------|
| `EXPO_PUBLIC_USE_REAL_NAMES=true` export | **leak > 0 (exit 1)** — "Ajax", "Feyenoord", "FC Utrecht", etc. detected in `.hbc` (Metro redirected to sidecar; teeth confirmed) |
| flag OFF, **sidecars present on disk** | **leak = 0 (exit 0)** — "OK: no real names in release bundle." (the critical safety case: even a dev with real sidecars produces a clean release build) |

**Determinism / dual-name contract:** `career.golden.test.ts` passes byte-identical with the flag both **off** and **on** (snapshot is keyed on IDs, not display names), confirming canonical Player/content behavior is unchanged. Full suite stayed at 89 passing (was 89 prior). `npm run ci` (lint+typecheck+test+sweep) exits 0.

**Real data integrity:** sidecars verified intact after the move — `realNames.private.json` has 53 keys (`club.eredivisie.AJX = "Ajax"`), `countries.private.json` 35 keys, league sidecar `name = "Eredivisie"` with 18 clubs.

## Decisions Made

- League stub `name` is the ID `league.NL1` rather than the real `"Eredivisie"`, so the tracked stub carries zero trademarked league name. The real name lives only in the sidecar; release builds use the public mirror, so display behavior is unchanged.
- Removed `emptyNames.js`: under stubs + sidecars there is always a real file at the imported path, so no empty-alias fallback is needed; the resolver only ever swaps stub -> sidecar under the dev flag.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Removed obsolete `emptyNames.js` and updated dependent comments**
- **Found during:** Metro resolver rework
- **Issue:** The old resolver redirected internal imports to `emptyNames.js`. Under the new scheme every internal import resolves to a tracked stub on disk, so the empty-alias module is dead code; leaving it (and its referencing comments in contentProvider.ts) would be misleading.
- **Fix:** Deleted `src/content/emptyNames.js`; rewrote the header comments in `contentProvider.ts` and `leagueProvider.ts` to document the stubs + sidecars scheme.
- **Files modified:** src/content/emptyNames.js (removed), src/content/contentProvider.ts, src/content/leagueProvider.ts
- **Verification:** Grep confirmed no remaining code references; lint + typecheck + jest + export all green.
- **Committed in:** `1ea125e` (removal) and `dc76746` (comments)

---

**Total deviations:** 1 auto-fixed (1 blocking/cleanup). **Impact:** Necessary to avoid dead, contradictory code under the new scheme. No scope creep.

## Issues Encountered

- **Out-of-scope pre-existing change:** `tsconfig.json` showed uncommitted formatting + `include` edits (removal of `.expo/types`/`expo-env.d.ts`) unrelated to this gap. Left untouched and excluded from all commits per the scope boundary. The `.claude/` untracked directory was likewise not staged.
- LF->CRLF git warnings on Windows are cosmetic (autocrlf) and do not affect content.

## User Setup Required

None. The user's local real-name data is preserved in gitignored `src/content/internal/*.private.json` sidecars. To run dev with real names: set `EXPO_PUBLIC_USE_REAL_NAMES=true` (sidecars already on disk). No external service configuration required.

## Next Phase Readiness

- INFRA-04 clean-checkout gap is closed. Once the orchestrator pushes, GitHub Actions `ci.yml` should pass `lint -> typecheck -> test -> expo export -> sweep -> harness:smoke` on a fresh clone — unblocking INFRA-06 / SC4 from going green.
- Future real-name packs (full rosters, more leagues) follow the same pattern: commit a real-name-free stub at the imported path, add the real data as a `*.private.json` sidecar next to it.
- Do NOT push from here — the orchestrator owns the push and CI re-run.

## Self-Check: PASSED

- All 6 created files + 4 modified files present on disk.
- `src/content/emptyNames.js` confirmed removed.
- Commits `1ea125e` and `dc76746` exist in git history.

---
*Phase: 01-foundations-first-playable-career*
*Completed: 2026-05-20*
