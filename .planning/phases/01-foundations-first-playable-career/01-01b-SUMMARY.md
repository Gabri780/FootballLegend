---
phase: 01-foundations-first-playable-career
plan: 01b
subsystem: ui
tags: [expo, react-native, ui-primitives, navigation, boot-path, i18n-discipline, walking-skeleton, eas-deferred]

# Dependency graph
requires:
  - 01-01a
provides:
  - "Four UI primitives (Screen/Text/Button/IconButton) consuming UI-SPEC theme tokens with 44pt touch targets and tabular-nums option"
  - "Minimal native-stack navigation (Origin + SaveUnreadable + HubStub, headerShown:false) — routing decisions live in App.tsx"
  - "Origin character-creation funnel surface: country list via contentProvider, tap → setDraftCountry → debounced MMKV write, accent left-border selection"
  - "SaveUnreadable D-16 friendly load-failure screen (Try again w/ 3-retry cap + destructive-confirmed Start new career)"
  - "App.tsx three-state boot-hydration path (pending → ok Stack | failed SaveUnreadable) wrapped in I18nextProvider + NavigationContainer + AppState background flush"
affects: [01-03b, 01-04b, 01-02]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "UI primitives consume tokens.* only — never raw style literals; no-literal-string lint blocks raw JSX text"
    - "Routing decisions centralized in App.tsx (Origin when fresh, HubStub when player exists); navigation.tsx only registers screens"
    - "Boot hydration three-state enum (pending/ok/failed) with failed → SaveUnreadable, never hub-with-stale-data (T-01b-03)"

key-files:
  created:
    - src/ui/primitives/Screen.tsx
    - src/ui/primitives/Text.tsx
    - src/ui/primitives/Button.tsx
    - src/ui/primitives/IconButton.tsx
    - src/ui/navigation.tsx
    - src/ui/screens/character-creation/origin.tsx
    - src/ui/screens/system/save-unreadable.tsx
  modified:
    - App.tsx
    - src/i18n/locales/en/ui.json (added hub.stubBody key)
    - src/content/contentProvider.ts (added countryIds export)
    - src/persistence/hydrate.ts (boot-path consumption)

key-decisions:
  - "EAS provisioning (Tasks 2-4) DEFERRED at user request — needs the user's Expo account; code half of 01-01b is complete and verified"
  - "navigation.tsx trimmed to Origin + SaveUnreadable + HubStub for the skeleton (01-03b/01-04b extend) — deviation from PATTERNS.md full stack, as the plan instructed"

requirements-completed: [INFRA-03, INFRA-04]
requirements-partial: [INFRA-06]

# Metrics
duration: ~1 session (code scope)
completed: 2026-05-20
---

# Phase 1 Plan 01b: Walking Skeleton UI Summary

**The runnable end-to-end vertical slice on top of 01-01a's trunk — four UI primitives, a minimal navigation stack, the Origin funnel screen, the D-16 SaveUnreadable screen, and the App.tsx three-state boot-hydration path — all green under tsc, ESLint (no-raw-strings + boundaries), and the 19 trunk tests. EAS provisioning (dev-client profile + first build) is DEFERRED pending the user's Expo account.**

## Scope Status

| Half | Status |
|------|--------|
| **Code** (Task 1 — primitives, navigation, Origin, SaveUnreadable, App.tsx boot path) | ✅ COMPLETE & verified |
| **EAS provisioning** (Tasks 2–4 — `eas login`/`init`, `eas.json`, first dev-client build, on-device install) | ⏸️ DEFERRED — needs the user's Expo account |

## Accomplishments (Task 1 — code scope)

