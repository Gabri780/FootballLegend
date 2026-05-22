---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 01
subsystem: infra
tags: [expo, react-native, reanimated, worklets, flash-list, react-navigation, gesture-handler, expo-vector-icons, expo-font, babel, dev-client, native-modules]

# Dependency graph
requires:
  - phase: 03-four-life-systems
    provides: the running app (Hub + Life tab + season loop) that the new dev-client binary hosts and that Task 3 verified renders post-install
provides:
  - "Seven SDK-55-pinned UI dependencies in package.json (@react-navigation/bottom-tabs, @shopify/flash-list, react-native-reanimated, react-native-worklets, react-native-gesture-handler, @expo/vector-icons, expo-font)"
  - "Reanimated 4 worklets babel plugin (react-native-worklets/plugin) configured as the LAST plugin entry — worklets run on the UI thread"
  - "A fresh dev-client binary (com.footballlegend.app) that compiles and links the four new native modules (reanimated, worklets, gesture-handler, flash-list), verified booting on the low-end Android emulator profile (Pixel_4) on the New Architecture (Fabric)"
affects: [04-02-theme-icons, 04-04-bottom-tab-shell, 04-05-slot-feed, 04-06-history-timeline, 04-07-world-palmares, 04-08-a11y-perf]

# Tech tracking
tech-stack:
  added:
    - "@react-navigation/bottom-tabs ^7.16.1"
    - "@shopify/flash-list 2.0.2"
    - "react-native-reanimated 4.2.1"
    - "react-native-worklets 0.7.4"
    - "react-native-gesture-handler ~2.30.0"
    - "@expo/vector-icons ^15.0.2"
    - "expo-font ~55.0.8"
  patterns:
    - "Deferred-build pattern: native modules added to package.json require a fresh `expo prebuild` + dev-client build before any shell code can run (they cannot run in Expo Go)"
    - "expo install is the source of truth for SDK-55-compatible version pins; no hand-pinning"

key-files:
  created: []
  modified:
    - "package.json — seven new dependencies"
    - "package-lock.json — full dependency tree resolution"
    - "babel.config.js — react-native-worklets/plugin appended as last plugin"
    - "app.json — incidental expo install metadata touch"

key-decisions:
  - "expo install pinned react-native-worklets 0.7.4 + react-native-reanimated 4.2.1 (clean deduped peer resolution), NOT the 0.8.x line RESEARCH.md predicted as an upper bound — expo install is authoritative per plan assumption A2; this is the correct SDK-55 pin, not a defect"
  - "The Reanimated 4 worklets transform lives in its own package (react-native-worklets/plugin), not react-native-reanimated/plugin (v3 name) — RESEARCH A6 flagged the rename; verified the v4 name at install time"
  - "Declined to commit the incidental tsconfig.json#include auto-edit that `expo run:android` made (it dropped .expo/types/**/*.ts and expo-env.d.ts from include — a type-coverage regression); reverted to the plan-intended tsconfig"

patterns-established:
  - "Worklets babel plugin MUST be the last entry in babel.config.js plugins[] (Reanimated 4 requirement)"

requirements-completed: [UI-01]

# Metrics
duration: ~2 sessions (install + human-gated dev-client build/verify)
completed: 2026-05-22
---

# Phase 4 Plan 01: UI Dependency Foundation + Dev-Client Build Summary

**Installed the six locked-stack UI packages plus the expo-font peer at SDK-55-compatible pins, configured the Reanimated 4 worklets babel plugin, and proved a fresh dev-client binary compiles and links all four native modules by launching it clean on the low-end Android emulator (New Architecture / Fabric).**

## Performance

- **Duration:** ~2 sessions (Task 2 autonomous install + Task 1/3 human-gated checkpoints)
- **Started:** 2026-05-22T09:47Z (Task 2 commit)
- **Completed:** 2026-05-22
- **Tasks:** 3 (1 package-legitimacy gate, 1 auto install, 1 dev-client build gate)
- **Files modified:** 4 (package.json, package-lock.json, babel.config.js, app.json)

## Accomplishments

