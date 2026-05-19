---
phase: 01-foundations-first-playable-career
plan: 01b
type: execute
wave: 2
depends_on:
  - 01-01a
files_modified:
  - src/ui/primitives/Screen.tsx
  - src/ui/primitives/Text.tsx
  - src/ui/primitives/Button.tsx
  - src/ui/primitives/IconButton.tsx
  - src/ui/navigation.tsx
  - src/ui/screens/character-creation/origin.tsx
  - src/ui/screens/system/save-unreadable.tsx
  - App.tsx
  - eas.json
  - package.json
  - docs/dev-client-install.md
autonomous: false
requirements:
  - INFRA-03
  - INFRA-04
  - INFRA-06
user_setup:
  - service: expo
    why: "EAS Build (Cloud Builders for iOS — no Mac required) and dev-client provisioning"
    env_vars:
      - name: EXPO_TOKEN
        source: "https://expo.dev/accounts/[account]/settings/access-tokens — Robot user with Owner scope"
        consumer: ".github/workflows/build.yml (Plan 02)"
    dashboard_config:
      - task: "Create Expo organization, enable EAS Build, generate iOS Distribution + Push API keys (ASC API Key recommended) and Android upload keystore via `eas credentials`"
        location: "https://expo.dev — Account settings + Project credentials"
must_haves:
  truths:
    - "App launches on Android emulator + Galaxy A14 5G dev-client and routes through the boot path (hydrate → splash → either funnel or hub)"
    - "When no save exists, the boot path lands on the Origin screen of the character-creation funnel"
    - "Tapping a country row on Origin records the choice in a Zustand draft slice and a debounced (~1s) MMKV write fires"
    - "After app kill + relaunch, the previously selected country is restored — proven by the Origin screen pre-selecting it"
    - "When the active save is intentionally corrupted (checksum mismatch), boot routes to the save-unreadable screen, never to the hub or funnel-with-stale-data"
    - "Every player-visible string on the splash + Origin screen + save-unreadable screen resolves through t() — zero raw JSX text nodes in src/ui/"
    - "The `development` EAS profile produces an installable signed Android dev-client APK on the validation device (or emulator fallback)"
  artifacts:
    - path: "App.tsx"
      provides: "Boot path with hydration: pending → ok (Stack) or failed (SaveUnreadableScreen); wraps in I18nextProvider + NavigationContainer; flushes Zustand persistence on AppState background (D-13/D-14)"
      min_lines: 20
    - path: "src/ui/primitives/Button.tsx"
      provides: "Pressable button with accent/outline/destructive-outline/neutral variants; min 44pt touch target"
      contains: "TOUCH_TARGET_MIN"
    - path: "src/ui/primitives/Text.tsx"
      provides: "RN Text wrapper with body/label/heading/display variants consuming tokens.typography; tabular-nums option"
      contains: "typography"
    - path: "src/ui/navigation.tsx"
      provides: "createNativeStackNavigator with Origin + SaveUnreadable + HubStub screens, headerShown:false"
      contains: "createNativeStackNavigator"
    - path: "src/ui/screens/character-creation/origin.tsx"
      provides: "First funnel surface: country list via contentProvider, tap → setDraftCountry, accent left-border on selection"
      contains: "setDraftCountry"
    - path: "src/ui/screens/system/save-unreadable.tsx"
      provides: "D-16 friendly load-failure screen with Try again (disable after 3 retries) + Start new career (destructive-confirmed)"
      contains: "ui:error.saveUnreadable.heading"
    - path: "eas.json"
      provides: "EAS Build profile triplet (development with dev-client + EXPO_PUBLIC_USE_REAL_NAMES=true; preview/production with =false)"
      contains: "developmentClient"
    - path: "docs/dev-client-install.md"
      provides: "Operational runbook: adb install + expo start --dev-client + boot verification"
      min_lines: 10
  key_links:
    - from: "App.tsx"
      to: "src/persistence/hydrate.ts"
      via: "hydrateFromSave() called from useEffect on mount"
      pattern: "hydrateFromSave"
    - from: "src/ui/screens/character-creation/origin.tsx"
      to: "src/stores/careerStore.ts"
      via: "useCareerStore selector + setDraftCountry action; t() resolves all visible strings"
      pattern: "useCareerStore"
    - from: "src/ui/screens/character-creation/origin.tsx"
      to: "src/content/contentProvider.ts"
      via: "displayName(countryId) for each country row"
      pattern: "displayName"