- **Four UI primitives** under `src/ui/primitives/`:
  - `Screen.tsx` — `SafeAreaView` with `tokens.colors.bgInk` background and token-driven padding.
  - `Text.tsx` — RN `Text` wrapper with `body`/`label`/`heading`/`display` variants (all driven by `tokens.typography`), `tabular` option (forces `fontVariant:['tabular-nums']`), `color` prop keyed to `tokens.colors`. Does NOT set `allowFontScaling={false}` (UI-SPEC L75).
  - `Button.tsx` — `Pressable` with `accent`/`outline`/`destructive-outline`/`neutral` variants, `minHeight: tokens.TOUCH_TARGET_MIN` (44pt), `hitSlop` 8, disabled 50% opacity. Label is a pre-resolved string (caller does `t()`).
  - `IconButton.tsx` — `lucide-react-native` wrapper, mandatory `accessibilityLabel`, sizes 20/24/32.
- **Navigation** (`src/ui/navigation.tsx`) — `createNativeStackNavigator` registering `Origin`, `SaveUnreadable`, `HubStub` with `headerShown:false`. HubStub renders `common:app.title` + a new `ui:hub.stubBody` key (01-04b replaces with the real Hub).
- **Origin screen** (`src/ui/screens/character-creation/origin.tsx`) — first funnel surface: heading + body via `t()`, country list from `contentProvider` (`countryIds` + `displayName(id)`), each row tappable → `useCareerStore.getState().setDraftCountry(id)`, 4px accent left border on selection. Continue button is a no-op in the skeleton (01-03b wires the push to Position). Zero raw JSX text.
- **SaveUnreadable screen** (`src/ui/screens/system/save-unreadable.tsx`) — D-16 friendly load-failure: `AlertTriangle` icon, localized heading/body, destructive-confirmed "Start new career" modal, "Try again" → re-hydrate disabled after 3 retries (UI-SPEC L235).
- **App.tsx boot path** — three-state `hydration` enum (`pending`/`ok`/`failed`), `hydrateFromSave()` in a `useEffect`, `AppState` background flush (D-13/D-14), `failed` routes to SaveUnreadable wrapped in `I18nextProvider`, `ok` renders `NavigationContainer` + Stack. Initial route Origin on fresh install, HubStub when a player exists.

## APIs / Wiring Established

```ts
// src/content/contentProvider.ts
export const countryIds: string[];          // added — drives Origin row list
export function displayName(id: string): string;  // real (dev) vs fictional (release)

// src/ui/screens/character-creation/origin.tsx
useCareerStore((s) => s.playerDraft.countryId)   // selection state
useCareerStore((s) => s.setDraftCountry)          // tap action → debounced MMKV write

// App.tsx
type Hydration = 'pending' | 'ok' | 'failed';
// failed → <SaveUnreadableScreen/>; ok → <NavigationContainer><Stack/></NavigationContainer>
```

## Task Commits (code scope)

1. **UI primitives (Layer A)** — `92c96cf` (feat) — Screen/Text/Button/IconButton.
2. **Boot path + navigation + Origin + SaveUnreadable** — `4b77558` (feat) — runnable slice; App.tsx + navigation.tsx + origin.tsx + save-unreadable.tsx + contentProvider `countryIds` + `ui.json` `hub.stubBody` + hydrate boot consumption.

## Verification Results (code scope)

| Gate | Result |
|------|--------|
| `npx tsc --noEmit` | exits 0 |
| `npx eslint src/ui App.tsx --max-warnings 0` | exits 0 (no-raw-strings + boundaries active; only the documented informational `boundaries/element-types` deprecation notice, same as 01-01a) |
| `npx jest --testPathPattern="tests/(domain\|persistence\|i18n)" --bail` | 19/19 pass — all 01-01a trunk tests still green after UI lands |
| Zero raw JSX text in `src/ui/` | enforced by `i18next/no-literal-string` (lint green) |

**Not run (deferred):** the dev-client APK build (Task 3) and the on-device Walking Skeleton manual flow (Task 4). The save round-trip (tap → kill → relaunch → pre-selected) is wired in code but has NOT been verified on a device/emulator because no dev-client build was produced.

