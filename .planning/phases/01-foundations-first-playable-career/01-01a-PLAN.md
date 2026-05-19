---
phase: 01-foundations-first-playable-career
plan: 01a
type: execute
wave: 1
depends_on: []
files_modified:
  - package.json
  - app.json
  - tsconfig.json
  - babel.config.js
  - jest.config.js
  - .eslintrc.js
  - .gitignore
  - tests/setup.ts
  - src/domain/rng/index.ts
  - src/persistence/saveStore.ts
  - src/persistence/mmkvSaveStore.ts
  - src/persistence/schema.ts
  - src/persistence/checksum.ts
  - src/persistence/migrations/index.ts
  - src/persistence/migrations/001_initial_noop.ts
  - src/persistence/hydrate.ts
  - src/stores/persistence.ts
  - src/stores/careerStore.ts
  - src/stores/uiStore.ts
  - src/content/contentProvider.ts
  - src/content/internal/realNames.json
  - src/content/public/fictionalNames.json
  - src/i18n/index.ts
  - src/i18n/locales/en/common.json
  - src/i18n/locales/en/ui.json
  - src/i18n/locales/en/events.json
  - src/i18n/locales/en/flavor.json
  - src/ui/theme/tokens.ts
  - tests/domain/rng.test.ts
  - tests/persistence/migration.test.ts
  - tests/persistence/saveStore.test.ts
  - tests/persistence/loadFailure.test.ts
  - tests/i18n/missingKeys.test.ts
  - tests/fixtures/golden-career-v1.json
autonomous: false
requirements:
  - INFRA-01
  - INFRA-02
  - INFRA-03
  - INFRA-04
user_setup: []
must_haves:
  truths:
    - "Project scaffolds to a runnable Expo SDK 55 + RN 0.83 + TypeScript strict project; `npx tsc --noEmit` and `npx eslint` both run clean against the trunk"
    - "ESLint `i18next/no-literal-string` (jsx-text-only) AND `eslint-plugin-boundaries` (domain-isolation) rules are active from the FIRST commit — before any UI code is written in 01-01b"
    - "Two `new Rng('same-seed')` instances produce byte-identical streams (base, match, world, flavor) over 1000 calls (golden test passes)"
    - "Rng exposes a snapshot/restore contract: `rng.snapshot()` returns `{seed, baseState}` and `Rng.fromSnapshot({seed, baseState})` reconstructs an identical stream position — this is the load-bearing seam for deterministic save-resume across matchdays"
    - "Save envelope written by the Phase-1 build parses against `SaveEnvelope` Zod schema; round-tripping write → read yields a payload that === the original (after JSON canonicalization) (D-15 Phase-1 storage is MMKV-only — active save + backup + RNG seed + settings; SQLite deferred)"
    - "When the active save is corrupt, hydrate() falls back to backup; when both fail it throws (caller in 01-01b routes to SaveUnreadable); when neither exists it returns {fresh:true}"
    - "Every i18n missing key resolves to the key text (returnNull:false, returnEmptyString:false) — never null/empty; the dual-name contentProvider routes between real (dev) and fictional (release) dictionaries by EXPO_PUBLIC_USE_REAL_NAMES"
  artifacts:
    - path: "package.json"
      provides: "Locked-version dependency manifest (Expo 55.0.25, RN 0.83.x, React 19.2, Zustand 5, MMKV 4.3.1 + Nitro 0.35.7, Zod 4.4.3, prando 6.0.1, i18next 26 + react-i18next 17 + expo-localization 55, react-navigation 7, jest 30 + jest-expo)"
      contains: "react-native-mmkv"
    - path: "src/persistence/schema.ts"
      provides: "Zod SaveEnvelope discriminated-union on schemaVersion + CURRENT_SCHEMA_VERSION + PlayerV1 with rawName regex + WorldStateV1 placeholder (tableState: z.unknown())"
      contains: "z.discriminatedUnion"
    - path: "src/persistence/migrations/001_initial_noop.ts"
      provides: "The required no-op migration (INFRA-01) — from:1, to:1, run: identity"
      contains: "migration001NoOp"
    - path: "src/persistence/mmkvSaveStore.ts"
      provides: "MmkvSaveStore implements SaveStore (read/write/readBackup/writeBackup/rotateBackup/clear) with checksum-stamped envelope"
      contains: "implements SaveStore"
    - path: "src/persistence/saveStore.ts"
      provides: "SaveStore interface (CD-07: Phase-7 cloud-sync wrapper decorates this)"
      contains: "interface SaveStore"
    - path: "src/domain/rng/index.ts"
      provides: "Rng class wrapping prando with named streams (match, world, flavor) + snapshot()/fromSnapshot() resume contract"
      contains: "fromSnapshot"
    - path: "src/content/contentProvider.ts"
      provides: "displayName(id) selecting between realNames.json and fictionalNames.json by EXPO_PUBLIC_USE_REAL_NAMES"
      contains: "EXPO_PUBLIC_USE_REAL_NAMES"
    - path: ".eslintrc.js"
      provides: "eslint-plugin-i18next no-literal-string (jsx-text-only) + eslint-plugin-boundaries (domain isolation)"
      contains: "boundaries/element-types"
    - path: "src/i18n/index.ts"
      provides: "i18next.init with 4 namespaces, returnNull:false, returnEmptyString:false, fallbackLng:'en'"
      contains: "initReactI18next"
    - path: "src/stores/careerStore.ts"
      provides: "Zustand-persist career store with playerDraft slice + rngSeed + rngState:{seed,baseState} persisted after each tick + debounced MMKV adapter"
      contains: "rngState"
    - path: "tests/domain/rng.test.ts"
      provides: "INFRA-02 same-seed-same-stream + named-stream independence + snapshot/fromSnapshot round-trip assertions"
      contains: "fromSnapshot"
  key_links:
    - from: "src/persistence/hydrate.ts"
      to: "src/persistence/saveStore.ts"
      via: "MmkvSaveStore.read() with backup fallback then runMigrations + SaveEnvelope.parse"
      pattern: "SaveEnvelope\\.parse"
    - from: "src/stores/careerStore.ts"
      to: "src/stores/persistence.ts"
      via: "Zustand persist middleware + mmkvZustandStorage adapter (debounced ~1s wrapper around setState)"
      pattern: "mmkvZustandStorage"
    - from: "src/content/contentProvider.ts"
      to: "src/content/{internal,public}"
      via: "Static JSON import gated by EXPO_PUBLIC_USE_REAL_NAMES at build time"
      pattern: "process\\.env\\.EXPO_PUBLIC_USE_REAL_NAMES"
