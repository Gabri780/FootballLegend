---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 04
subsystem: ui
tags: [shell, bottom-tabs, navigation, persistent-header, reanimated, interrupt, back-handler, accessibility]

# Dependency graph
requires:
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-01)
    provides: "@react-navigation/bottom-tabs, react-native-reanimated, react-native-worklets, gesture-handler, flash-list, @expo/vector-icons installed + dev-client verified"
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-02)
    provides: "ThemeContext useTheme(), Glyph/GlyphDescriptor (@expo/vector-icons), a11y ESLint gate (CD-04)"
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-03)
    provides: "slotIndex, hydrateSlot(n), deleteCareer — slot picker (04-05) owns live wiring"
provides:
  - "5-tab BitLife shell (Carrera/Vida/Mundo/Historial/Ajustes) — 5 per-tab native stacks wrapped by createBottomTabNavigator with a custom AppTabBar (active=accent/inactive=textMuted, role=tab, i18n captions+a11y)"
  - "Funnel/shell split in App.tsx driven by player state; FunnelStack pre-shell, Shell post-commit"
  - "PersistentHeader (CD-05 four values) + D-07 €/reputation tick-up flash on the native driver, suppressed during funnel/interrupt"
  - "Global blocking InterruptLayer (D-08) over any tab; cannot be back-dismissed"
  - "BackHandler (CD-01) hardware-back rules incl. the load-bearing interrupt-consumes-back; handleBack pure decision fn for tests"
  - "interruptState selector (isInterruptActiveSnapshot + useInterruptActive) shared by header + back handler"
affects: [04-05, 04-06, 04-07, 04-08, slot-picker, carrera-feed, history-timeline, world-palmares]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Custom RN tabBar render via Glyph + Text primitives + useTheme() (never the default RN tab bar)"
    - "Shell composition: sibling PersistentHeader + TabShell + InterruptLayer under a BackHandlerProvider (no nav header — headerShown:false everywhere)"
    - "Reanimated D-07 one-shot flash: useSharedValue + withTiming + useAnimatedStyle, color/opacity only, per-instance prev-value refs so only the changed value animates"
    - "Store-driven blocking interrupt overlay reusing the existing decision screens as a thin host"
    - "Pure handleBack decision fn (testable without an Android device) + BackHandlerProvider wiring hardwareBackPress"

key-files:
  created:
    - src/ui/shell/AppTabBar.tsx
    - src/ui/shell/PersistentHeader.tsx
    - src/ui/shell/InterruptLayer.tsx
    - src/ui/shell/BackHandler.tsx
    - src/ui/shell/interruptState.ts
    - tests/ui/tabShell.test.tsx
    - tests/ui/persistentHeader.test.tsx
    - tests/ui/interruptBackButton.test.tsx
  modified:
    - src/ui/navigation.tsx
    - App.tsx
    - src/platform/navigationRef.ts
    - src/i18n/locales/en/ui.json
    - tests/setup.ts

key-decisions:
  - "Funnel/shell split lives in App.tsx via a player-state subscription (re-renders root from FunnelStack -> Shell on commit) rather than a single switching root navigator — minimal change, keeps the existing imperative navigateTo()/resetTo() commands working"
  - "resetTo('Hub') re-roots the Carrera tab's nested stack (Carrera -> Hub) since Hub is no longer a container-root route; every other resetTo name resets at root as before"
  - "InterruptLayer hosts the two store-driven mid-flow decisions (pendingCallup, pendingLifeEvent) as a full-screen overlay reusing CallUpScreen/LifeEventModal; contract-renewal/transfer-inbox/season-gala stay pushed on the Carrera stack by the command layer (they already self-route imperatively) — the load-bearing back-suppression covers ALL of them via interruptState"
  - "isInterruptActive = pendingCallup || pendingLifeEvent || uiStore.isContractModalOpen — a single shared selector consumed by both the header (suppress) and BackHandler (consume back)"
  - "Displayed header age = 17 + (currentDate.season - 1): PlayerV1.age is the fixed literal-17 starting age (D-04), so age advances with the season counter rather than a separate stored field"
  - "Reanimated mocked in tests/setup.ts as a synchronous passthrough (withTiming resolves to its target, shared values are plain holders, animated components render as their RN base) — the worklet/UI-thread runtime has no jest-expo binding; the flash timing is verified on-device, the final values stay assertable in jest"