## DEFERRED — EAS provisioning (Tasks 2-4)

**Status:** Deferred at the user's explicit request (not abandoned). The code half of 01-01b is done; this half needs the user's Expo account. `eas.json` was NOT written and no dev-client build was run. `package.json` EAS/dev scripts (Task 3) and `docs/dev-client-install.md` were NOT created.

A future session resumes here. **Exact resume steps (preserved verbatim from the plan's Tasks 2-4):**

### Task 2 — Provision EAS (the one part Claude cannot automate)

1. User opens a terminal at the project root.
2. `eas login` (or `npx eas-cli login`).
3. `npx eas-cli init` — creates the Expo project + writes `extra.eas.projectId` into `app.json`; confirm slug `footballlegend`.
4. Generate an `EXPO_TOKEN` **Robot user with Owner scope** at `https://expo.dev/accounts/[account]/settings/access-tokens`. **Save it safely — never shown again. Do NOT commit it.** Consumed as a GitHub Actions secret by `.github/workflows/build.yml` (Plan 02).
5. `npx eas-cli credentials --platform android` → generate a new **Android upload keystore** (EAS Cloud Builders cover signing — no local Mac required for iOS).
6. Confirm `app.json` `extra.eas.projectId` via `node -p "require('./app.json').expo.extra?.eas?.projectId"` — should be a UUID, not `undefined`. (Currently `NOT SET`.)
7. CRITICAL: do NOT commit the `EXPO_TOKEN`; confirm `.env*` files are gitignored (01-01a `.gitignore` covers this).
8. Resume signal: `eas-ready` + the `expo.extra.eas.projectId` UUID.

### Task 3 — Write `eas.json` triplet + first dev-client build (NOT done)

- Write `eas.json` with the **three-profile triplet** per PATTERNS.md L909-933:
  - `development`: `developmentClient: true`, `distribution: "internal"`, `env.EXPO_PUBLIC_USE_REAL_NAMES: "true"`.
  - `preview`: `distribution: "internal"`, `android.buildType: "apk"`, `ios.simulator: false`, `env.EXPO_PUBLIC_USE_REAL_NAMES: "false"`.
  - `production`: `android.buildType: "app-bundle"`, `ios: {}`, `env.EXPO_PUBLIC_USE_REAL_NAMES: "false"`.
  - `cli.version: ">=18.0.0"`, `cli.appVersionSource: "remote"`, empty `submit.production: {}`.
  - **Critical env discipline (RESEARCH.md L1425):** preview + production MUST set the string `"false"` (not boolean). Plan 02's real-name sweep verifies empirically against the built bundle (T-01b-01).
- Run `npx eas-cli build --profile development --platform android --non-interactive --no-wait`; report the build URL.
- Write `docs/dev-client-install.md` (≥10 lines): `adb install path/to/dev-client.apk` + `npx expo start --dev-client` + boot-to-Origin verification.
- Add `package.json` scripts: `start`, `build:android-dev`, `build:ios-dev`, `build:preview`, `prebuild`, `lint`, `typecheck`, `test`, `test:watch`. **Wave-coordination note:** Plan 02 also edits `package.json` (adds `lint:i18n`, `sweep:realnames`, `harness:smoke` stub, `ci`) — keep `scripts` alphabetized to minimize merge-conflict surface.

### Task 4 — Install dev-client + verify Walking Skeleton on device (NOT done)

- When Task 3's EAS build is `finished`, `adb install -r FootballLegend-dev-client.apk` (Galaxy A14 5G in USB-debug OR emulator fallback).
- `npm run start`, connect Metro, boot → Origin renders "Where are you from?" (real text, not raw keys).
- Tap a country → 4px accent left border; Continue does nothing (skeleton).
- **SC3 (load-bearing):** force-stop, wait >1s (debounce), relaunch → Origin pre-selects the same country. If it doesn't, the debounce + MMKV chain is broken.
- (Optional) SaveUnreadable test: temporarily make `hydrate` reject, rebuild, confirm the friendly screen renders; revert before merge.
- i18n/content check (dev profile): country labels show real names (e.g. "Brazil"), NOT fictional, NOT raw keys.
- Resume signals: `skeleton-verified` (A14 5G) / `skeleton-verified-emulator` (emulator) / `relaunch-failed` + symptom (if SC3 fails).

## INFRA-06 Status — PARTIALLY satisfied

INFRA-06 is **NOT complete**. What lands here vs. what remains:

- ❌ `development` EAS dev-client profile — NOT written (`eas.json` absent).
- ❌ First dev-client APK build — NOT run.
- ❌ On-device / emulator install + Walking Skeleton manual verification — NOT done.
- ➡️ CI workflows (`build.yml`, `ci.yml`, `harness.yml`) — out of scope for 01-01b regardless; they are **Plan 02's** job.

Phase verification must catch INFRA-06 as incomplete until a future session runs the deferred Tasks 2-4. The downstream code plans (Wave 3+: 01-02, 01-03a) depend only on 01-01b's **code** (primitives, navigation, Origin, contentProvider wiring), which is complete — so Wave 3 may proceed in parallel with the EAS deferral.

## Deviations from Plan

### Plan-instructed (not auto-fix)

**1. EAS provisioning deferred (Tasks 2-4)** — user chose to DEFER rather than abort. Code half complete; EAS half preserved above for a future session.

**2. navigation.tsx trimmed to Origin + SaveUnreadable + HubStub** — the plan explicitly instructed trimming PATTERNS.md's full stack to the skeleton three screens; 01-03b and 01-04b extend it.

No Rule 1–4 auto-fixes were required in the code scope — the 01-01a trunk APIs (`setDraftCountry`, `playerDraft.countryId`, `hydrateFromSave`, `flush`, tokens, locale keys) were all present and consumed as designed.

## Known Stubs

- `HubStub` (in `navigation.tsx`) renders `common:app.title` + `ui:hub.stubBody` ("Hub coming soon"). **Intentional** — the real Hub is 01-04b's job. Documented in the plan; not a goal-blocking stub for 01-01b.
- Origin's Continue button `onPress` is a no-op. **Intentional** — 01-03b wires the push to the Position screen.

## Files later plans will edit

- `src/ui/navigation.tsx` — 01-03b adds funnel screens; 01-04b replaces `HubStub` with the real Hub.
- `src/ui/screens/character-creation/origin.tsx` — 01-03b extends (Continue → Position).
- `App.tsx` — 01-03b routing.
- `package.json` — Plan 02 CI scripts (and the deferred Task 3 dev scripts) — keep `scripts` alphabetized.
- `eas.json` (does not yet exist) — created by the deferred Task 3.
- `app.json` — `extra.eas.projectId` populated by the deferred Task 2 `eas init`.

## Self-Check: PASSED (code scope) — EAS deferral noted as open item

All 7 created files exist on disk; both Task-1 commits (`92c96cf`, `4b77558`) are present in git history. Verification gate green for the code scope: `npx tsc --noEmit` exits 0, `npx eslint src/ui App.tsx --max-warnings 0` exits 0, 19/19 trunk tests pass, zero raw JSX strings in `src/ui/`.

**Open item (not a failure — a deliberate deferral):** EAS provisioning (Tasks 2-4) is NOT done — `eas.json` absent, `app.json.extra.eas.projectId` `NOT SET`, no dev-client build, no on-device Walking Skeleton verification. **INFRA-06 is PARTIAL.** Phase verification should flag INFRA-06 as incomplete until the deferred steps above are executed against the user's Expo account.

---
*Phase: 01-foundations-first-playable-career*
*Completed (code scope): 2026-05-20 — EAS provisioning deferred*