---

<objective>
Bootstrap the FootballLegend project from an empty directory into a buildable Expo SDK 55 + RN 0.83 trunk and establish the four non-UI Phase-1 architectural invariants that PITFALLS.md flags as 10× more expensive to retrofit: the Zod schema-versioned save envelope (INFRA-01), the seeded prando RNG with named streams + resume contract (INFRA-02), i18next discipline with the `no-literal-string` lint (INFRA-03), and the ID-only dual-name `contentProvider` (INFRA-04). This is the first half of the original Walking Skeleton (split per checker scope-sanity blocker) — it produces no rendered UI yet; 01-01b adds the boot path, primitives, Origin screen, and EAS dev-client.

Purpose: this plan is the foundation everything hangs off. The `SaveStore` interface locks the CD-07 cloud-sync seam; the boundaries-lint rule and i18n-lint rule must be active before ANY code under `src/domain/` or `src/ui/` is written (01-01b, 01-03, 01-04) so cross-layer leaks are blocked at PR time. The Rng `snapshot()`/`fromSnapshot()` resume contract is locked HERE so the season loop (01-04a) and the save-round-trip determinism test (01-05) can rely on it without re-litigating the API.

Output: a runnable Expo SDK 55 + RN 0.83 project scaffold with TypeScript strict mode, ESLint config that fails on raw JSX text + domain-purity violations, Jest config that runs unit + integration + golden tests, and the `Rng`/`SaveEnvelope`/`MmkvSaveStore`/`contentProvider`/`i18n`/theme-tokens core with full test coverage.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/REQUIREMENTS.md
@.planning/ROADMAP.md
@.planning/STATE.md
@.planning/phases/01-foundations-first-playable-career/01-CONTEXT.md
@.planning/phases/01-foundations-first-playable-career/01-RESEARCH.md
@.planning/phases/01-foundations-first-playable-career/01-PATTERNS.md
@.planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md
@.planning/phases/01-foundations-first-playable-career/01-VALIDATION.md
@.planning/phases/01-foundations-first-playable-career/01-SKELETON.md
@CLAUDE.md

<interfaces>
<!-- Canonical pattern source locations the executor MUST copy verbatim or near-verbatim. -->
- Seeded RNG named streams: `01-RESEARCH.md` §"Code Examples → Seeded RNG + named streams" L1093-1113 and `01-PATTERNS.md` L207-229
- Zod save envelope schema: `01-RESEARCH.md` §"Pattern 3" L538-577 and `01-PATTERNS.md` L239-298
- Migration runner: `01-RESEARCH.md` §"Pattern 3" L581-597 and `01-PATTERNS.md` L304-353
- SaveStore interface + MMKV impl: `01-RESEARCH.md` §"Pattern 6" L659-697 and `01-PATTERNS.md` L357-416
- Zustand+MMKV persist adapter (inline, no third-party): `01-RESEARCH.md` L1121-1132 and `01-PATTERNS.md` L420-459
- ID-only content + dual-name flag: `01-RESEARCH.md` §"Pattern 4" L599-626 and `01-PATTERNS.md` L464-505
- i18next setup with 4 namespaces: `01-RESEARCH.md` §"Pattern 7" L704-722 and `01-PATTERNS.md` L509-538
- ESLint config (boundaries + i18next plugins): `01-RESEARCH.md` §"Pattern 7" L737-762 and `01-PATTERNS.md` L941-970
- UI tokens: `01-UI-SPEC.md` §"Spacing/Typography/Color" L34-117 and `01-PATTERNS.md` L1025-1071
- Player name regex (Security V5): `01-RESEARCH.md` §"Security Domain" L1434

This is Wave 1, the genesis plan — imports nothing from prior plans.
</interfaces>
</context>

<tasks>