patterns-established:
  - "Shell components live under src/ui/shell/*; compose ONLY existing primitives + theme + Glyph"
  - "Pure decision function + thin provider for hardware-event handlers (testable without native)"

requirements-completed: [UI-01]

# Metrics
duration: ~10min
completed: 2026-05-22
---

# Phase 4 Plan 04: BitLife UI Shell Summary

**The flat 23-route stack is restructured into the hybrid 5-tab BitLife shell — five per-tab native stacks under a custom `AppTabBar`, a `PersistentHeader` with the D-07 €/reputation tick-up flash on the native driver, and a global blocking `InterruptLayer` whose decisions the Android hardware back cannot dismiss (CD-01).**

## Performance

- **Duration:** ~10 min
- **Started / Completed:** 2026-05-22
- **Tasks:** 3
- **Files created/modified:** 13 (8 created, 5 modified)

## Accomplishments

- **Task 1 — Tab shell (D-01/D-02, UI-01):** `navigation.tsx` now wraps five per-tab `createNativeStackNavigator` instances (CarreraStack / VidaStack / MundoStack / HistorialStack / AjustesStack) in a `createBottomTabNavigator` with a custom `AppTabBar`. All 23 prior routes are re-homed (career loop + interrupt screens under Carrera; LifeTab + 4 system views under Vida; Settings + SaveUnreadable under Ajustes; the funnel is a separate pre-shell `FunnelStack`). `AppTabBar` renders 5 `flex:1` items via `Glyph` + `Text` + `useTheme()` (active=accent / inactive=textMuted — the one chrome use of accent), `accessibilityRole="tab"`, i18n captions + a11y labels, `maxFontSizeMultiplier={1.5}`. Mundo/Historial root on the hub as placeholders until 04-06/04-07 land their data views. `App.tsx` flips funnel -> shell on a `player`-state subscription.
- **Task 2 — PersistentHeader (CD-05) + D-07:** a 56px sibling header above the tabs showing exactly four values — club crest glyph + `displayName(clubId)` (never a raw id), age·season (tabular), net € abbreviated (destructive when negative — the at-risk rule), reputation 0-100 with a band-colored dot. One composite `accessibilityLabel` via `t()`; the whole row is a `Pressable` → PlayerCard. Suppressed during the funnel and whenever a blocking interrupt is active. **D-07:** net € and reputation each drive a one-shot Reanimated flash on change (`useSharedValue` + `withTiming` + `useAnimatedStyle`, color/opacity only, ~350ms ≤ the 400ms budget, native driver) with per-instance prev-value refs so only the value that actually changed animates.
- **Task 3 — InterruptLayer (D-08) + BackHandler (CD-01):** `InterruptLayer` mounts a full-screen opaque overlay over any tab when `pendingCallup`/`pendingLifeEvent` is set, hosting the existing decision screen and capturing all touches. `BackHandler` exposes a pure `handleBack` decision function (interrupt → `true` unconditionally; within-tab `goBack`; non-Carrera tab root → focus Carrera; Carrera root → confirm-exit modal) plus a `BackHandlerProvider` wiring `hardwareBackPress` and hosting the "Leave the game? Your career is saved." modal. The `Shell` layers `BackHandlerProvider > PersistentHeader + TabShell + InterruptLayer`.

## Task Commits

