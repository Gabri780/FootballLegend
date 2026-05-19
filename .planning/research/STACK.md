# Stack Research

**Domain:** Cross-platform mobile life-sim game (BitLife-style: text + icons + menus, no avatar art)
**Researched:** 2026-05-19
**Confidence:** HIGH for top-level framework, ads, IAP, storage, analytics, CI/CD. MEDIUM for content-authoring tooling (no clear standard in this niche; recommendation is opinionated).

---

## TL;DR — The Recommended Stack

> **Expo (managed with prebuild) + React Native 0.83 + TypeScript + Zustand + react-native-mmkv + expo-sqlite + Google Mobile Ads (AdMob) + RevenueCat + Sentry + Firebase Remote Config + PostHog + i18next + EAS Build/Submit + GitHub Actions.**

This stack is chosen for one reason: **FootballLegend's visual demands are minimal and its content/state demands are huge.** That inverts the usual mobile-game tradeoff (where Unity/Godot win on graphics) and points hard at React Native, where the iteration speed on text UI, the package ecosystem for ads/IAP/analytics, and OTA updates via EAS materially compress how fast a solo or small team can ship a content-driven life-sim to both stores.

**Critical anti-recommendation:** Do NOT use Unity, Godot, or Unreal for this game. They are graphics engines being asked to render menus — you pay all their binary-size, build-complexity and store-review costs while using almost none of their value. Unity's licensing and runtime-fee saga makes it an even worse fit for an F2P long-tail title.

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|---|---|---|---|
| **Expo (managed workflow + prebuild)** | SDK 55 | App framework, build pipeline, OTA updates, native module orchestration | SDK 55 is the current stable (released Feb 2026), bundles RN 0.83 + React 19.2, drops legacy architecture entirely, Hermes v1 default, 75% smaller OTA updates via bytecode diffing. Prebuild gives full native control without losing managed tooling — eliminates the historical "Expo can't do native modules" objection. SDK 56 is in beta — wait for stable before adopting. ([Expo SDK 55 release notes](https://expo.dev/changelog/sdk-55)) |
| **React Native** | 0.83.x | Cross-platform mobile runtime (single codebase → iOS + Android) | RN 0.83 has no user-facing breaking changes, ships with React 19.2, New Architecture (Fabric + TurboModules + JSI) is now mandatory and stable. Real-world migrations report ~43% faster cold starts, ~39% faster rendering, ~26% lower memory — all of which matters specifically on the low-end Android target. ([RN 0.83 blog](https://reactnative.dev/blog/2025/12/10/react-native-0.83)) |
| **TypeScript** | 5.6+ | Type system | Mandatory for a project with thousands of event definitions, branching logic and a complex domain model. Zod (below) leverages TS inference for runtime validation of save files and content. RN templates ship TS-first since 0.71. |
| **Zustand** | 5.x | Game state management | The pragmatic default for RN in 2026 — ~3KB, hook-based, no provider/boilerplate. Game state for FootballLegend is one big tree (career + life systems) that mutates frequently; Zustand handles this cleanly with selector-based subscriptions to avoid re-renders. Redux Toolkit's boilerplate is overkill for a solo/small-team game. Jotai's atom model fragments naturally-coupled state (a career *is* one tree). ([State management 2026 comparison](https://teachmeidea.com/state-management-react-2026/)) |
| **react-native-mmkv** | 4.3.x | Synchronous key-value storage (settings, current run pointer, small docs) | ~30x faster than AsyncStorage, fully synchronous (no Promise overhead on hot paths), JSI-based, New Architecture native via Nitro Modules. Pair with Zustand's `persist` middleware via `zustand-mmkv-storage` adapter for "save on every change" without the UI hitch. **Important caveat:** MMKV stores blobs in memory-mapped files; for the *full career save state* (potentially many MB after a long career), persist to SQLite instead and use MMKV only for indexes and pointers. ([MMKV repo](https://github.com/mrousavy/react-native-mmkv)) |
| **expo-sqlite** | 16.x (bundled with SDK 55) | Relational storage for content (events, clubs, leagues, calendars) and career history | Ships with Expo, JSI-based in the modern version, suitable for content libraries with thousands of rows. Career history (every season's stats, every transfer, every match in late-knockout rounds) belongs here — not in MMKV. ([Expo SQLite docs](https://docs.expo.dev/versions/latest/sdk/sqlite/)) |
| **Zod** | 4.x | Runtime schema validation for save files, content packs, remote-config payloads | Save-file forward/backward compatibility is *the* sneaky failure mode in life-sims (a v1.3 save loaded by v1.4 corrupts a career). Define every persisted structure as a Zod schema with a version field; on load, validate and run migrations. Also validates content authored externally (JSON event files) at build/load time. ([Zod docs](https://zod.dev/)) |
| **Hermes (v1)** | bundled with RN 0.83 | JS engine | Default. ~55% faster startup vs JSC, ~26% lower memory. Non-negotiable for the low-end Android target. |
| **New Architecture (Fabric + TurboModules)** | default | Native rendering & module bridge | Mandatory in SDK 55+. Every library recommended here supports it. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---|---|---|---|
| **@shopify/flash-list** | 2.x | High-performance virtualized lists | Used everywhere there's a scrollable feed of events, transfer offers, news headlines, match history, calendar entries. v2 is JS-only, designed for the New Architecture, no estimates needed. Critical for low-end Android scroll smoothness. ([FlashList v2](https://shopify.engineering/flashlist-v2)) |
| **react-native-reanimated** | 4.x | UI animations (menu transitions, value tick-ups, modal physics) | v4 stable, New Architecture only, ships with `react-native-worklets` as a separate dep. Worth the install even for a text game — small motion (number changes, screen transitions, toast slides) is what makes BitLife feel polished vs. cheap. ([Reanimated 4 release](https://swmansion.com/blog/reanimated-4-stable-release-the-future-of-react-native-animations-ba68210c3713/)) |
| **react-native-gesture-handler** | 2.x | Swipes, long-press, sheet drags | Standard companion to Reanimated. Needed for the choice-menu ergonomics. |
| **react-i18next + expo-localization** | i18next 23.x, expo-localization 16.x | Localization | English-only at v1 but **all UI strings and event text must go through `t()` from day one**, never inlined. expo-localization reads device locale; i18next handles pluralization (`{{count}} goals`), ICU MessageFormat, namespaces (split by system: `events.relationships.affair_caught_v1`). When Spanish ships, it's a translation file, not a refactor. ([Expo i18n guide](https://medium.com/@kgkrool/implementing-internationalization-in-expo-react-native-i18next-expo-localization-8ed810ad4455)) |
| **prando** *or* **seedrandom** | prando 6.x | Seeded, deterministic PRNG for the simulation | `Math.random()` is non-seedable, which makes career bugs unreproducible. Every career save must include its RNG seed; every event roll must consume from the seeded stream. This is the single highest-leverage decision in the sim layer. ([Prando](https://github.com/zeh/prando)) |
| **date-fns** | 3.x | Calendar math (season schedules, contracts, age, injury timers) | Tree-shakeable, no timezone surprises. Moment.js is dead; Luxon is fine but date-fns has lower bundle cost. |
| **react-navigation** | 7.x | Screen navigation | Standard; Expo Router (v7 in SDK 55) is the alternative for file-system routing but adds opinion that a menu-driven game doesn't need. Either is defensible. |
| **react-native-google-mobile-ads** | 16.3.x | AdMob integration (interstitial + rewarded) | See "Ads" section below. ([Invertase RNGMA](https://github.com/invertase/react-native-google-mobile-ads)) |
| **react-native-purchases (RevenueCat)** | 8.x | Premium ad-removal IAP | See "IAP" section below. ([RevenueCat RN](https://github.com/RevenueCat/react-native-purchases)) |
| **@sentry/react-native** | 6.x | Crash + error reporting with source maps | See "Crash reporting" section below. ([Sentry RN](https://sentry.io/for/react-native/)) |
| **@react-native-firebase/remote-config** | 22.x | Remote config (live ops — tune event weights, ad frequencies, paywall copy) | See "Remote config" section. |
| **posthog-react-native** | 3.x | Product analytics + funnels + session replay | See "Analytics" section below. |

### Development Tools

| Tool | Purpose | Notes |
|---|---|---|
| **EAS Build** | Cloud builds for iOS + Android binaries | Free tier (15 builds/month each platform) covers MVP development. ~$19/mo Starter when shipping regularly. The killer feature for solo devs: no Mac required, no Xcode hell, no signing-cert misery. ([EAS pricing](https://expo.dev/pricing)) |
| **EAS Submit** | One-command upload to App Store Connect + Play Console | Eliminates the most tedious step in the indie release loop. |
| **EAS Update** | OTA JS updates (skip store review for non-native changes) | Critical for live ops: balance changes, event tuning, copy fixes ship in hours not days. RN 0.83's bytecode diffing makes updates ~25% the size of a full bundle. |
| **GitHub Actions** | CI: tests, lint, content validation, trigger EAS builds on tag | Standard. Combine with `eas build --non-interactive` + `eas submit`. Don't reach for Fastlane — EAS replaces ~90% of what Fastlane is needed for. |
| **Jest + @testing-library/react-native** | Unit + component tests | Sim/event logic is pure TypeScript and *must* be unit-tested — career bugs are the #1 player-trust killer. |
| **Detox** *(optional)* | E2E mobile testing | Only worth setting up once a few stable screens exist. Not v1-critical. |
| **Maestro** *(alternative E2E)* | YAML-based mobile E2E | Lighter than Detox; lower setup cost for a solo dev. Recommended over Detox for this project's scope. |
| **expo-dev-client** | Custom dev build w/ native modules | Required once AdMob/RevenueCat/Firebase are added — Expo Go cannot host them. |
| **Bundle analyzer** (`npx react-native-bundle-visualizer`) | Find bundle bloat | Run before every release. |

---

## Installation

```bash
# 1. Initialize Expo + TypeScript
npx create-expo-app@latest FootballLegend --template blank-typescript
cd FootballLegend

# 2. Core state + storage
npx expo install zustand react-native-mmkv expo-sqlite zod

# 3. UI / list / animation
npx expo install @shopify/flash-list react-native-reanimated react-native-gesture-handler react-native-worklets

# 4. Navigation (pick one)
npx expo install @react-navigation/native @react-navigation/native-stack react-native-screens react-native-safe-area-context

# 5. Localization
npx expo install expo-localization
npm install i18next react-i18next

# 6. Sim primitives
npm install prando date-fns

# 7. Monetization — Ads (AdMob)
npx expo install react-native-google-mobile-ads

# 8. Monetization — IAP (RevenueCat)
npx expo install react-native-purchases

# 9. Crash reporting
npx expo install @sentry/react-native

# 10. Firebase (Remote Config + optional Crashlytics fallback)
npx expo install @react-native-firebase/app @react-native-firebase/remote-config

# 11. Analytics
npm install posthog-react-native

# 12. Dev client (required to run native modules locally)
npx expo install expo-dev-client

# 13. Generate native projects (one time, after configuring app.json plugins)
npx expo prebuild

# 14. Build via EAS
npm install -g eas-cli
eas build --profile development --platform android
```

---

## Section-by-Section Rationale (answering the brief)

### 1. Framework choice — React Native (via Expo), not Flutter / not Unity / not Capacitor

**HIGH confidence.**

| Candidate | Verdict | Why |
|---|---|---|
| **React Native + Expo** | **CHOSEN** | Best ecosystem for the *non-rendering* concerns of an F2P life-sim: AdMob/AppLovin SDKs, RevenueCat, Firebase, Sentry, PostHog all have first-class RN packages. OTA updates via EAS Update. Hermes + New Arch closes the historical performance gap on low-end Android. Hot-reload + JS = fastest possible iteration on content/dialog tuning, which IS the game. |
| **Flutter** | Defensible alternative | Slightly better raw scroll/render performance on low-end Android, single-language stack (Dart). But: smaller ecosystem for ad mediation; live OTA updates are not first-party (Shorebird is third-party and adds risk/cost); the talent pool for solo-hire backup is smaller. Flutter would be the right call if this were graphics-heavy; it isn't. |
| **Unity** | **AVOID** | Wrong tool. You'd ship a ~50–80 MB binary to render menus, fight Unity's runtime-fee/pricing history, and inherit a heavy build pipeline. Unity Ads SDK is decent but you don't need a 3D engine to get it. |
| **Godot** | **AVOID** | Mobile export still has rougher edges than RN/Flutter; ads/IAP/analytics ecosystem is far thinner; iOS export pipeline is fiddly. Wonderful engine — wrong game. |
| **Expo Router / pure React Native CLI** | Subset of the chosen path | Expo Router is fine if file-system routing appeals; pure RN CLI without Expo means rebuilding EAS-equivalent tooling yourself, which is bad ROI for a solo/small team. |
| **Capacitor / Ionic (WebView-based)** | **AVOID** | WebView text rendering and scroll on low-end Android is the worst-case scenario for the exact use case. Bad UX, slow lists, jank on the cheap devices that ARE the target audience. |
| **Kotlin Multiplatform / .NET MAUI** | **AVOID for this project** | Either forces native-UI duplication (KMP shares logic, not UI) or has a smaller library ecosystem for the specific monetization+analytics stack a F2P mobile game needs (MAUI). |

### 2. State management & save game architecture

**HIGH confidence on shape; MEDIUM on exact split between MMKV and SQLite — tune during Phase 1.**

**Architecture:**

```
                ┌──────────────────────────────────────┐
                │            Zustand store             │
                │  (in-memory canonical game state)    │
                └──────────────────┬───────────────────┘
                                   │
                ┌──────────────────┴───────────────────┐
                │                                      │
       persist middleware                     pure simulation reducers
       (debounced ~500ms)                     (deterministic, seeded)
                │
     ┌──────────┴───────────┐
     │                       │
     ▼                       ▼
react-native-mmkv      expo-sqlite
- current save ID      - career history (per-season rows)
- settings             - match logs
- runtime flags        - relationships timeline
- last-seen-version    - content (events, clubs, leagues — read-only)
- small (<200 KB) blob - large structured data
```

**Key practices:**

- **One source of truth in memory** (Zustand store). The simulation tick mutates the store; the store debounce-persists.
- **Zod schema versioning on the save file.** Every save has `{ schemaVersion: number, payload: unknown }`. On load: parse → validate → migrate (chain `v1→v2→v3` if needed) → hydrate. This is the difference between "I lost my legendary career" 1-stars and a long-tail game.
- **Career history is append-only.** Don't keep every season's full state in the live Zustand store; flush completed seasons into SQLite rows and lazy-load the History screens from there.
- **Deterministic RNG.** Store the seed in the save. The simulation reads from `prando` instead of `Math.random()`. This makes bug reports reproducible — give the seed + version, get the same career.

### 3. Content authoring — JSON-in-repo, validated by Zod, edited in VS Code (no external CMS for v1)

**MEDIUM-HIGH confidence.** This is the most opinionated section.

**Recommended approach:**

- **Events, dialog choices, clubs, leagues, calendar templates → versioned JSON files in `src/content/` inside the repo.**
- Strong **Zod schemas** for each content type. CI runs validation on every PR — broken content fails the build.
- **TypeScript "content keys" generated from JSON file names** (so referring to `events.youth_academy.first_trial` in code is autocompleted and type-checked).
- All player-visible strings live in `locales/en.json` (i18next); content files reference string keys, never raw text. This is what unlocks Spanish in v1.1 without rewriting.
- **No external CMS / no database authoring tool for v1.** Why: BitLife-style content (especially with branching choices and conditions) is structurally code; an external CMS adds latency to the iteration loop (write event → save → reload → playtest) that you cannot afford as a solo/small team. You also avoid hosting/auth/Internet-required-to-edit friction.
- **Football world data (real-shaped during dev → fictionalized for release):** keep real-name data in `src/content/internal/` ignored by .gitattributes export-ignore and a build flag that swaps to `src/content/public/` for store builds. The rename layer is a *constraint*, not a feature — bake it in early.

**What about narrative authoring tools (Ink, Yarn Spinner, Twine)?**

- **Ink** (by Inkle) is the strongest fit — exports to JSON, lightweight, code-like syntax suits FootballLegend's conditional event style, and the Inky editor is genuinely productive. **Consider as an upgrade in Phase 3+ if event-writing volume becomes the bottleneck.** Don't adopt at v1 — it adds a build step and a language to learn.
- **Yarn Spinner** is built for Unity; using it from RN adds friction.
- **Twine** is great for fully visual branching narratives, but FootballLegend events are mostly short stat-changing beats with 2–4 choices, not deep prose trees — Twine's superpowers go unused.

**Recommendation:** start with hand-authored JSON + Zod. Revisit Ink only if writer headcount grows.

### 4. Football simulation backend — 100% client-side, no server

**HIGH confidence.**

The game is single-player, no online features, no cheat-prevention concerns (F2P with ads, not competitive). A server only adds cost, latency, GDPR exposure, and a hard dependency for what should be an offline-friendly game.

**Sim approach:**

- **Pure TypeScript modules**, no framework coupling, fully unit-tested.
- Match engine for late knockout rounds: discrete-event simulation (minute-by-minute, ~90 ticks per match). Each tick is a probability roll against attribute deltas + form + tactics + opponent strength. Output a timeline of events; the UI replays it as a text feed.
- Season simulation: aggregate same model but at week granularity, lower fidelity, faster.
- **Libraries:** `prando` (seeded PRNG), `date-fns` (calendar), and that's about it. No need for `simple-statistics` or similar — basic normal-distribution sampling is fine and trivial to write.
- **No ML, no LLM.** Tempting but wrong for v1 — non-deterministic, costly, requires network, and the simulation gets *worse* (less predictable, harder to balance) not better.

### 5. Ads SDK — Google AdMob via `react-native-google-mobile-ads`, with AppLovin MAX as a future mediation layer

**HIGH confidence.**

**Recommendation:**

- **v1: AdMob direct** via `react-native-google-mobile-ads` (Invertase, currently 16.3.x).
- Use **interstitial ads between event sequences** (every N events or N minutes, gated by Remote Config so frequency is tunable post-launch).
- Use **rewarded ads** for: "skip injury recovery week", "boost next sponsor pitch by 10%", "see what your rival player did this week". Rewarded > interstitial for eCPM on game audiences.
- **No banner ads.** They eat UI real estate on a screen that is mostly text. Bad UX/value trade.

**Why AdMob over AppLovin MAX at v1:**

- Easier integration, one dashboard, Google account you already have.
- Strong demand globally, strong native ad demand (irrelevant here but indicates ecosystem health).
- MAX delivers higher rewarded eCPMs but requires mediation setup, configuration of multiple networks, and operational overhead that pays off at scale, not at launch.

**Migration plan:** once DAU exceeds ~10k, evaluate AppLovin MAX as the mediation layer (it can include AdMob as a network). 25–40% higher rewarded eCPM on gaming traffic is the documented uplift. The `react-native-applovin-max` package (v9+ supports New Architecture) is mature.

**Avoid:** Unity Ads, ironSource as v1 primary — both are fine, but neither beats AdMob's setup simplicity or MAX's eCPM ceiling. ironSource was acquired by Unity, future direction is uncertain.

### 6. IAP — RevenueCat (`react-native-purchases`)

**HIGH confidence.**

For a single one-time ad-removal IAP, native StoreKit / Play Billing via `expo-iap` would technically suffice. **But RevenueCat is still the right call** because:

- Cross-platform entitlement sync out of the box (player buys on Android → restores on iOS reinstall if same account).
- Receipt validation is hosted (you don't run a backend).
- Free tier covers up to $2,500/mo revenue → effectively free until you're profitable.
- Future-proofs against ever adding a subscription (e.g., "Premium Pass" for content packs) without rewriting the IAP layer.
- Sandbox/test mode and refund handling are vastly less painful.

The 1% take above the free tier is cheap insurance for what would otherwise be the project's most fragile native integration.

### 7. Crash reporting — Sentry, NOT Firebase Crashlytics

**HIGH confidence.**

Sentry wins decisively for React Native:

- **Source map support** — Crashlytics shows minified stacks for JS errors. Sentry shows the real line of `events/career/contract_negotiation.ts`. This is non-negotiable for debugging a content-heavy game.
- Auto-instrumentation for React Native (Crashlytics has none for JS).
- Performance tracing + breadcrumbs.
- Generous free tier (5k errors/mo) for indie/solo dev.

**Caveat:** Crashlytics catches some pure native crashes Sentry misses. If pure-native crashes become a problem, add Firebase Crashlytics *alongside* Sentry — but Sentry is primary.

### 8. Remote config — Firebase Remote Config

**HIGH confidence.**

Required for live ops on an F2P game. Tune without shipping a new build:

- Ad frequency caps (interstitial cadence, rewarded availability).
- Event weights and probabilities (post-launch balancing).
- Paywall copy / IAP price-point experiments.
- Feature flags for gradual rollout of new tournaments/leagues.

`@react-native-firebase/remote-config` (v22.x) is the standard, integrates cleanly with PostHog/Analytics for experiment readout. No realistic alternative — Expo's `ConfigPlugin` doesn't replace this, and rolling your own remote-config service is a waste.

### 9. Analytics — PostHog (primary), Firebase Analytics (secondary, automatic via Firebase setup)

**HIGH confidence on PostHog over Amplitude/Mixpanel for indie F2P.**

- **1M events/month free**, no MTU caps. A game with many short sessions logs lots of events; PostHog's event-based pricing scales with engagement rather than penalizing it.
- Funnels, retention curves, session replay (mobile), feature flags, A/B experiments — all in one tool.
- Self-hostable if data residency ever becomes an issue.
- React Native SDK (`posthog-react-native`) is mature.

**Why not Amplitude:** MTU pricing punishes high-DAU games; free tier caps at 10k MTU.
**Why not Mixpanel:** comparable to PostHog on free tier but no feature flags / experiments in the same tool; you'd end up paying for two products.
**Firebase Analytics** comes for free when you use Firebase for Remote Config — keep it on, but don't make it your primary analytics surface (its UI is comparatively painful for product analysis).

### 10. Build / CI / release pipeline

**HIGH confidence.**

```
Developer push to main / tag
   ↓
GitHub Actions
   ├─→ lint, typecheck, jest, content-validation (Zod schemas)
   └─→ on git tag v*  →  eas build --platform all --profile production
                          ↓
                    EAS cloud builders
                          ↓
                eas submit --platform all
                          ↓
            App Store Connect + Play Console
```

For non-native changes (text, balance, event tweaks, UI tuning):
```
eas update --branch production --message "Tuning interstitial cadence + 4 new events"
   → ships in ~5 minutes, no store review
```

**No Fastlane.** EAS Submit + Build cover its responsibilities at far lower setup cost. **No Bitrise / Codemagic** — EAS is integrated and cheaper at the relevant scale.

### 11. Localization — i18next + expo-localization, structured for Spanish in v1.1

**HIGH confidence.**

Already covered above. The discipline that matters: **never inline a player-visible string in TypeScript.** Always `t('events.affair.caught.headline')`. Set up the lint rule that forbids string literals in JSX text nodes from day 1. The cost to add Spanish later is a translation contract, not a refactor.

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|---|---|---|
| Expo (managed + prebuild) | Bare React Native CLI | Only if you need a native module Expo's prebuild can't config-plugin (rare in 2026). |
| Expo (managed + prebuild) | Flutter | If team is already Dart-fluent or if you find ad/IAP/analytics gaps. Likely not. |
| Zustand | Redux Toolkit | If team grows past ~5 engineers needing strict patterns and time-travel debug. |
| Zustand | Jotai | If state were highly granular / formula-driven (it isn't — it's one big career tree). |
| MMKV (key-value) + SQLite (relational) | WatermelonDB | If career history grows past ~100k rows AND becomes the bottleneck. SQLite is fine for v1. |
| AdMob | AppLovin MAX | When DAU > 10k and you want the documented rewarded-eCPM uplift; integrate as mediation layer. |
| RevenueCat | expo-iap (direct StoreKit/Play Billing) | If you commit to a *single* one-shot IAP forever, never add subscriptions, and don't care about cross-platform restore parity. Not worth the savings. |
| Sentry | Firebase Crashlytics | Only as a *secondary* native-crash net alongside Sentry. Never as primary. |
| PostHog | Mixpanel | If product team is non-technical and prefers Mixpanel's UI; willingness to pay extra for experimentation. |
| Hand-authored JSON content | Ink (Inkle) | Once event writing volume justifies a dedicated authoring tool — likely Phase 3+, possibly never. |
| EAS Build/Submit | Fastlane + GitHub Actions self-host | If you outgrow EAS Production tier ($199/mo) AND have someone who genuinely wants to babysit Fastlane. Unlikely to be net positive. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|---|---|---|
| **Unity / Unreal / Godot** | Game engines optimized for graphics rendering — pure overhead for a menu-driven life-sim. Heavy binaries, slow builds, harder hiring, complex monetization SDK integration. | React Native + Expo. |
| **Ionic / Capacitor / Cordova (WebView-based)** | WebView text + scroll performance on low-end Android is the worst case for this exact game. Touch latency, jank, weird font rendering. | React Native. |
| **AsyncStorage** for hot-path reads | Async, slow, sometimes corrupts under load on Android, blocked the JS thread historically. | react-native-mmkv. |
| **Redux + redux-saga + reselect** boilerplate | Solving problems FootballLegend doesn't have at v1. Adds ~15KB + cognitive overhead. | Zustand. |
| **Moment.js** | Deprecated, huge bundle, no tree-shake. | date-fns. |
| **`Math.random()`** anywhere in the sim | Non-seedable → unreproducible bugs → can't ship balance fixes confidently. | prando / seedrandom. |
| **Inline strings in JSX** | Locks you out of localization, painful refactor. | i18next `t()` from day one. |
| **`react-native-iap` (legacy)** for new projects | Superseded by `expo-iap` and outclassed by RevenueCat for cross-platform restore parity. | RevenueCat (`react-native-purchases`). |
| **Firebase Crashlytics as primary RN crash reporter** | No source-map support → unreadable JS stacks. | Sentry. |
| **Amplitude free tier** for a high-engagement game | 10k MTU cap is restrictive and MTU pricing punishes engagement. | PostHog. |
| **CodePush** (deprecated by Microsoft) | EOL. | EAS Update. |
| **Real club / league / player names at launch** | Licensing exposure is a release blocker. | Fictional rename layer compiled in for public builds, real-name data internal only. |
| **`react-native-async-storage` for save files larger than a few KB** | Slow, not transactional, blocks. | MMKV for small / SQLite for large. |
| **Expo Go for testing past Phase 1** | Cannot host AdMob / RevenueCat / Firebase native modules. | `expo-dev-client` development build. |
| **Expo SDK 56 (beta)** | Not yet stable as of 2026-05-19; SDK 55 is the production target. | Expo SDK 55. Re-evaluate SDK 56 once promoted to stable. |
| **The old (Legacy) React Native architecture** | Dropped in SDK 55, permanently disabled in RN 0.82. Any tutorial referencing it pre-2025 may be misleading. | New Architecture (default in RN 0.83 / SDK 55). |

---

## Stack Patterns by Variant

**If you're a true solo dev shipping fastest possible MVP:**
- Skip Firebase Remote Config at v1 (use hardcoded config); add at v1.1 once you have actual users to tune for.
- Skip PostHog at v1; rely on Sentry + AdMob's own reporting; add PostHog after first store release.
- Use only AdMob + RevenueCat for monetization; skip AppLovin MAX entirely until DAU justifies it.
- Skip Detox/Maestro; lean hard on Jest for sim/event tests.

**If you're a 2–3 person team with longer runway:**
- Adopt the full stack from day one. The marginal cost of integrating Sentry/PostHog/Remote Config early is hours; the cost of retrofitting them after launch when you're firefighting is days.
- Add Maestro for E2E covering critical paths (career start, save/load, IAP purchase, ad shown, retirement).
- Consider Ink for narrative authoring by Phase 3 if writing volume justifies it.

**If you later need server-side features (cloud save, social, leaderboards):**
- Add Firebase Auth + Firestore as the smallest viable backend (already in your stack via Remote Config).
- OR Supabase if you prefer Postgres + open source.
- Do NOT pre-architect for this — adding it later is straightforward; designing for it now adds friction the F2P single-player core doesn't need.

---

## Version Compatibility

| Package | Compatible With | Notes |
|---|---|---|
| `expo@~55.x` | `react-native@0.83.x`, `react@19.2.x` | Pin these as a triplet; do not mix-and-match. |
| `react-native-reanimated@4.x` | Requires New Architecture (default in RN 0.83), requires `react-native-worklets` separate install | v3 is unmaintained; do not start a new project on v3. |
| `react-native-mmkv@4.x` | Nitro Modules, New Architecture only | If a dep forces old arch, you can't use v4; SDK 55 forbids old arch anyway, so safe. |
| `@shopify/flash-list@2.x` | New Architecture, no native deps in v2 | Don't use v1 in a SDK 55+ project. |
| `react-native-google-mobile-ads@16.x` | New Architecture supported | Requires `expo-dev-client` for local testing — does NOT run in Expo Go. |
| `react-native-purchases@8.x` | New Architecture supported | Same: requires dev client. |
| `@sentry/react-native@6.x` | New Architecture supported | Source map upload requires Sentry CLI in EAS build hook. |
| `@react-native-firebase/*@22.x` | Requires `@react-native-firebase/app` peer | All Firebase modules must share the same major version. |
| `i18next@23.x` + `react-i18next@14.x` | Compatible with React 19.2 | Avoid v22 of i18next (older type defs). |
| `zod@4.x` | TS 5.6+ | v3 → v4 migration is non-trivial; if any other dep pins zod@3, evaluate carefully. |

---

## Confidence Assessment

| Layer | Confidence | Notes |
|---|---|---|
| Framework (Expo + RN 0.83) | **HIGH** | Verified against Expo changelog, RN release notes, SDK 55 announcement. |
| State + storage (Zustand + MMKV + SQLite) | **HIGH** | Standard pattern, mature libraries, all on New Architecture. |
| Save-game schema (Zod + versioning) | **HIGH** | Well-known pattern; failure mode is well-documented in life-sim postmortems. |
| Ads (AdMob primary, MAX future) | **HIGH** | Both SDKs mature on RN; cost/benefit clear at indie scale. |
| IAP (RevenueCat) | **HIGH** | Industry default for cross-platform RN IAP. |
| Analytics (PostHog) | **MEDIUM-HIGH** | Defensible choice; reasonable engineers can disagree (Mixpanel is comparable). |
| Crash reporting (Sentry) | **HIGH** | Source-map argument is decisive for RN. |
| Remote config (Firebase) | **HIGH** | No real alternative for indie scale. |
| Content authoring (JSON + Zod, defer Ink) | **MEDIUM** | This is the most opinionated call; no industry standard exists for BitLife-style content pipelines, so the recommendation reflects best ROI for a small team, not received wisdom. |
| Localization (i18next + expo-localization) | **HIGH** | Standard. |
| Sim engine (pure TS, seeded PRNG) | **HIGH** | Architectural call, not a library call; the only "library" recommendation is `prando` which is uncontroversial. |
| CI/CD (EAS + GitHub Actions) | **HIGH** | EAS is the default for Expo projects in 2026. |

---

## Sources

**Official / authoritative:**
- [Expo SDK 55 release notes](https://expo.dev/changelog/sdk-55) — confirms SDK 55 stable, RN 0.83, React 19.2, Hermes v1, legacy arch dropped, bytecode-diff updates.
- [React Native 0.83 release blog](https://reactnative.dev/blog/2025/12/10/react-native-0.83) — no breaking changes, React 19.2.
- [Expo pricing](https://expo.dev/pricing) — EAS tier details for indie.
- [Reanimated 4 stable announcement](https://swmansion.com/blog/reanimated-4-stable-release-the-future-of-react-native-animations-ba68210c3713/) — v4 New Arch only, worklets separate package.
- [FlashList v2 engineering blog](https://shopify.engineering/flashlist-v2) — JS-only, New Arch native, no estimates needed.
- [react-native-mmkv repo](https://github.com/mrousavy/react-native-mmkv) — v4.3.x, Nitro Modules, New Arch.
- [react-native-google-mobile-ads (Invertase)](https://github.com/invertase/react-native-google-mobile-ads) — v16.3.x current.
- [AppLovin MAX React Native](https://github.com/AppLovin/AppLovin-MAX-React-Native) — v9+ supports New Arch.
- [RevenueCat react-native-purchases](https://github.com/RevenueCat/react-native-purchases) — current stable.
- [Sentry for React Native](https://sentry.io/for/react-native/) — source-map and auto-instrument story.
- [Firebase Remote Config (rnfirebase)](https://rnfirebase.io/remote-config/usage) — RN integration.
- [Zod docs](https://zod.dev/) — schema validation.
- [Prando repo](https://github.com/zeh/prando) — seeded PRNG.

**Comparison / ecosystem (MEDIUM confidence, verified against multiple sources):**
- [State management in 2026 (Zustand vs Redux Toolkit vs Jotai)](https://teachmeidea.com/state-management-react-2026/)
- [PostHog vs Mixpanel vs Amplitude 2026 free-tier comparison](https://agentdeals.dev/analytics-free-tier-comparison-2026)
- [Sentry vs Firebase Crashlytics for React Native](https://sentry.io/from/crashlytics/)
- [RevenueCat vs expo-iap 2026](https://www.buildmvpfast.com/blog/expo-iap-vs-revenuecat-mvp-monetization-2026)
- [AdMob vs AppLovin MAX 2025 eCPM comparison](https://www.todayadtrend.com/blog/admob-vs-applovin)
- [op-sqlite vs expo-sqlite 2026 performance](https://vibe.forem.com/eira-wexford/best-sqlite-solutions-for-react-native-app-development-in-2026-3b5l)
- [Narrative tools (Ink vs Twine vs Yarn) for game writers](https://narrativeflow.dev/blog/twine-vs-yarn-spinner-vs-ink-vs-narrativeflow-which-branching-dialogue-tool-is-right-for-your-game/)
- [Expo prebuild vs bare vs managed (2026)](https://oneuptime.com/blog/post/2026-01-15-expo-managed-to-bare-workflow/view)
- [i18next + expo-localization 2026 guide](https://medium.com/@kgkrool/implementing-internationalization-in-expo-react-native-i18next-expo-localization-8ed810ad4455)
- [RN binary size optimization 2026](https://www.agilesoftlabs.com/blog/2026/03/react-native-performance-optimization)

---
*Stack research for: BitLife-style cross-platform mobile life-sim game (iOS + Android)*
*Researched: 2026-05-19*