<task type="auto">
  <name>Task 1: Scaffold Expo SDK 55 + TypeScript template, install Phase-1 dependencies in the locked order, generate native projects via prebuild, write the root config files (tsconfig, babel, jest, .eslintrc, .gitignore, app.json, tests/setup.ts)</name>
  <files>
    package.json
    app.json
    tsconfig.json
    babel.config.js
    jest.config.js
    .eslintrc.js
    .gitignore
    tests/setup.ts
  </files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md (§"Standard Stack" L139-171 — locked package versions; §"Installation Order" L200-237; §"Package Legitimacy Audit" L243-280; §"Pattern 7 ESLint config" L737-762; §"Validation Architecture" L1336-1343; §"Environment Availability" L1306-1326)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md (§"Config & Bootstrap" L20-33; §".eslintrc.js" L939-970)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md (§"Recommended Project Structure" L372-464)
    CLAUDE.md (Technology Stack TL;DR + Recommended Stack table + Version Compatibility table)
  </read_first>
  <action>
    Bootstrap `npx create-expo-app@4.0.0 FootballLegend --template blank-typescript@sdk-55` in the project root (resolves Expo 55.0.25 + RN 0.83.x + React 19.2). Move generated files up one level if the tool nests them (files belong at `C:\dev\projects\FootballLegend` root, not under a `FootballLegend/` sub-directory). Install the Phase-1 deps in the exact order specified in RESEARCH.md §"Installation Order" L200-237: (a) `npx expo install zustand react-native-mmkv react-native-nitro-modules zod`, (b) `npm install prando`, (c) `npx expo install @react-navigation/native @react-navigation/native-stack react-native-screens react-native-safe-area-context`, (d) `npx expo install expo-localization expo-crypto`, (e) `npm install i18next react-i18next date-fns lucide-react-native`, (f) `npx expo install expo-dev-client react-native-svg`, (g) `npm install --save-dev jest jest-expo @testing-library/react-native @testing-library/jest-native @types/jest eslint eslint-config-expo eslint-plugin-i18next eslint-plugin-boundaries`. Pin versions exactly per RESEARCH.md `Standard Stack` table — `expo@~55.0.25`, `react-native-mmkv@^4.3.1`, `react-native-nitro-modules@^0.35.7`, `zod@^4.4.3`, `prando@^6.0.1`, `zustand@^5.0.13`, `i18next@^26.2.0`, `react-i18next@^17.0.8`, `expo-localization@~55.0.15`, `date-fns@^4.2.1`, `@react-navigation/native@^7.2.4`, `jest@^30.4.2`, `eslint-plugin-i18next@^6.1.4`, `eslint-plugin-boundaries@^6.0.2`. This task installs every Phase-1 dep — `expo-crypto` (save checksum) and `react-native-svg` (lucide peer) included. Do NOT install `zustand-mmkv-storage` (REMOVED per RESEARCH.md L274 — single-maintainer slop) — use the inline adapter in Task 3. Do NOT install AdMob/RevenueCat/Sentry/PostHog/Firebase/FlashList/Reanimated/expo-sqlite — Phase-7/4 per CONTEXT.md. Add `tsconfig.json` extending `expo/tsconfig.base` with strict mode + `paths: { "@/*": ["src/*"] }`. Add `babel.config.js` using `babel-preset-expo` + `babel-plugin-module-resolver` with the `@/` alias matching tsconfig paths. Add `jest.config.js` using `jest-expo` preset, `setupFilesAfterEach: ['<rootDir>/tests/setup.ts']`, `testPathIgnorePatterns: ['/node_modules/','/android/','/ios/']`, `moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' }`. CRITICAL — do NOT set `roots` or `testMatch` in jest.config.js: leaving them at the jest-expo defaults means ALL `**/*.test.ts(x)` under the repo (including 01-05's `tests/domain/career.golden.test.ts` and `tests/integration/saveRoundTripDeterminism.test.ts`) are collected by the default glob, so Plan 02's ci.yml `npm test` step covers them with no per-plan CI edits. Add `.eslintrc.js` from PATTERNS.md L944-967 verbatim (`expo` extends + `i18next` plugin with `no-literal-string` in `jsx-text-only` mode + `boundaries` plugin with domain-isolation rule). Add `.gitignore` extending Expo defaults with `src/content/internal/**`, `.env*` (except `.env.example`), `coverage/`, `*.log`, `*.csv`, `.expo/`, `dist/`, `android/`, `ios/`. Add `app.json`: `name: "FootballLegend"`, `slug: "footballlegend"`, `version: "0.1.0"`, `orientation: "portrait"`, `userInterfaceStyle: "dark"`, `newArchEnabled: true`, `jsEngine: "hermes"`, `ios.bundleIdentifier: "com.footballlegend.app"`, `android.package: "com.footballlegend.app"`, `android.versionCode: 1`, `ios.buildNumber: "1"`, `plugins: ["expo-dev-client", "expo-localization", "expo-crypto"]`. Add `tests/setup.ts` importing `@testing-library/jest-native/extend-expect` and mocking `react-native-mmkv` via an in-memory Map-backed class so domain/persistence tests run without RN native bindings. Run `npx expo prebuild --clean` to generate `android/` + `ios/`. The Phase-1 lint rules apply to `src/**` only — `.eslintrc.js` `ignorePatterns` includes `node_modules/`, `android/`, `ios/`, `coverage/`, `dist/`, `.expo/`. Create empty test subdirs `tests/{domain,persistence,i18n,integration,ui,fixtures}/` via mkdir.
  </action>
  <verify>
    <automated>npm install --no-audit --no-fund &amp;&amp; npx tsc --noEmit &amp;&amp; npx eslint --print-config App.tsx | grep -q "no-literal-string" &amp;&amp; npx eslint --print-config src/domain/rng/index.ts 2&gt;/dev/null | grep -q "boundaries"</automated>
  </verify>
  <acceptance_criteria>
    - `package.json` declares the exact versions in RESEARCH.md §"Standard Stack" L139-171 (assert `node -p "require('./package.json').dependencies.expo"` starts with `~55.0.25` and similar for mmkv@4.3.x, zod@4.4.x, prando@6.0.x, i18next@26.x, zustand@5.x)
    - `app.json` `expo.newArchEnabled === true` and `expo.jsEngine === "hermes"`
    - `tsconfig.json` extends `expo/tsconfig.base`, `strict: true`, `paths["@/*"] === ["src/*"]`
    - `.eslintrc.js` configures `i18next/no-literal-string` with `{ mode: 'jsx-text-only' }` AND `boundaries/element-types` disallowing domain→ui/stores/persistence/react/react-native/react-native-mmkv (assert `grep -E "jsx-text-only|element-types" .eslintrc.js` finds both)
    - `.gitignore` contains `src/content/internal/` on its own line (assert `grep -v '^#' .gitignore | grep -c "src/content/internal"` >= 1)
    - `jest.config.js` uses `preset: 'jest-expo'` and `moduleNameMapper["^@/(.*)$"] === "<rootDir>/src/$1"`, and sets NO `roots`/`testMatch` keys (assert `node -p "const c=require('./jest.config.js'); !c.roots && !c.testMatch"` outputs `true`)
    - `tests/setup.ts` imports `@testing-library/jest-native/extend-expect`
    - `npx tsc --noEmit` exits 0
    - `npx expo prebuild --clean --no-install` regenerates `android/` and `ios/`
    - `npm ls --depth=0 react-native-google-mobile-ads react-native-purchases @sentry/react-native @react-native-firebase/app posthog-react-native @shopify/flash-list react-native-reanimated expo-sqlite 2>&1 | grep -c "ERR\|(empty)"` >= 7 (Phase-1 forbids these per CONTEXT.md)
  </acceptance_criteria>
  <done>Project scaffold runs, all locked deps installed, ESLint config has the two enforcement rules active, prebuild generates native projects, Phase-7/4-deferred deps confirmed absent.</done>
</task>

<task type="checkpoint:human-verify" gate="blocking-human">
  <name>Task 2 — Checkpoint: Verify package legitimacy gate per RESEARCH.md §"Package Legitimacy Audit" L243-280 (slopcheck unavailable on Windows shell — all packages tagged [ASSUMED])</name>
  <files>(none — verification only)</files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Package Legitimacy Audit" L243-280
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md L137 "slopcheck was not available at research time ... planner MUST gate each install behind a checkpoint:human-verify task"
    package.json (just produced by Task 1)
    package-lock.json (just produced by Task 1)
  </read_first>
  <what-built>
    Task 1 installed every Phase-1 npm dependency. Because slopcheck is not installed on this Windows shell, RESEARCH.md L137 requires a `checkpoint:human-verify` gate BEFORE the project goes further. The audit table in RESEARCH.md §"Package Legitimacy Audit" already triaged each package as `[ASSUMED]`.
  </what-built>
  <how-to-verify>
    For each package in `package.json` `dependencies` + `devDependencies`, the user manually confirms or spot-checks:
    1. Open https://www.npmjs.com/package/[package-name] for higher-risk ones first: `react-native-mmkv`, `react-native-nitro-modules`, `prando`, `eslint-plugin-i18next`, `eslint-plugin-boundaries`, `lucide-react-native`.
    2. Confirm published age > 6 months, weekly downloads > 5k (1k acceptable for well-known maintainers), source repo linked.
    3. Confirm the repo link in `package.json` matches the audit row in RESEARCH.md.
    4. If slopcheck has since been installed, run `slopcheck check $(node -p "Object.keys({...require('./package.json').dependencies, ...require('./package.json').devDependencies}).join(' ')")` and report `[SLOP]`/`[SUS]` results.
    5. Confirm `package-lock.json` is committed (NOT gitignored).
    6. Confirm `zustand-mmkv-storage` is ABSENT (`npm ls zustand-mmkv-storage` errors with "empty") — RESEARCH.md L274.
    7. CRITICAL: confirm none of these Phase-7/4 packages are installed: `react-native-google-mobile-ads`, `react-native-purchases`, `@sentry/react-native`, `@react-native-firebase/*`, `posthog-react-native`, `@shopify/flash-list`, `react-native-reanimated`, `expo-sqlite`.
  </how-to-verify>
  <resume-signal>Type "approved" if all packages verified clean, OR describe any [SUS] / [SLOP] findings + the package name. If [SUS], do NOT proceed — return to scope review.</resume-signal>
</task>

<task type="auto">
  <name>Task 3: Implement Zod save schema + envelope + migration framework + checksum + SaveStore interface + MMKV impl + Zustand stores + debounced adapter — the persistence + state-storage trunk (INFRA-01)</name>
  <files>
    src/persistence/schema.ts
    src/persistence/checksum.ts
    src/persistence/migrations/index.ts
    src/persistence/migrations/001_initial_noop.ts
    src/persistence/saveStore.ts
    src/persistence/mmkvSaveStore.ts
    src/persistence/hydrate.ts
    src/stores/persistence.ts
    src/stores/careerStore.ts
    src/stores/uiStore.ts
    tests/persistence/migration.test.ts
    tests/persistence/saveStore.test.ts
    tests/persistence/loadFailure.test.ts
    tests/fixtures/golden-career-v1.json
  </files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Pattern 3 Schema-Versioned Save" L531-597
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Pattern 6 SaveStore Interface" L653-697
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Code Examples → Zustand persist with MMKV adapter" L1119-1132
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Security Domain" L1416-1437
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L235-353 (verbatim schema + migration patterns)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L357-459 (SaveStore + MMKV + Zustand adapter verbatim)
    .planning/phases/01-foundations-first-playable-career/01-VALIDATION.md L57-70 (Wave-0 test files)
    .planning/phases/01-foundations-first-playable-career/01-CONTEXT.md D-13 (debounce ~1s), D-14 (one active + one rotating backup), D-15 (MMKV only), D-16 (load-failure path)
  </read_first>
  <action>
    Implement the persistence trunk in three sub-layers.

    **COMMIT DISCIPLINE (context-exhaustion safety):** This task spans four lettered Layers (A–D) across ~13 files. The executor MUST run a git commit after EACH lettered Layer completes and type-checks (`npx tsc --noEmit` passing for the files written so far), using messages like `feat(01-01a): persistence Layer A — schema + migrations + checksum`. This guarantees that if context is exhausted mid-task, the work already done lands on a clean, type-checking checkpoint and the resumed run picks up at the next Layer rather than re-deriving everything. Do NOT batch all four Layers into a single end-of-task commit.

    **Layer A — Schemas + migration framework (`src/persistence/`):** Write `schema.ts` exactly per PATTERNS.md L239-298 — `CURRENT_SCHEMA_VERSION = 1`, `PlayerV1` Zod object (with `age: z.literal(17)` per D-04, `positionId: z.enum(['GK','CB','LB','RB','CDM','CM','CAM','LW','RW','ST'])` per CD-02, `specialty` enum per D-06, `attributes.subStats: z.record(z.string(), z.number().int().min(1).max(99))` — Plan 01-03a will tighten to the exact 28-key shape, Phase-1 starts permissive), `SaveEnvelopeV1` discriminated on `schemaVersion: z.literal(1)`, export `SaveEnvelope = z.discriminatedUnion('schemaVersion', [SaveEnvelopeV1])`. Also export `RawPlayerName = z.string().regex(/^[\p{L}\p{N} '\-.]+$/u).min(1).max(40)` per RESEARCH.md L1434. Player draft fields live in a separate `PlayerDraftV1` schema with optional fields — drafts persist via Zustand+MMKV directly (`careerStore` slice), NOT through the SaveEnvelope path. Add `WorldStateV1` Zod placeholder (01-04a expands): `{ leagueId: z.literal('NL1'), clubs: z.array(z.string()), tableState: z.unknown() }`. Add `rngState: z.object({ seed: z.number(), baseState: z.number() })` to the envelope payload schema so deterministic resume is part of the persisted shape (matches Task 4's snapshot contract). **Commit Layer A.**

    Write `checksum.ts` using `expo-crypto`'s `digestStringAsync(CryptoDigestAlgorithm.SHA256, canonicalize(payload))` where `canonicalize` is a synchronous JSON serializer that sorts object keys recursively (write inline, ~15 lines). Export `computeChecksum(payload: unknown): Promise<string>` AND export `canonicalize(obj): string` (01-05's golden test reuses it). `MmkvSaveStore.write/writeBackup` await it. (Part of Layer A — include in the Layer A commit.)

    Write `migrations/index.ts` verbatim per PATTERNS.md L308-332 — `Migration<From,To>` interface, `migrations` array, `runMigrations` while-loop. Write `migrations/001_initial_noop.ts` verbatim per PATTERNS.md L342-353 — `{ from: 1, to: 1, run: (p) => p }` (the no-op required by INFRA-01). (Part of Layer A — include in the Layer A commit.)

    **Layer B — SaveStore interface + MMKV impl:** Write `saveStore.ts` exactly per PATTERNS.md L362-371 — the `SaveStore` interface (`read/write/readBackup/writeBackup/rotateBackup/clear`), the CD-07 cloud-sync seam. Write `mmkvSaveStore.ts` exactly per PATTERNS.md L374-414 — `MmkvSaveStore implements SaveStore` with `K_ACTIVE = 'save.active'`, `K_BACKUP = 'save.backup'`; write produces `{schemaVersion:1, checksum, payload}` via `await computeChecksum(payload)`. Singleton `mmkv = new MMKV({ id: 'football-legend-save' })` at module scope. Wire `rotateBackup` to copy active → backup (callsites land in 01-04a). Write `hydrate.ts` per PATTERNS.md L1206-1217 + RESEARCH.md L494-502: `try { read; if (!parsed) return {fresh:true}; validate; runMigrations; } catch { try backup; if backup fails → throw }`. Throw propagates to App.tsx's `setHydration('failed')` (01-01b). **Commit Layer B.**

    **Layer C — Zustand stores + MMKV adapter + debounce:** Write `src/stores/persistence.ts` verbatim per PATTERNS.md L425-435 — inline `mmkvZustandStorage: StateStorage` over a SECOND MMKV instance `id: 'football-legend-zustand'`. Write `src/stores/careerStore.ts` as a Zustand-persist store covering: `playerDraft` (optional partial), `player`, `world` (placeholder), `currentDate: {season:1, week:0}`, `rngSeed: string`, `rngState: {seed:number, baseState:number}` (persisted after EACH tick for deterministic resume — see Task 4), plus actions `setDraftCountry(id)`, `setDraftPosition(id)`, `setDraftSpecialty(s)`, `setDraftClub(id)`, `setDraftName(name)`, `commitDraft()`, `advanceMatchday()` (01-04a wires; stub returns state unchanged for skeleton), `setRngState({seed,baseState})`, `rehydrateFromPayload(payload)` (sets player+world+currentDate+rngSeed+rngState from migrated payload), `clearAll()`. Wrap with `persist({ name: 'career', storage: createJSONStorage(() => mmkvZustandStorage) })`. **Debounce (D-13, ~1s):** wrap `mmkvZustandStorage.setItem` in a 1000ms trailing-debounce with `clearTimeout` per key to coalesce; add a `flush()` method that runs all pending writes immediately — called from `commitDraft`/`advanceMatchday` and from `AppState` background (01-01b). Write `src/stores/uiStore.ts` as a Zustand store with NO persist — `{ isContractModalOpen, focusedScreen, retryCount }` per PATTERNS.md L458. **Commit Layer C.**

    **Layer D — Tests (Wave-0 gaps per VALIDATION.md L57-70):** Write `tests/persistence/migration.test.ts` per PATTERNS.md L1163-1190 — (1) `migrations.length >= 1`, (2) v1 fixture migrates + Zod-validates without throwing, (3) `runMigrations({schemaVersion:99,...},1)` throws `/newer app version/`. Write `tests/persistence/saveStore.test.ts` — write→read returns `{schemaVersion:1, checksum, payload}`; checksum matches `await computeChecksum(payload)`; second write overwrites K_ACTIVE not K_BACKUP; `rotateBackup()` copies active→backup; `clear()` removes both. Write `tests/persistence/loadFailure.test.ts` — (1) corrupt K_ACTIVE → falls back to valid K_BACKUP, (2) both corrupt → throws, (3) both missing → `{fresh:true}`. Write `tests/fixtures/golden-career-v1.json` — a hand-crafted v1 envelope with minimal valid `PlayerV1` (named `"Test Player"`, age 17, position `"ST"`, 6 face values 65, subStats record with 28 keys at 65, specialty `"Finisher"`, contract `{clubId:"club.eredivisie.AJX", yearsRemaining:2, weeklyWage:1000}`), `rngSeed:"fixture-seed-001"`, `rngState:{seed:..., baseState:...}`, `world:{leagueId:"NL1", clubs:["club.eredivisie.AJX"], tableState:{}}`, `careerLog:[]`, `currentDate:{season:1,week:0}`, checksum computed against canonicalized payload (pin after one local run or compute in `beforeAll`). **CRITICAL — this fixture is a forward-compat anchor:** 01-04a's WorldStateV1 schema expansion must keep `tableState: z.unknown().optional()` so THIS fixture still validates against the expanded schema (acceptance test added in 01-04a Task 1 §H). **Commit Layer D.**

    **Boundaries lint contract:** Files under `src/persistence/` and `src/stores/` MAY import `react-native-mmkv`, `zustand`, `zod`, `expo-crypto`, but NOT `react`, `react-native`, or `src/ui/*`. If RESEARCH.md L744-761's rule needs extending, add `{from:'persistence', disallow:['ui']}` and `{from:'stores', disallow:['ui']}`. Do NOT block `stores` from importing `persistence` (intended direction).
  </action>
  <verify>
    <automated>npx tsc --noEmit &amp;&amp; npx eslint src/persistence src/stores --max-warnings 0 &amp;&amp; npx jest tests/persistence --bail --silent</automated>
  </verify>
  <acceptance_criteria>
    - `src/persistence/schema.ts` exports `SaveEnvelope` as `z.discriminatedUnion` (assert `grep -c "z\.discriminatedUnion" src/persistence/schema.ts` >= 1)
    - `src/persistence/schema.ts` exports `CURRENT_SCHEMA_VERSION = 1` and an `rngState` schema (assert `grep -E "CURRENT_SCHEMA_VERSION\s*=\s*1" src/persistence/schema.ts` AND `grep -c "rngState" src/persistence/schema.ts` >= 1)
    - `tests/persistence/migration.test.ts` passes
    - `tests/persistence/saveStore.test.ts` passes — write→read round-trip + checksum correct
    - `tests/persistence/loadFailure.test.ts` passes — three D-16 cases green
    - `src/persistence/mmkvSaveStore.ts` implements all six SaveStore methods (assert `grep -cE "async (read|write|readBackup|writeBackup|rotateBackup|clear)\\(" src/persistence/mmkvSaveStore.ts` >= 6)
    - `src/stores/persistence.ts` uses `MMKV({id:'football-legend-zustand'})` (assert `grep -E "id:\s*'football-legend-zustand'" src/stores/persistence.ts`)
    - `src/stores/uiStore.ts` does NOT import `persist` (assert `grep -v 'persist' src/stores/uiStore.ts` shows no persist import)
    - `src/stores/careerStore.ts` exposes `rngState`, `setRngState`, and `flush` wired into `commitDraft` (assert `grep -c "rngState" src/stores/careerStore.ts` >= 1 AND `grep -c "flush" src/stores/careerStore.ts` >= 1)
    - `tests/fixtures/golden-career-v1.json` parses with top-level keys `schemaVersion`, `checksum`, `payload`
    - `npx tsc --noEmit` exits 0 AND `npx eslint src/persistence src/stores` exits 0
    - At least one git commit was made per lettered Layer (A–D) — context-exhaustion safety (assert via `git log --oneline` showing Layer A/B/C/D commits for 01-01a Task 3)
  </acceptance_criteria>
  <done>Persistence trunk complete: Zod schema parses+validates, migration framework registers the no-op, MmkvSaveStore round-trips with checksum, D-16 backup-then-error path tested, careerStore (with rngState resume slot) + uiStore persist via the debounced MMKV adapter, golden fixture committed as the forward-compat anchor. Per-Layer commits made for context-exhaustion safety.</done>
</task>

<task type="auto">
  <name>Task 4: Implement seeded RNG with named streams + snapshot/fromSnapshot RESUME CONTRACT (INFRA-02), i18n setup with 4 namespaces (INFRA-03), dual-name contentProvider (INFRA-04), tokenized theme</name>
  <files>
    src/domain/rng/index.ts
    src/i18n/index.ts
    src/i18n/locales/en/common.json
    src/i18n/locales/en/ui.json
    src/i18n/locales/en/events.json
    src/i18n/locales/en/flavor.json
    src/content/contentProvider.ts
    src/content/internal/realNames.json
    src/content/public/fictionalNames.json
    src/ui/theme/tokens.ts
    tests/domain/rng.test.ts
    tests/i18n/missingKeys.test.ts
  </files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Code Examples → Seeded RNG" L1093-1113
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Pattern 7 i18n Discipline" L699-722 + L725-735
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Pattern 4 ID-Only Content" L599-626
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Discretion Resolutions → CD-08" L991-1015
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L203-231 (RNG verbatim)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L462-505 (contentProvider verbatim)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L509-560 (i18n verbatim + flavor structure)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L1023-1071 (UI theme tokens)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L18-117 (design system)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L122-164 (Phase-1 copy contract — CTAs, errors, funnel prompts, specialty names)
    src/persistence/schema.ts (Task 3 produced — rngState schema shape the snapshot contract must match)
  </read_first>
  <action>
    **COMMIT DISCIPLINE (context-exhaustion safety):** This task spans five lettered Layers (A–E) across ~12 files. The executor MUST run a git commit after EACH lettered Layer completes and type-checks (`npx tsc --noEmit` passing for the files written so far), using messages like `feat(01-01a): RNG resume contract Layer A`. This guarantees that a mid-task context exhaustion leaves a clean, type-checking checkpoint and the resumed run picks up at the next Layer. Do NOT batch all five Layers into a single end-of-task commit.

    **Layer A — RNG (INFRA-02) + RESUME CONTRACT (locked here per checker key-links blocker):**
    Write `src/domain/rng/index.ts` per PATTERNS.md L207-228: `Rng` class wrapping `Prando`, constructor seeds `base` from the user seed and derives `match`, `world`, `flavor` sub-streams deterministically. Export `Rng`, type `RngBundle = Pick<Rng, 'match'|'world'|'flavor'>`. The boundaries rule from Task 1 makes this the ONLY randomness source in `src/domain/`; add `no-restricted-properties: [{object:'Math', property:'random'}]` scoped to `src/domain/**` in `.eslintrc.js`.

    **LOCK THE RESUME CONTRACT (do NOT leave as an open OR for 01-04a):**
    1. `rng.snapshot(): { seed: number, baseState: number }` — returns the seed plus the current internal counter of the BASE prando stream (use prando's serializable state — if prando exposes no public state accessor, track a monotonic call-count in the `Rng` wrapper and return it as `baseState`). This is the SINGLE source of resume truth; the named sub-streams (match/world/flavor) are deterministically re-derived from `(seed, baseState)`.
    2. `static Rng.fromSnapshot({ seed, baseState }: { seed: number, baseState: number }): Rng` — reconstructs an `Rng` whose base stream is fast-forwarded to exactly `baseState` consumed values, so the next `rng.match.next()` / `rng.world.next()` / `rng.flavor.next()` produce the SAME values they would have at that point in a contiguous run.
    3. **Persistence contract (documented in code + SUMMARY):** `worldStore`/`careerStore` MUST call `careerStore.setRngState(rng.snapshot())` after EACH tick (each matchday and at each season boundary) so a save written mid-season can be resumed deterministically. On hydrate, 01-04a's `advanceMatchday` command reconstructs the live `Rng` via `Rng.fromSnapshot(careerStore.rngState)`. The `rngState` shape EXACTLY matches the Zod `rngState` schema added to the envelope payload in Task 3.
    Add a `RESUME-CONTRACT` comment block at the top of `src/domain/rng/index.ts` stating the three points above so 01-04a and 01-05 do not re-litigate the API. **Commit Layer A.**

    **Determinism contract (PATTERNS.md L231):** flavor is split from match deliberately so flavor-line variation does NOT affect SC5 byte-identical match outcomes.

    **Layer B — Theme tokens (`src/ui/theme/tokens.ts`):** Write per PATTERNS.md L1025-1068 verbatim: `spacing` (xs..3xl per UI-SPEC L36-44), `typography` (4 roles per UI-SPEC L57-62), `fontFamily` (Platform.select per UI-SPEC L29), `colors` (60/30/10 palette per UI-SPEC L82-105 incl `bar.{legend,high,mid,low,muted}`), `TOUCH_TARGET_MIN = 44`. UI-SPEC L73: `display`/`label` variants default `fontVariant: ['tabular-nums']` (consumed by 01-01b's Text primitive). **Commit Layer B.**

    **Layer C — i18n setup + locale files (INFRA-03):** Write `src/i18n/index.ts` verbatim per PATTERNS.md L514-533 — `i18next.use(initReactI18next).init({...})` with resources `{en:{common,ui,events,flavor}}`, `lng: getLocales()[0]?.languageCode ?? 'en'`, `fallbackLng:'en'`, `ns:['common','ui','events','flavor']`, `defaultNS:'common'`, `returnNull:false`, `returnEmptyString:false` (Security V5, RESEARCH.md L1435). Write `common.json` with the CTA keys from UI-SPEC L127-145 verbatim (`cta.continue`, `cta.startCareer`, `cta.advanceMatchday`, `cta.next`, `cta.continueNextSeason`, `cta.renew`, `cta.wait`, `cta.startNewCareer`, `cta.tryAgain`, `cta.cancel: "Cancel"`) + `app.title: "FootballLegend"`, `app.versionLabel: "v{{version}}"`. Write `ui.json` with the Origin + error + confirm strings from UI-SPEC L122-145 verbatim: `characterCreation.origin.heading: "Where are you from?"`, `.origin.body: "This sets your nationality."`, `characterCreation.name.random: "Random"`, `emptyState.countryPicker.{heading,body}`, `error.saveUnreadable.heading: "We couldn't read your save"`, `error.saveUnreadable.body` (the full UI-SPEC L122-144 text), `error.loadFailure.toast`, `confirm.startNewCareer.{heading,body}`, `confirm.resetSave.{heading,body}`. (01-03a/01-03b expand `characterCreation.*`; 01-04b expands `career.*`.) Write `events.json` as `{}` (Phase 3 placeholder). Write `flavor.json` with the ~10 sample lines from RESEARCH.md L727-733 + UI-SPEC L167-170 using the `match.<class>.<n>` convention (`match.youScored.winner.{1,2,3}`, `match.youAssisted.{1,2}`, `match.uneventful.{1,2}`, `match.youSubbedOff.{1}`) — 01-04b expands to the full corpus. **Commit Layer C.**

    **Layer D — Dual-name content (INFRA-04):** Write `src/content/contentProvider.ts` verbatim per PATTERNS.md L467-479: imports both JSON files, selects via `process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true'`, exports `displayName(id): string` returning `dict[id] ?? id`. Write `src/content/internal/realNames.json` with the 6 Eredivisie real names from RESEARCH.md L1005-1010 (`club.eredivisie.AJX: "Ajax"`, PSV, FEY, AZA, UTR, TWE) + 8 sample countries (`country.NL: "Netherlands"`, GB/England, ES/Spain, IT/Italy, FR/France, DE/Germany, BR/Brazil, AR/Argentina) — 01-03a fills the full 18-club + ~35-country lists. Write `src/content/public/fictionalNames.json` with the same key set, PES-style values per CD-08 (`AJX: "AM Red Whites"`, PSV: "EH Red", FEY: "RT Red White Stripes", AZA: "AK Red Whites", UTR: "UT Red Whites", TWE: "TW Red White Stripes"); countries fictional==real. Anti-pattern (PATTERNS.md L505): NO Spotify-style puns. **Commit Layer D.**

    **Layer E — Tests:** Write `tests/domain/rng.test.ts`: (1) two `new Rng('seed-a')` produce identical streams over 1000 `next()` calls, (2) named streams `match`/`world`/`flavor` are mutually independent, (3) `snapshot()` returns `{seed, baseState}` with numeric fields, (4) **RESUME ROUND-TRIP:** consume N values from `rng.match`, call `snapshot()`, build `Rng.fromSnapshot(snap)`, assert the next M values from the restored rng's match/world/flavor streams equal the next M values from a control `Rng` run contiguously (proves fromSnapshot/snapshot are inverses). Write `tests/i18n/missingKeys.test.ts`: grep-walk `src/**/*.{ts,tsx}` extracting `t('ns:key')` references, assert each resolves in the matching namespace JSON via dot-notation. **Commit Layer E.**
  </action>
  <verify>
    <automated>npx tsc --noEmit &amp;&amp; npx jest tests/domain/rng.test.ts tests/i18n/missingKeys.test.ts --bail --silent &amp;&amp; npx eslint src/domain src/i18n src/content src/ui/theme --max-warnings 0</automated>
  </verify>
  <acceptance_criteria>
    - `src/domain/rng/index.ts` exports `Rng` with `match`/`world`/`flavor` properties (assert `grep -cE "(match|world|flavor):\s*Prando" src/domain/rng/index.ts` >= 3)
    - `src/domain/rng/index.ts` exports BOTH `snapshot()` and a static `fromSnapshot(...)` (assert `grep -c "fromSnapshot" src/domain/rng/index.ts` >= 1 AND `grep -c "snapshot()" src/domain/rng/index.ts` >= 1) AND contains a `RESUME-CONTRACT` comment block (assert `grep -c "RESUME-CONTRACT" src/domain/rng/index.ts` >= 1)
    - `tests/domain/rng.test.ts` byte-identical AND snapshot/fromSnapshot resume-round-trip assertions pass (`npx jest tests/domain/rng.test.ts` exits 0)
    - `src/i18n/index.ts` initializes 4 namespaces + `returnNull:false` + `returnEmptyString:false` (assert `grep -E "returnNull:\s*false" src/i18n/index.ts`, `grep -E "returnEmptyString:\s*false" src/i18n/index.ts`, `grep -cE "common|ui|events|flavor" src/i18n/index.ts` >= 4)
    - `src/i18n/locales/en/common.json` contains `cta.continue === "Continue"` (assert node check) and `cta.cancel === "Cancel"`
    - `src/i18n/locales/en/ui.json` `error.saveUnreadable.heading === "We couldn't read your save"` (assert node check)
    - `src/content/internal/realNames.json` `club.eredivisie.AJX === "Ajax"`; `src/content/public/fictionalNames.json` has the same key set with NO value present in realNames.json (schema-level check; Plan 02 sweep enforces against bundle)
    - `src/ui/theme/tokens.ts` exports `spacing.md === 16`, `colors.accent === '#22C55E'`, `colors.bgInk === '#0F1419'`, `TOUCH_TARGET_MIN === 44` (assert via grep)
    - `tests/i18n/missingKeys.test.ts` passes
    - `npx eslint src/domain src/i18n src/content src/ui/theme` exits 0
    - At least one git commit was made per lettered Layer (A–E) — context-exhaustion safety (assert via `git log --oneline` showing Layer A–E commits for 01-01a Task 4)
  </acceptance_criteria>
  <done>RNG named streams pass golden + independence tests; the snapshot()/fromSnapshot() resume contract is LOCKED and round-trip-tested; rngState persistence wiring documented for 01-04a; i18n init with returnNull/returnEmptyString:false; locale files carry every Phase-1-trunk CTA + error string; contentProvider routes between real/fictional dictionaries; theme tokens declared per UI-SPEC. Per-Layer commits made for context-exhaustion safety.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Zustand store → MMKV blob | Persisted blob crosses to OS-protected sandbox storage; survives app restart |
| MMKV blob → Zod parse on relaunch | Tampered/corrupted blob crosses to the application — Zod is the gate |
| Build flag → bundle (EXPO_PUBLIC_USE_REAL_NAMES) | Dev-only real-name data must never cross into release bundle artifacts |
| npm registry → node_modules (install time) | Untrusted package code crosses into local + CI build environment |
| Rng snapshot → persisted rngState | Resume state crosses to MMKV; corruption would break determinism (caught by SaveEnvelope.parse) |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-01a-01 | Tampering | Save file corruption (hex-edit / disk failure) | mitigate | Zod envelope validation (Task 3 `SaveEnvelope.parse`) rejects malformed payloads; SHA-256 checksum detects modification; D-16 backup-then-error path never silently overwrites |
| T-01a-02 | Tampering / Injection | Player name control-char injection | mitigate | `RawPlayerName` regex exported from schema.ts (Task 3); 01-03b's Confirm screen applies it before commit |
| T-01a-03 | Information Disclosure (low) | i18n missing-key fallback | mitigate | `returnNull:false, returnEmptyString:false` (Task 4); missing key shows as `ns:key` text — visible bug, no crash; `missingKeys.test.ts` catches at test time |
| T-01a-04 | Tampering | Rng resume-state corruption breaks determinism | mitigate | `rngState` is part of the Zod-validated payload; SaveEnvelope.parse rejects malformed shapes; snapshot/fromSnapshot round-trip test (Task 4) proves the contract |
| T-01a-05 | Tampering | Player tampers with save to give 99 OVR | accept | Phase 1: single-player offline, no monetization/leaderboards; Phase 7 revisits with server-side validation |
| T-01a-SC | Tampering / Malicious Code | npm/pip/cargo installs via `npm install` | mitigate | Task 2's `checkpoint:human-verify gate="blocking-human"` is the package-legitimacy gate per RESEARCH.md L137; auto-advance bypass NOT permitted. Audit table in RESEARCH.md §"Package Legitimacy Audit" L243-280 is the reference. `zustand-mmkv-storage` slop package explicitly REMOVED per RESEARCH.md L274. |
</threat_model>

<verification>
1. `npx tsc --noEmit` exits 0 — entire trunk type-checks.
2. `npx eslint src/ --max-warnings 0` exits 0 — INFRA-03 no-raw-strings rule active AND boundaries rule active.
3. `npx jest tests/persistence tests/domain/rng.test.ts tests/i18n` exits 0 — every trunk test (rng incl resume round-trip, migration, saveStore, loadFailure, i18n missing-keys) passes.
4. `tests/fixtures/golden-career-v1.json` round-trips through `runMigrations` + `SaveEnvelope.parse` without throwing (migration.test.ts case 2) — this is the forward-compat anchor 01-04a must preserve.
5. No Phase-7/4-deferred packages installed (Task 1 acceptance criterion).
</verification>

<success_criteria>
- Two `new Rng('same-seed')` instances produce byte-identical streams over 1000 calls; `Rng.fromSnapshot(rng.snapshot())` resumes the exact stream position (resume round-trip test green).
- The migration framework has at least one migration registered (`001_initial_noop`); `migrations.length >= 1`.
- The dual-name dictionary loads dev names (`Ajax`, `Netherlands`) when `EXPO_PUBLIC_USE_REAL_NAMES=true` and fictional names (`AM Red Whites`) when `false`.
- Save envelope (incl `rngState`) round-trips write→read with checksum; corrupt-save falls back to backup then SaveUnreadable signal (throw).
- `src/domain/` is import-clean per `eslint-plugin-boundaries` (no React, no MMKV, no UI imports).
- ESLint `no-literal-string` rule active from the first commit (enforced before any UI lands in 01-01b).
</success_criteria>

<output>
Create `.planning/phases/01-foundations-first-playable-career/01-01a-SUMMARY.md`. Record:
- Confirmed installed package versions (final `package.json`).
- The EXACT Rng resume API signatures: `snapshot(): {seed:number, baseState:number}` and `static fromSnapshot({seed, baseState}): Rng` — 01-04a and 01-05 depend on these verbatim.
- The exact `mmkvZustandStorage` `flush()` signature and the debounce wrapper shape (01-04b + 01-05 reference it).
- The `paths` alias config and any deviation from PATTERNS.md verbatim (e.g., if expo-crypto's async checksum forced sync canonicalizer separation).
- Any package-legitimacy [SUS] findings from Task 2 the user resolved.
- Files later plans will edit: `src/persistence/schema.ts` (01-03a tightens subStats, 01-04a expands WorldStateV1), `src/stores/careerStore.ts` (01-03b adds funnel actions, 01-04b adds season actions), `src/i18n/locales/en/{ui,flavor}.json`, `src/content/internal/realNames.json` + `public/fictionalNames.json` (01-03a fills full lists) — so file-conflict analysis stays accurate.
</output>