1. **Task 1: Bottom-tab shell + AppTabBar** — `4fce632` (feat)
2. **Task 2: PersistentHeader + D-07 tick-up** — `365bde2` (feat)
3. **Task 3: InterruptLayer + BackHandler** — `18e0ee3` (feat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Reanimated jest mock added to tests/setup.ts**
- **Found during:** Task 2 (the header uses `react-native-reanimated`).
- **Issue:** The Reanimated worklet/UI-thread runtime has no jest-expo native binding; importing it directly in a component test fails to load.
- **Fix:** Added a synchronous passthrough mock (`useSharedValue`/`withTiming`/`useAnimatedStyle`/`useDerivedValue`/`useAnimatedProps`/`createAnimatedComponent` + `Animated.View`/`Text`) so the header's final €/reputation values stay assertable while exercising the same hook API the device runs on the native driver.
- **Files modified:** `tests/setup.ts`
- **Committed in:** `365bde2`

**2. [Rule 3 - Blocking] resetTo('Hub') re-roots the Carrera tab; App.tsx funnel/shell split**
- **Found during:** Task 1 (the restructure moved Hub from a container-root route to a nested Carrera-stack screen).
- **Issue:** The command layer's `resetTo('Hub')` (createCareer/renewContract) resets at the container root, which no longer has a `Hub` route after the tab restructure.
- **Fix:** `navigationRef.resetTo('Hub')` now resets the root to `Carrera → Hub` (nested-state reset); all other names reset at root unchanged. `App.tsx` switched from a one-shot `initialRoute` to a `player`-state-subscribed conditional render (FunnelStack ↔ Shell) so commit flips the root tree without touching the imperative-nav commands.
- **Files modified:** `src/platform/navigationRef.ts`, `App.tsx`
- **Committed in:** `4fce632`

**Total deviations:** 2 auto-fixed (both Rule 3 — blocking). No scope creep; no architectural changes. The existing imperative `navigateTo(...)`/`resetTo(...)` command-layer calls are unchanged in their call sites.

## Known Stubs

- **Mundo / Historial tabs root on `HubScreen` as placeholders.** Intentional: 04-04 builds the shell *frame* only; the Equipo/Mundo data views (04-07) and the history timeline (04-06) hang off these stacks in their own plans. The plan scopes 04-04 to "the tab shell structure, header, interrupt layer, and back rules" — the data views are explicitly downstream. Documented so the verifier expects placeholder tab content here.
- **Slot-index live refresh is NOT wired here.** Per the 04 handoff, the slot picker (04-05) owns wiring `writeSlotIndex` from the live career; 04-04 only builds the shell.

## Threat Flags

None — no new security-relevant surface beyond the plan's `<threat_model>`. The header routes the club through `displayName()` (T-04-04-02 mitigated, no raw id), the back handler consumes back while an interrupt is active (T-04-04-01 mitigated, proven by `interruptBackButton.test.tsx`), and the D-07 flash is color/opacity-only on the native driver within budget (T-04-04-04 mitigated).

## Verification

- `tests/ui/tabShell.test.tsx` — 5 tabs render + role="tab" a11y labels + ≤3-tap reachability (3 tests, green).
- `tests/ui/persistentHeader.test.tsx` — 4 CD-05 values, composite a11y label, negative net €, interrupt suppression (4 tests, green).
- `tests/ui/interruptBackButton.test.tsx` — interrupt consumes back + stays mounted, contract-modal consumes back, non-Carrera tab root focuses Carrera, Carrera root confirms exit (4 tests, green).
- Full suite: **82 suites / 471 tests pass**. `npm run typecheck` exit 0. `npm run lint` exit 0 (a11y gate). `npm run sweep:realnames` green.

## Self-Check: PASSED

- Created files verified present: `src/ui/shell/{AppTabBar,PersistentHeader,InterruptLayer,BackHandler,interruptState}.tsx/.ts`, `tests/ui/{tabShell,persistentHeader,interruptBackButton}.test.tsx`.
- Commits verified in `git log`: `4fce632`, `365bde2`, `18e0ee3`.
- `npm run typecheck` 0; `npm run lint` 0; full `npm test` 471 passed; `sweep:realnames` green.

---
*Phase: 04-persistence-hardening-bitlife-ui-shell*
*Completed: 2026-05-22*