- All seven UI packages resolve in package.json at SDK-55-compatible versions (the entire Phase-4 shell, virtualized lists, and selective-motion slices were blocked on these).
- Reanimated 4 worklets babel plugin (`react-native-worklets/plugin`) configured as the last plugin entry so worklets run on the UI thread.
- A fresh dev-client build (`expo prebuild` + `expo run:android`) succeeded — Gradle `BUILD SUCCESSFUL in 4m 8s`, including `:app:buildCMakeDebug[x86_64]` and `:app:mergeDebugNativeLibs` (the four native modules compiled and linked into the binary).
- Verified on the low-end emulator (Pixel_4 profile): app boots, logcat shows `Running "main" with {"rootTag":1,"fabric":true}` (New Architecture), NO worklets error / NO requireNativeComponent / NO red-box / NO FATAL EXCEPTION. The existing Hub renders fully (player card, Life section, League table with fictional names, Advance-matchday footer).

## Task Commits

1. **Task 1: Package legitimacy verification (T-04-SC mitigation)** — `(gate)` blocking-human checkpoint. All seven package names confirmed against their first-party registry pages (React Navigation / Shopify / Software Mansion / Expo). None flagged for removal.
2. **Task 2: Install seven packages + configure worklets babel plugin** — `a0fcd22` (chore). typecheck exits 0; full suite 434/434 green.
3. **Task 3: Fresh dev-client build + emulator launch** — `(gate)` blocking-human checkpoint. Orchestrator ran the build and verified directly on the low-end Android emulator (evidence below).

**Plan metadata:** this commit (docs: complete plan — SUMMARY + STATE + ROADMAP).

## Files Created/Modified

- `package.json` — added the seven UI dependencies at expo-pinned versions.
- `package-lock.json` — full transitive dependency-tree resolution (reanimated 4.2.1 → worklets 0.7.4, deduped/clean).
- `babel.config.js` — appended `react-native-worklets/plugin` as the last `plugins[]` entry (with a comment noting the v3→v4 package rename); existing `babel-preset-expo` preset and `module-resolver` plugin unchanged.
- `app.json` — incidental metadata touch by `expo install`.

## Installed versions (verified)

| Package | Pinned version |
|---------|----------------|
| @react-navigation/bottom-tabs | ^7.16.1 |
| @shopify/flash-list | 2.0.2 |
| react-native-reanimated | 4.2.1 |
| react-native-worklets | 0.7.4 |
| react-native-gesture-handler | ~2.30.0 |
| @expo/vector-icons | ^15.0.2 |
| expo-font | ~55.0.8 |

## Task 3 Verification Evidence (dev-client build on low-end emulator)

- `npx expo prebuild --platform android` succeeded (regenerated `./android`, gitignored via the Expo CNG pattern).
- `npx expo run:android` → Gradle `BUILD SUCCESSFUL in 4m 8s`, including `:app:buildCMakeDebug[x86_64]` and `:app:mergeDebugNativeLibs` — the four native modules (reanimated, worklets, gesture-handler, flash-list) compiled and linked into the dev-client binary.
- APK installed: `com.footballlegend.app`; app process runs (PID confirmed).
- JS bundle loaded: logcat `ReactNativeJS: Running "main" with {"rootTag":1,"fabric":true}` — running on the New Architecture (Fabric).
- NO worklets error, NO `requireNativeComponent`, NO `FATAL EXCEPTION`, NO red-box, NO "Unable to load script". Only a benign `ReactNoCrashSoftException: onWindowFocusChange while context is not ready` (non-crashing startup focus soft-exception).
- Screenshot confirmed the existing Hub renders fully: player card (Diego Tester, Season 3, OVR 64, all six attribute bars), Life section, League table with fictional rename-layer names, "Advance matchday" footer.

**Conclusion:** All three Task-3 acceptance criteria met — a fresh dev-client builds and launches on the low-end emulator with no native-module errors; the existing app renders, confirming the four native modules are linked.

## Decisions Made

