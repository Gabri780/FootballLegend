---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 02
subsystem: ui
tags: [theme, dark-mode, light-mode, expo-vector-icons, accessibility, eslint, react-native, mmkv, primitives]

# Dependency graph
requires:
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-01)
    provides: "@expo/vector-icons + expo-font installed; dev-client build verified on emulator"
  - phase: 01 (foundation)
    provides: "8 UI primitives, tokens.ts colors, eslint flat config (i18next + boundaries), MMKV save instance, i18n t() discipline"
provides:
  - "Dual-theme token set (dark + light) with identical role keys + getTheme(scheme)"
  - "ThemeContext: ThemeProvider/useTheme/useThemeOverride — OS-following with a manual override persisted device-global to MMKV"
  - "All 8 primitives read useTheme() (no public-prop change) so a theme switch re-colors the whole UI"
  - "Glyph primitive + GlyphDescriptor — single @expo/vector-icons icon library (D-09); lucide-react-native removed"
  - "react-native-a11y/has-valid-accessibility-descriptors ESLint gate (CD-04) failing on unlabeled interactive controls, with teeth proven by a test"
affects: [04-04, 04-05, 04-06, 04-07, 04-08, shell-composition, AppTabBar, PersistentHeader, SlotCard, settings-theme-row]

# Tech tracking
tech-stack:
  added: [eslint-plugin-react-native-a11y@^3.5.1]
  patterns:
    - "Theme via React context + useTheme() hook; primitives read colors at render, never module-level StyleSheet"
    - "GlyphDescriptor { family, name } value passed to icon props; family→component map confined to Glyph.tsx"
    - "ESLint a11y gate scoped to src/ at error level under --max-warnings 0; teeth proven by a programmatic ESLint test"

key-files:
  created:
    - src/ui/theme/ThemeContext.tsx
    - src/ui/primitives/Glyph.tsx
    - tests/ui/themeContext.test.tsx
    - tests/ui/a11yLintGate.test.ts
  modified:
    - src/ui/theme/tokens.ts
    - "src/ui/primitives/{IconButton,ListRow,Card,Button,Pill,Bar,Screen,Text}.tsx"
    - "src/ui/screens/career/{season-gala,eos-summary,tournament-summary,player-card,sub-stats}.tsx"
    - "src/ui/screens/character-creation/{attributes,league-club,confirm,origin,starting-club,position}.tsx"
    - "src/ui/screens/system/{settings,save-unreadable}.tsx"
    - App.tsx
    - eslint.config.js
    - package.json
    - jest.config.js
    - tests/setup.ts

key-decisions:
  - "Static `colors` export retained, defaulting to the DARK set, as the no-provider useTheme() fallback + back-compat for screen-level static color references (TextInput/scrim) — primitives use the hook, screens may keep static colors (out of theme-threading scope)"
  - "Glyph primitive centralizes the @expo/vector-icons family→component mapping so callsites pass a plain `{ family, name }` value, keeping IconButton/ListRow icon a value not a component type"
  - "Chose has-valid-accessibility-descriptors (not has-accessibility-props) — the latter only fires on the deprecated traits/componentType combo, not a plain unlabeled Pressable; the former fires on any touchable/TextInput lacking accessibilityRole/role/accessibilityLabel/accessibilityActions/accessible"
  - "@expo/vector-icons mocked in tests/setup.ts (its expo-font→expo-asset native font pipeline has no jest binding); glyph render is test-irrelevant"
  - "expo-system-ui NOT added — the plan needs OS-following theming on the read side only (useColorScheme + manual override), which the RN Appearance API provides without it; expo-system-ui is for SETTING the native background/style, out of this plan's scope"

patterns-established:
  - "Theme-aware primitive: const { colors } = useTheme() at render top; color-bearing styles inline, structural styles in StyleSheet"
  - "GlyphDescriptor icon convention for all icon callsites"
  - "Accessibility lint gate as a correctness requirement (CD-04), teeth proven by a dedicated test (Phase-1 'teeth confirmed' discipline)"

requirements-completed: [UI-01, UI-02]

# Metrics
duration: ~50min
completed: 2026-05-22
---

# Phase 4 Plan 02: Theme Context + Icon Migration + a11y Gate Summary

**Dual light/dark theme threaded through all 8 primitives via a `useTheme()` context (OS-following + MMKV-persisted manual override), all 15 lucide callsites migrated to a single `@expo/vector-icons` library behind a `Glyph` primitive, and a `react-native-a11y` ESLint gate that fails the build on any unlabeled interactive control — with teeth proven by a test.**