---

<objective>
Complete the Walking Skeleton (second half of the original 01-01, split per checker scope-sanity blocker) by producing the runnable end-to-end vertical slice on top of 01-01a's trunk: app launches → boot hydrates from MMKV → if no save, routes to the Origin screen → user taps a country row → choice writes to a Zustand draft slice → debounced ~1s MMKV write fires → user kills the app → relaunches → the same country pre-selects on Origin. Add the four UI primitives, the save-unreadable screen wired to D-16's backup-then-friendly-screen logic, the boot path in App.tsx, and the `development` EAS profile producing an installable dev-client APK on the validation device. INFRA-06 lands partially here (dev-client profile + first build); CI workflows land in Plan 02.

Purpose: this proves the entire SaveStore → Zod envelope → debounced MMKV adapter → Zustand persist → boot hydrate chain works end-to-end on a real device — the load-bearing SC3 capability. It also establishes the UI primitive + i18n-discipline pattern that 01-03b and 01-04b extend.

Output: four UI primitives, a minimal navigation stack (Origin + SaveUnreadable + HubStub), the Origin funnel screen end-to-end, the SaveUnreadable screen, the App.tsx boot-hydration path, the EAS profile triplet, the first dev-client APK build, and the local install runbook.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/STATE.md
@.planning/phases/01-foundations-first-playable-career/01-CONTEXT.md
@.planning/phases/01-foundations-first-playable-career/01-RESEARCH.md
@.planning/phases/01-foundations-first-playable-career/01-PATTERNS.md
@.planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md
@.planning/phases/01-foundations-first-playable-career/01-VALIDATION.md
@.planning/phases/01-foundations-first-playable-career/01-01a-SUMMARY.md
@CLAUDE.md

<interfaces>
- Walking Skeleton boot path: `01-RESEARCH.md` §"Pattern 1" L466-503 (App.tsx hydrate/pending/failed states) + `01-PATTERNS.md` L169-198
- Linear funnel pattern: `01-RESEARCH.md` §"Pattern 5" L633-650
- SaveUnreadable screen shape (D-16): `01-PATTERNS.md` L1080-1118 + `01-UI-SPEC.md` L138-145 + L233-236
- navigation.tsx pattern (trim to Origin + SaveUnreadable + HubStub for skeleton): `01-PATTERNS.md` L979-1014
- UI tokens: `src/ui/theme/tokens.ts` (01-01a produced)
- Origin screen surface: `01-UI-SPEC.md` Surface #2 L199 + Interaction Contract #1+#2 L229-230
- EAS profile triplet: `01-RESEARCH.md` §"Code Examples → EAS Build profile" L1140-1158 + `01-PATTERNS.md` L909-935
- UI primitives: `01-UI-SPEC.md` L21-30 (design system primitives), L83-105 (color usage)

01-01b consumes 01-01a's `src/ui/theme/tokens.ts`, `src/i18n/locales/en/{common,ui}.json`, `src/content/contentProvider.ts`, `src/stores/careerStore.ts`, `src/persistence/hydrate.ts`. It imports nothing from Plan 02/03/04.
</interfaces>
</context>