- **expo install is the version source of truth (plan A2).** It pinned `react-native-worklets@0.7.4` + `react-native-reanimated@4.2.1` with a clean deduped peer resolution. RESEARCH.md had predicted the worklets `0.8.x` line as an upper bound; the actual pin is lower and is the correct SDK-55-compatible resolution. No hand-pinning.
- **Worklets plugin name verified for v4.** The transform moved to its own package in Reanimated 4 (`react-native-worklets/plugin`); RESEARCH A6 flagged the v3→v4 rename. Confirmed the v4 name and placed it last in `plugins[]`.

## Deviations from Plan

### Handled deviations

**1. [Note — version pin] worklets pinned to 0.7.4, not the 0.8.x RESEARCH upper bound**
- **Found during:** Task 2 (expo install)
- **Issue:** Plan acceptance criterion text said "react-native-worklets resolves to a 0.8.x line"; `expo install` resolved 0.7.4 (paired with reanimated 4.2.1).
- **Resolution:** Per plan assumption A2, `expo install` is authoritative and the RESEARCH numbers were explicitly upper bounds. Peer resolution is clean/deduped (reanimated 4.2.1 → worklets 0.7.4). This is the correct SDK-55 pin, NOT a defect — no hand-pinning applied.
- **Files modified:** package.json, package-lock.json
- **Verification:** typecheck 0; 434/434 tests green; Task 3 dev-client build linked the worklets native module and booted with no worklets error.
- **Committed in:** a0fcd22 (Task 2 commit)

**2. [Rule 3 — Blocking auto-edit declined] tsconfig.json#include auto-edit reverted**
- **Found during:** Task 3 finalization
- **Issue:** `npx expo run:android` auto-edited `tsconfig.json` — it dropped `.expo/types/**/*.ts` and `expo-env.d.ts` from `include` (a type-coverage regression) and reformatted the file. This is incidental Expo-managed churn, not in the plan's `files_modified`.
- **Resolution:** Reverted `tsconfig.json` to the plan-intended state (`git checkout -- tsconfig.json`); declined to commit the auto-edit because it would lose Expo-generated type coverage. Not folded into plan tracking.
- **Files modified:** none (reverted)
- **Verification:** working tree clean of the tsconfig change.

---

**Total deviations:** 1 version-pin note + 1 declined auto-edit (reverted).
**Impact on plan:** None negative. The worklets pin is the correct SDK-55 resolution; the tsconfig revert preserves intended type coverage. No scope creep.

## Issues Encountered

None blocking. The benign `ReactNoCrashSoftException: onWindowFocusChange while context is not ready` appeared in logcat at startup — a non-crashing focus soft-exception, not a defect.

## Handoff / Notes for Downstream Plans

- **DOWNSTREAM — 04-02 (theme dark/light):** `expo prebuild` warned `userInterfaceStyle: Install expo-system-ui in your project to enable this feature.` The `userInterfaceStyle` setting in `app.json` will NOT take effect without `expo-system-ui`. 04-02's OS-follow light/dark theme work likely needs `npx expo install expo-system-ui` (and a re-prebuild) before the OS-follow behavior works on-device.
- **Native binary is built and current.** Subsequent Phase-4 plans that add only JS (no new native modules) can run on this existing dev-client without another prebuild. Any plan adding a new native module (e.g. expo-system-ui in 04-02) must re-run `expo prebuild` + rebuild the dev-client.

## User Setup Required

None — no external service configuration required. (The dev-client build/launch was a human-verify checkpoint, already completed by the orchestrator on the Pixel_4 emulator.)

## Next Phase Readiness

- Wave 1 of Phase 4 is unblocked: the four native modules are linked and proven on the low-end emulator, so the bottom-tab shell (04-04), FlashList feeds (04-05/06), and Reanimated micro-motion slices can proceed.
- 04-02 and 04-03 (also Wave 1, no native-module additions beyond possibly expo-system-ui) can build on this binary.
- Concern: 04-02 must address the `expo-system-ui` gap before OS-follow theme can work on-device.

## Self-Check: PASSED

- package.json contains all seven dependencies — FOUND
- babel.config.js contains `react-native-worklets/plugin` — FOUND
- Task 2 commit a0fcd22 — FOUND in git log
- tsconfig.json incidental auto-edit — reverted, working tree clean

---
*Phase: 04-persistence-hardening-bitlife-ui-shell*
*Completed: 2026-05-22*