## Performance

- **Duration:** ~50 min
- **Started:** 2026-05-22 (after 04-01)
- **Completed:** 2026-05-22
- **Tasks:** 3
- **Files modified/created:** 28

## Accomplishments

- **Dual-theme tokens (D-10):** `tokens.ts` now exports `dark` + `light` `ColorTheme` sets with identical role keys (exact UI-SPEC §Color light values: Dominant `#F7F8FA`, surface `#FFFFFF`, surfaceElevated `#EDEFF3`, accent `#16A34A`, destructive `#DC2626`, textPrimary `#0F1419`, textMuted `#5B6573`, + the darkened light Bar bands), plus `themes` and `getTheme(scheme)`.
- **ThemeContext:** `ThemeProvider` reads the OS scheme via `useColorScheme()` and applies a `'system' | 'light' | 'dark'` override persisted device-global to MMKV (`ui.theme.override` on `football-legend-save`), validated against the closed set with a fail-safe to `'system'` (T-04-02-01). `useTheme()` returns `{ colors }`; `useThemeOverride()` exposes the setter for the future Ajustes row. Nested in `App.tsx` alongside `I18nextProvider`/`SafeAreaProvider`.
- **All 8 primitives** (IconButton, ListRow, Card, Button, Pill, Bar, Screen, Text) read `useTheme()` instead of the static `colors` import — **no public prop changed**, so the ~20 consuming screens are untouched and a theme switch re-colors the entire UI.
- **D-09 icon migration:** all 15 lucide callsites migrated to `@expo/vector-icons` glyphs via a new `Glyph` primitive + `GlyphDescriptor`; `lucide-react-native` removed from `package.json`, `node_modules`, and the jest `transformIgnorePatterns`.
- **CD-04 a11y gate:** `react-native-a11y/has-valid-accessibility-descriptors` registered in the flat config at error level scoped to `src/`; `npm run lint` stays `--max-warnings 0` and exits 0 on the already-labeled codebase. `tests/ui/a11yLintGate.test.ts` proves the rule errors on an unlabeled `Pressable` and a bare `TextInput`, and passes labeled ones.

## Task Commits

1. **Task 1: Dual-theme tokens + ThemeContext + thread useTheme() through all primitives** — `86b4a2f` (feat)
2. **Task 2: Migrate all 15 lucide callsites to @expo/vector-icons; remove lucide-react-native** — `90cd47b` (feat)
3. **Task 3: Add the a11y ESLint gate (CD-04)** — `e9fdde8` (feat)

## Files Created/Modified

- `src/ui/theme/tokens.ts` — split into `dark`/`light` `ColorTheme` sets + `themes` + `getTheme()`; static `colors` defaults to dark (back-compat + no-provider fallback).
- `src/ui/theme/ThemeContext.tsx` — `ThemeProvider`/`useTheme`/`useThemeOverride`; MMKV-persisted override, validated read.
- `src/ui/primitives/Glyph.tsx` — `GlyphDescriptor` + `Glyph` mapping to `@expo/vector-icons` Ionicons/MaterialIcons.
- `src/ui/primitives/{IconButton,ListRow,Card,Button,Pill,Bar,Screen,Text}.tsx` — `useTheme()` threading + (IconButton/ListRow) glyph migration.
- 13 screen files — lucide imports → glyph descriptors / `Glyph` renders.
- `App.tsx` — `ThemeProvider` nesting (both the `failed` and the normal render branches).
- `eslint.config.js` — register `react-native-a11y`, enable `has-valid-accessibility-descriptors` error.
- `package.json` / `package-lock.json` — remove `lucide-react-native`, add `eslint-plugin-react-native-a11y` (dev).
- `jest.config.js` — drop `lucide-react-native` from `transformIgnorePatterns`.
- `tests/setup.ts` — mock `@expo/vector-icons/Ionicons` + `/MaterialIcons`.
- `tests/ui/themeContext.test.tsx`, `tests/ui/a11yLintGate.test.ts` — new tests.

## Decisions Made