<user_setup>
**EAS / Expo (required before Task 3's checkpoint):**
1. Create/sign in to an Expo account at https://expo.dev (free tier sufficient).
2. Run `eas login` after the project scaffold exists (01-01a Task 1).
3. Run `eas init` once to create the Expo project + slug; the output prints the EAS project ID — Claude updates `app.json` `extra.eas.projectId`.
4. Generate an `EXPO_TOKEN` Robot user with Owner scope at https://expo.dev/accounts/[account]/settings/access-tokens. **Do NOT commit it.** Consumed by `.github/workflows/build.yml` (Plan 02).
5. Run `eas credentials` to provision Android upload keystore + iOS distribution certificate. EAS Cloud Builders cover signing — no local Mac required.

**Validation device (CD-06):** a Samsung Galaxy A14 5G (or Moto G Play 2024) for Task 4's optional on-device install. If not yet acquired, the dev-client APK installs on an Android emulator (acceptable Phase-1 fallback per RESEARCH.md L984).
</user_setup>

<tasks>

<task type="auto">
  <name>Task 1: Implement the four UI primitives (Screen, Text, Button, IconButton) + the Origin funnel screen + SaveUnreadable screen + minimal navigation stack + App.tsx boot path — the runnable end-to-end slice (boot → Origin → tap country → save round-trip)</name>
  <files>
    src/ui/primitives/Screen.tsx
    src/ui/primitives/Text.tsx
    src/ui/primitives/Button.tsx
    src/ui/primitives/IconButton.tsx
    src/ui/navigation.tsx
    src/ui/screens/character-creation/origin.tsx
    src/ui/screens/system/save-unreadable.tsx
    App.tsx
  </files>
  <read_first>
    src/ui/theme/tokens.ts (01-01a produced — primitive defaults consume these tokens)
    src/i18n/locales/en/{common,ui}.json (01-01a produced — every visible string comes from here)
    src/content/contentProvider.ts (01-01a produced — country display names go through this)
    src/stores/careerStore.ts (01-01a produced — `setDraftCountry`, `playerDraft.countryId`, `flush`)
    src/persistence/hydrate.ts (01-01a produced — boot path calls hydrateFromSave())
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Pattern 1 Walking Skeleton" L466-503
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L169-198 (App.tsx pattern)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L1076-1118 (SaveUnreadableScreen pattern)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L979-1014 (navigation pattern — trim to Origin + SaveUnreadable + HubStub)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L21-30, L83-105, L122-145, L196-211, L229-241
  </read_first>
  <action>
    **Layer A — UI primitives (`src/ui/primitives/`):** Write `Screen.tsx`: `SafeAreaView` from `react-native-safe-area-context`, `backgroundColor: tokens.colors.bgInk`, `padding: tokens.spacing.md` horizontal + `tokens.spacing.xl` vertical top. Props `{ children }`. Write `Text.tsx`: RN `Text` wrapper with `variant: 'body'|'label'|'heading'|'display'` (default `body`) applying `typography.{variant}` from tokens; `tabular: boolean` (default false; true forces `fontVariant:['tabular-nums']` per UI-SPEC L73); `color` prop accepting a tokens.colors key (default `'textPrimary'`). Do NOT set `allowFontScaling={false}` (UI-SPEC L75). Write `Button.tsx`: `Pressable` with props `{ label, onPress, variant?: 'accent'|'outline'|'destructive-outline'|'neutral', disabled? }`. `accent`: `backgroundColor: tokens.colors.accent`, white label, `borderRadius:8`, padding `{vertical: spacing.md, horizontal: spacing.lg}`, `minHeight: tokens.TOUCH_TARGET_MIN`. `outline`: transparent bg, 1px textPrimary border. `destructive-outline`: 1px destructive border + destructive label. `neutral`: surface bg. Disabled: 50% opacity, no onPress fire. `hitSlop={{top:8,bottom:8,left:8,right:8}}`. Label is a resolved string (caller does `t()`). Write `IconButton.tsx`: `{ icon, onPress, accessibilityLabel, variant?: 'neutral'|'accent', size?: 20|24|32 }` wrapping `lucide-react-native` icons (stroke 1.75, default 24). `accessibilityLabel` mandatory.

    **Layer B — Navigation skeleton (`src/ui/navigation.tsx`):** Write per PATTERNS.md L979-1014 trimmed to Origin + SaveUnreadable + HubStub. `createNativeStackNavigator()` with `headerShown:false` globally (screens manage their own back affordance, chevron-left at 44pt). HubStub renders `<Text variant="display">{t('common:app.title')}</Text>` plus a placeholder body string from a `ui:hub.stubBody` key (add `hub.stubBody: "Hub coming soon"` to ui.json) — 01-04b replaces with the real Hub. Routing decisions live in App.tsx, not the stack.

    **Layer C — Origin screen (`src/ui/screens/character-creation/origin.tsx`):** First funnel surface (UI-SPEC L199). `Screen` wrapper; `Text variant="heading"` → `t('ui:characterCreation.origin.heading')`; `Text variant="body" color="textMuted"` → `t('ui:characterCreation.origin.body')`; a `ScrollView` listing each country (import country IDs from `realNames.json` keys filtered by `country.*` in dev / `fictionalNames.json` in release — via contentProvider), each row a `Pressable` height 48 with a `globe` lucide icon + `<Text variant="body">{displayName(id)}</Text>` + 4px accent left border when `playerDraft.countryId === id`. Tap calls `useCareerStore.getState().setDraftCountry(id)`. Bottom: `Button variant="accent"` label `t('common:cta.continue')` — onPress does NOTHING in the skeleton (01-03b wires push to Position). NO raw JSX text — every string via `t()` or `displayName()`.

    **Layer D — SaveUnreadable screen (`src/ui/screens/system/save-unreadable.tsx`):** Per PATTERNS.md L1080-1118 + UI-SPEC L210/L233-236. `Screen`; `AlertTriangle` lucide 32px centered, `color={tokens.colors.textMuted}`; `Text variant="heading"` → `t('ui:error.saveUnreadable.heading')`; `Text variant="body"` → `t('ui:error.saveUnreadable.body')`; `Button variant="destructive-outline"` label `t('common:cta.startNewCareer')` → opens a destructive-confirm RN `Modal` (heading `t('ui:confirm.startNewCareer.heading')`, body `.body`, destructive button → `useCareerStore.getState().clearAll()` + `useSaveStore().clear()` + `nav.reset(['Origin'])`, neutral `t('common:cta.cancel')`); `Button variant="neutral"` label `t('common:cta.tryAgain')` → `hydrateFromSave()` again, tracks `uiStore.retryCount`, disabled after 3 retries (UI-SPEC L235).

    **Layer E — App.tsx boot path:** Per PATTERNS.md L181-197 + RESEARCH.md L484-503. State `hydration: 'pending'|'ok'|'failed'`. `useEffect(() => { hydrateFromSave().then(result => { if (result?.fresh === false) useCareerStore.getState().rehydrateFromPayload(result.state); setHydration('ok'); }).catch(() => setHydration('failed')); }, [])`. Listen for `AppState` `change` and call the Zustand persistence `flush()` when state becomes `'background'` (D-13/D-14 natural-breakpoint hook). Render: pending → null (splash holds), failed → `<I18nextProvider><SaveUnreadableScreen/></I18nextProvider>`, ok → `<I18nextProvider><NavigationContainer><Stack/></NavigationContainer></I18nextProvider>`. Initial route: Origin when `playerDraft.countryId == null && player == null`; HubStub when `player != null`.

    **Boundaries discipline:** every file here is under `src/ui/` — MAY import `src/stores/`, `src/i18n/`, `src/content/`, `src/ui/theme/`, `react`, `react-native`, `lucide-react-native`, `@react-navigation/*`; MUST NOT import `src/domain/`.
  </action>
  <verify>
    <automated>npx tsc --noEmit &amp;&amp; npx eslint src/ui App.tsx --max-warnings 0 &amp;&amp; npx jest --testPathPattern="tests/(domain|persistence|i18n)" --bail --silent</automated>
  </verify>
  <acceptance_criteria>
    - `App.tsx` declares the three-state hydration enum and routes `failed` → SaveUnreadableScreen (assert `grep -E "'pending'|'ok'|'failed'" App.tsx`)
    - `App.tsx` calls `hydrateFromSave()` in a `useEffect` and wraps OK in `I18nextProvider` + `NavigationContainer` (assert `grep -c "hydrateFromSave\|I18nextProvider\|NavigationContainer" App.tsx` >= 3)
    - `origin.tsx` resolves >=3 keys via `t()` and contains no raw JSX text (assert `npx eslint src/ui/screens/character-creation/origin.tsx --max-warnings 0` exits 0)
    - `save-unreadable.tsx` uses `useTranslation` and resolves `ui:error.saveUnreadable.heading`; disables retry at `retryCount >= 3`
    - `navigation.tsx` registers Origin, SaveUnreadable, HubStub (assert `grep -cE "name=['\\\"](Origin|SaveUnreadable|HubStub)['\\\"]" src/ui/navigation.tsx` >= 3)
    - `Button.tsx` minimum height >= 44pt (assert `grep -E "(minHeight|height):\s*(44|tokens\.TOUCH_TARGET_MIN)" src/ui/primitives/Button.tsx`)
    - `Text.tsx` uses `tokens.typography` for all four variants
    - `npx tsc --noEmit` exits 0 AND `npx eslint src/ui App.tsx` exits 0
    - All persistence + RNG + i18n tests from 01-01a still pass
  </acceptance_criteria>
  <done>App boots, hydrates from MMKV, routes to Origin on fresh install, routes to SaveUnreadable on corrupt save, Origin tap writes to careerStore.playerDraft.countryId which debounce-writes to MMKV. Zero raw strings in any TSX file. All trunk tests green.</done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 2 — Checkpoint: Provision EAS for the project (run `eas login` + `eas init`) and confirm `app.json.expo.extra.eas.projectId` is populated (INFRA-06 prerequisite)</name>
  <files>app.json (will be modified by `eas init`)</files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Code Examples → EAS Build profile" L1140-1158
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Environment Availability" L1306-1326
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Open Questions (RESOLVED)" Q2 (PR-cadence budget — informational)
  </read_first>
  <what-built>
    Task 1 produced a runnable Expo project on top of 01-01a's trunk. Before Task 3 writes `eas.json` and runs the first `eas build`, the project must be registered with the Expo backend. This requires the user's Expo account and is the ONE part Claude cannot automate.
  </what-built>
  <how-to-verify>
    1. User opens a terminal at the project root.
    2. `eas login` (or `npx eas-cli login`).
    3. `npx eas-cli init` — creates the Expo project + writes `extra.eas.projectId` into `app.json`; confirm slug `footballlegend`.
    4. Generate `EXPO_TOKEN` Robot user (Owner scope) at https://expo.dev/accounts/[account]/settings/access-tokens. **Save it safely — never shown again.** Used as a GitHub Actions secret in Plan 02.
    5. `npx eas-cli credentials --platform android` → generate new Android upload keystore.
    6. Confirm `app.json` `extra.eas.projectId` via `node -p "require('./app.json').expo.extra?.eas?.projectId"` — should be a UUID, not undefined.
    7. CRITICAL: do NOT commit the EXPO_TOKEN; confirm `.env*` files are gitignored (01-01a .gitignore covers this).
  </how-to-verify>
  <resume-signal>Type "eas-ready" + paste the `expo.extra.eas.projectId` UUID. If `eas init` fails with auth errors, fix the Expo login first.</resume-signal>
</task>

<task type="auto">
  <name>Task 3: Write eas.json profile triplet with EXPO_PUBLIC_USE_REAL_NAMES env discipline, run the first `eas build --profile development --platform android` to produce a signed dev-client APK, document install steps, wire local-dev package.json scripts (INFRA-06 partial — CI in Plan 02)</name>
  <files>
    eas.json
    package.json
    docs/dev-client-install.md
  </files>
  <read_first>
    app.json (just updated by Task 2's `eas init`)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Code Examples → EAS Build profile" L1140-1158
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L909-935 (eas.json pattern with env block)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Pattern 4" L601 + §"Security Domain" L1425
    .planning/phases/01-foundations-first-playable-career/01-CONTEXT.md (security_threat_model — real-name leakage = HIGH, env discipline lock)
  </read_first>
  <action>
    Write `eas.json` exactly per PATTERNS.md L909-933 with the **three-profile triplet**: `development` (`developmentClient: true`, `distribution: "internal"`, `env.EXPO_PUBLIC_USE_REAL_NAMES: "true"`), `preview` (`distribution: "internal"`, `android.buildType: "apk"`, `ios.simulator: false`, `env.EXPO_PUBLIC_USE_REAL_NAMES: "false"`), `production` (`android.buildType: "app-bundle"`, `ios: {}`, `env.EXPO_PUBLIC_USE_REAL_NAMES: "false"`). Add `cli.version: ">=18.0.0"` and `cli.appVersionSource: "remote"`. Add an empty `submit.production: {}`. **Critical env discipline (RESEARCH.md L1425):** preview + production MUST set the string `"false"` (not boolean). Plan 02's real-name sweep is the empirical verification.

    Run `npx eas-cli build --profile development --platform android --non-interactive --no-wait` to kick off the first dev-client build; report the build URL. Do NOT block on completion.

    Write `docs/dev-client-install.md` (operational runbook, >=10 lines): `adb install path/to/dev-client.apk` (Android), `npx expo start --dev-client` to connect Metro, scan QR, confirm app boots to Origin. Skip iOS install — Phase 1 ships iOS via Simulator + signed `.ipa` artifact (RESEARCH.md Open Question 1 RESOLVED).

    Add `package.json` scripts: `"start": "expo start --dev-client"`, `"build:android-dev": "eas build --profile development --platform android --non-interactive --no-wait"`, `"build:ios-dev": "eas build --profile development --platform ios --non-interactive --no-wait"`, `"build:preview": "eas build --profile preview --platform all --non-interactive --no-wait"`, `"prebuild": "expo prebuild --clean"`, `"lint": "eslint src/ App.tsx --max-warnings 0"`, `"typecheck": "tsc --noEmit"`, `"test": "jest --bail"`, `"test:watch": "jest --watch"`. **Wave-coordination note:** Plan 02 also edits `package.json` (adds CI scripts: `lint:i18n`, `sweep:realnames`, `harness:smoke` stub, `ci`). Keep `scripts` alphabetized to minimize merge conflict surface; document in SUMMARY.
  </action>
  <verify>
    <automated>node -p "JSON.parse(require('fs').readFileSync('eas.json','utf-8')).build.production.env.EXPO_PUBLIC_USE_REAL_NAMES" | grep -q "false" &amp;&amp; node -p "JSON.parse(require('fs').readFileSync('eas.json','utf-8')).build.preview.env.EXPO_PUBLIC_USE_REAL_NAMES" | grep -q "false" &amp;&amp; node -p "JSON.parse(require('fs').readFileSync('eas.json','utf-8')).build.development.developmentClient" | grep -q "true" &amp;&amp; npx tsc --noEmit</automated>
  </verify>
  <acceptance_criteria>
    - `eas.json` has three build profiles `development`, `preview`, `production` (assert `node -p "Object.keys(require('./eas.json').build).sort().join(',')"` outputs `development,preview,production`)
    - `build.production.env.EXPO_PUBLIC_USE_REAL_NAMES === "false"` AND `build.preview.env.EXPO_PUBLIC_USE_REAL_NAMES === "false"`
    - `build.development.developmentClient === true` AND `build.development.env.EXPO_PUBLIC_USE_REAL_NAMES === "true"`
    - `build.production.android.buildType === "app-bundle"` and `build.preview.android.buildType === "apk"`
    - `package.json` `scripts.lint`, `scripts.typecheck`, `scripts.test`, `scripts.start`, `scripts.build:android-dev` defined
    - The `eas build --profile development --platform android` invocation returned a build URL (Claude prints it; user verifies queued at the EAS dashboard)
    - `docs/dev-client-install.md` exists with `adb install` instructions
  </acceptance_criteria>
  <done>EAS profiles declared with env-discipline lock for the real-name flag, first dev-client APK build kicked off, package.json local-dev scripts wired. CI workflow (build.yml) lands in Plan 02 — SC4 not yet satisfied here.</done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 4 — Checkpoint: Install the dev-client APK on the Galaxy A14 5G (or emulator) and verify the Walking Skeleton end-to-end manual flow (boot → Origin → tap → kill → relaunch → pre-selected)</name>
  <files>(none — verification only)</files>
  <read_first>
    docs/dev-client-install.md (just produced by Task 3)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L196-211 (Phase-1 ships Origin + SaveUnreadable runnable; rest are stubs)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Discretion Resolutions → CD-06" L971-985 (Galaxy A14 5G primary device)
  </read_first>
  <what-built>
    The Walking Skeleton: cold launch → splash → boot hydration → (no save) Origin → tap a country → debounced MMKV write → kill app → relaunch → Origin pre-selects the same country (proves D-13 debounced persistence AND D-16 fresh-save path).
  </what-built>
  <how-to-verify>
    1. **Install:** when Task 3's EAS build is `finished`, download the `.apk` and `adb install -r FootballLegend-dev-client.apk` (A14 5G in USB-debug OR emulator). If still pending, use `npx expo run:android` for a local build.
    2. **Connect Metro:** `npm run start`, open the app → development-build picker → enter Metro URL or scan QR.
    3. **Boot & first tap:** splash → Origin renders ("Where are you from?" + 8 sample countries). Confirm heading is real text, NOT a raw key like `ui:characterCreation.origin.heading`.
    4. **Tap a country:** tap "Brazil" → 4px accent left border. Continue button does NOTHING in the skeleton.
    5. **Kill + relaunch (SC3):** force-stop, wait 2s (> 1s debounce), relaunch → Origin with Brazil pre-selected. If not, the debounce + MMKV chain is broken — capture symptom.
    6. **(Optional) SaveUnreadable test:** temporarily make `hydrate` reject in App.tsx, rebuild, confirm SaveUnreadable renders heading "We couldn't read your save"; REVERT before merge.
    7. **i18n/content check (dev profile, real names allowed):** country labels show "Brazil"/"England" (NOT fictional); no Eredivisie club names on Origin.
    8. **Perf smell test:** cold launch < 5s on A14 5G; Origin scroll jank-free. Log issues for Phase 4 UI-03; do NOT block.
  </how-to-verify>
  <resume-signal>Type "skeleton-verified" if all steps pass. If step 5 fails, type "relaunch-failed" + describe what you saw (load-bearing SC3). If you used an emulator, type "skeleton-verified-emulator" so the A14 5G run is noted as deferred.</resume-signal>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| User input → Zustand draft (Origin screen) | Tapped country ID crosses into in-memory state |
| Zustand store → MMKV blob | Persisted blob crosses to OS-protected sandbox storage |
| Build flag → bundle (EXPO_PUBLIC_USE_REAL_NAMES) | Dev-only real-name data must never cross into release artifacts |
| EAS Cloud Builder ← project code | Code crosses into EAS environment via eas-cli auth |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-01b-01 | Information Disclosure | Build pipeline real-name leakage | mitigate | `EXPO_PUBLIC_USE_REAL_NAMES=false` enforced in eas.json preview+production (Task 3); CI real-name sweep (Plan 02) verifies empirically against the built bundle |
| T-01b-02 | Information Disclosure (low) | i18n missing-key shows raw key on a UI surface | mitigate | 01-01a's `returnNull:false`/`returnEmptyString:false` + `missingKeys.test.ts`; visible bug, no crash |
| T-01b-03 | Tampering | Corrupt save routes to hub with stale data | mitigate | App.tsx `failed` branch routes to SaveUnreadable, never hub/funnel-with-stale-data; manual hex-edit test in Task 4 |
| T-01b-04 | Denial of Service | Runaway EAS build cost | mitigate | dev-client build is `--no-wait` single Android build; cost note + RESEARCH.md Open Question 2 RESOLVED mitigation (toggle to android-only) carried into Plan 02 |
| T-01b-05 | Information Disclosure | EXPO_TOKEN committed accidentally | mitigate | `.env*` gitignored (01-01a); token is a GitHub secret only; Task 2 checkpoint explicitly warns not to commit |
</threat_model>

<verification>
1. `npx tsc --noEmit` exits 0.
2. `npm run lint` (= `eslint src/ App.tsx --max-warnings 0`) exits 0 — no-raw-strings + boundaries active.
3. `npx jest --bail` exits 0 — all 01-01a trunk tests still pass after UI lands.
4. Dev-client APK built via EAS for Android completes (Task 3 URL reports `finished`).
5. Walking Skeleton manual flow verified per Task 4 (`skeleton-verified` or `skeleton-verified-emulator`).
6. No raw JSX text nodes in `src/ui/` (ESLint `i18next/no-literal-string`).
</verification>

<success_criteria>
- A user with a fresh dev-client install can open the app, tap a country on Origin, kill the app, relaunch, and find the same country pre-selected — proving the SaveStore → Zod envelope → debounced MMKV adapter → Zustand persist → boot hydrate chain works end-to-end.
- A corrupted save routes to SaveUnreadable with localized heading "We couldn't read your save" — never to hub, never silently overwriting.
- Every UI string visible in the skeleton resolves through `t()`; the no-raw-string rule blocks any raw JSX text.
- The `development` EAS profile produces a signed Android dev-client APK installable on the validation device (or emulator fallback).
</success_criteria>

<output>
Create `.planning/phases/01-foundations-first-playable-career/01-01b-SUMMARY.md`. Record:
- The EAS dev-client build URL + final APK install verification result (`skeleton-verified` / `skeleton-verified-emulator`).
- The `extra.eas.projectId` value (so Plan 02's build.yml references the right project).
- Any deviations from PATTERNS.md verbatim (navigation trim, App.tsx AppState flush wiring).
- Files later plans will edit: `src/ui/navigation.tsx` (01-03b adds funnel screens, 01-04b replaces HubStub), `src/ui/screens/character-creation/origin.tsx` (01-03b extends), `App.tsx` (01-03b routing), `package.json` (Plan 02 CI scripts) — so file-conflict analysis stays accurate.
</output>