See `key-decisions` frontmatter. Headlines: kept a dark-default static `colors` export as the no-provider fallback + screen-level back-compat; chose `has-valid-accessibility-descriptors` over `has-accessibility-props` (the latter does not fire on a plain unlabeled `Pressable`); mocked `@expo/vector-icons` in jest; did NOT add `expo-system-ui` (not required for read-side OS-following theming).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Mock `@expo/vector-icons` in the jest setup**
- **Found during:** Task 2 (icon migration)
- **Issue:** Importing the real `@expo/vector-icons` family components pulls in `expo-font` → `expo-asset`, which is not installed and has no jest native binding; 7 test suites failed to load at import time.
- **Fix:** Added lightweight Text-shaped mocks for `@expo/vector-icons/Ionicons` and `/MaterialIcons` in `tests/setup.ts` (the glyph render is irrelevant to test logic).
- **Files modified:** `tests/setup.ts`
- **Verification:** 439 → all suites load; full test green.
- **Committed in:** `90cd47b` (Task 2 commit)

**2. [Rule 3 - Blocking] Selected `has-valid-accessibility-descriptors`, not `has-accessibility-props`**
- **Found during:** Task 3 (a11y gate)
- **Issue:** The plan/RESEARCH named `has-accessibility-props` as the first option, but that rule only fires when the deprecated `accessibilityTraits`/`accessibilityComponentType` props are present without `accessibilityRole` — it does NOT fire on a plain unlabeled `Pressable`, so it would have had no teeth.
- **Fix:** Used `has-valid-accessibility-descriptors` (the plan's explicit "or equivalent"/named alternative), which fires on any touchable/`TextInput` lacking an accessibility descriptor.
- **Files modified:** `eslint.config.js`, `tests/ui/a11yLintGate.test.ts`
- **Verification:** Gate test proves teeth (unlabeled errors, labeled passes); `npm run lint` exits 0 on the existing codebase.
- **Committed in:** `e9fdde8` (Task 3 commit)

---

**Total deviations:** 2 auto-fixed (both Rule 3 — blocking).
**Impact on plan:** Both were necessary to complete the tasks; the rule choice keeps the gate effective (the plan anticipated the alternative). No scope creep. Static screen-level `colors` references (TextInput placeholder color, modal scrim, glyph color in save-unreadable) were intentionally left as-is — theme threading was scoped to the 8 primitives + App; the static `colors` export still resolves (dark) and screens are re-themed in later shell plans where they are recomposed.

## Issues Encountered

- `useColorScheme()` returns `'light'` under jest-expo (not null), which initially failed a test asserting the dark default under the provider. Resolved by asserting the provider follows the OS scheme (light) and adding an explicit-override test (dark wins regardless of OS) — strictly stronger coverage.
- TypeScript: `useColorScheme()` returns `ColorSchemeName` (includes `'unspecified'`) — widened `resolveScheme`'s parameter type. Plugin had no type declarations and `Linter.Plugin` is not exported in eslint@9 — used a `require` + `NonNullable<Linter.Config['plugins']>[string]` cast in the test.

## User Setup Required

None - no external service configuration required. (`eslint-plugin-react-native-a11y` is a dev-only ESLint plugin, not shipped in the app binary — T-04-02-SC accepted.)

## Next Phase Readiness

- The shell plans (04-04+) can now compose surfaces without retrofitting theme, icons, or accessibility: `useTheme()` is live in every primitive, `Glyph`/`GlyphDescriptor` is the icon convention (tab glyphs `newspaper`/`heart`/`globe`/`time`/`settings` per UI-SPEC), and the a11y gate enforces labels on every new touchable.
- The Ajustes theme-override row (a later 04 plan) can call `useThemeOverride().setOverride(...)` — the persistence + validation already exist.
- **On-device note (carried from 04-01):** `expo prebuild` warned `Install expo-system-ui` for `userInterfaceStyle`. This plan deliberately did NOT add `expo-system-ui` — the theme work reads the OS scheme via `useColorScheme()` (works without it). If a future plan needs to SET the native window background/bar style to match the theme on-device, install `expo-system-ui` then.

## Self-Check: PASSED

- Created files verified present: `src/ui/theme/ThemeContext.tsx`, `src/ui/primitives/Glyph.tsx`, `tests/ui/themeContext.test.tsx`, `tests/ui/a11yLintGate.test.ts`.
- Commits verified in `git log`: `86b4a2f`, `90cd47b`, `e9fdde8`.
- `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test` 442 passed; zero `lucide-react-native` in `src/`; `lucide-react-native` absent from `package.json`.

---
*Phase: 04-persistence-hardening-bitlife-ui-shell*
*Completed: 2026-05-22*
