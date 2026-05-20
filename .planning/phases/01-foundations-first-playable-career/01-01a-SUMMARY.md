---
phase: 01-foundations-first-playable-career
plan: 01a
subsystem: infra
tags: [expo, react-native, typescript, zustand, react-native-mmkv, zod, prando, i18next, eslint-boundaries, jest]

# Dependency graph
requires: []
provides:
  - "Expo SDK 55 + RN 0.83 + TS-strict scaffold with locked deps, flat ESLint config (i18next no-literal-string + boundaries domain-isolation), jest-expo config"
  - "Zod schema-versioned SaveEnvelope (INFRA-01) + forward-only migration runner + no-op v1 migration + SHA-256 checksum"
  - "SaveStore interface (CD-07 cloud seam) + MmkvSaveStore + hydrate() D-16 backup-then-error path"
  - "Zustand careerStore (playerDraft + player + world + currentDate + rngSeed + rngState) and transient uiStore over a debounced (~1s) MMKV adapter with flush()"
  - "Seeded Rng (INFRA-02) with match/world/flavor named streams + LOCKED snapshot()/fromSnapshot() resume contract"
  - "i18next init (INFRA-03) with 4 namespaces, returnNull/returnEmptyString false, en locale files for all Phase-1-trunk strings"
  - "Dual-name contentProvider (INFRA-04) routing real (dev) vs fictional (release) by EXPO_PUBLIC_USE_REAL_NAMES"
  - "UI theme tokens (spacing/typography/colors/touch-target) per UI-SPEC"
  - "golden-career-v1.json forward-compat anchor fixture (28-key subStats, tableState:{})"
affects: [01-01b, 01-02, 01-03a, 01-03b, 01-04a, 01-04b, 01-05]

# Tech tracking
tech-stack:
  added: [expo@~55.0.25, react-native@0.83.6, react@19.2.0, zustand@^5.0.13, react-native-mmkv@^4.3.1, react-native-nitro-modules@^0.35.7, zod@^4.4.3, prando@^6.0.1, i18next@^26.2.0, react-i18next@^17.0.8, expo-localization@~55.0.15, expo-crypto@~55.0.15, "@react-navigation/native@^7.2.4", date-fns@^4.2.1, jest@^29.7.0, jest-expo@^55.0.18, babel-preset-expo@~55.0.8, eslint-plugin-i18next@^6.1.4, eslint-plugin-boundaries@^6.0.2]
  patterns: ["Zod discriminatedUnion save envelope + forward-only migrations", "SaveStore interface as cloud-sync decorator seam", "Seeded RNG with named sub-streams + snapshot/fromSnapshot resume", "Debounced StateStorage adapter over MMKV with flush()", "ID-only content + build-flag dual-name routing", "i18next 4-namespace discipline with key-fallback", "ESLint boundaries domain-isolation + no-literal-string + Math.random ban in src/domain"]

key-files:
  created:
    - src/persistence/schema.ts
    - src/persistence/checksum.ts
    - src/persistence/migrations/index.ts
    - src/persistence/migrations/001_initial_noop.ts
    - src/persistence/saveStore.ts
    - src/persistence/mmkvSaveStore.ts
    - src/persistence/hydrate.ts
    - src/stores/persistence.ts
    - src/stores/careerStore.ts
    - src/stores/uiStore.ts
    - src/domain/rng/index.ts
    - src/i18n/index.ts
    - src/i18n/locales/en/{common,ui,events,flavor}.json
    - src/content/contentProvider.ts
    - src/content/internal/realNames.json (gitignored — on disk only)
    - src/content/public/fictionalNames.json
    - src/ui/theme/tokens.ts
    - tests/{persistence/migration,persistence/saveStore,persistence/loadFailure,domain/rng,i18n/missingKeys}.test.ts
    - tests/fixtures/golden-career-v1.json
  modified:
    - tests/setup.ts (createMMKV factory + remove() in MMKV mock)
    - package.json / package-lock.json (jest 29 pin + babel-preset-expo)

key-decisions:
  - "react-native-mmkv v4 (Nitro) uses createMMKV({id}) factory + remove(); MMKV is a type-only export — diverged from PATTERNS.md v3 `new MMKV()`/`delete()`"
  - "jest pinned to ^29.7.0 (not plan's ^30) — jest-expo@55 ships jest-29 internals; jest 30 broke with 'clearMocksOnScope is not a function'"
  - "Rng.snapshot() returns {seed:number, baseState:number}: numeric seed (string seeds hashed via FNV-1a), baseState = base-stream draw count tracked in wrapper (prando exposes no public state accessor, uses skip() for fast-forward)"
  - "Sub-streams seeded from base.next().toString() not the raw float — raw-float seeding collapses prando to a degenerate ~0.5 stream"

patterns-established:
  - "Per-Layer commits (A-E) within a multi-file task for context-exhaustion safety"
  - "MMKV mock in tests/setup.ts mirrors v4 factory + per-id Map isolation; expo-crypto mocked with deterministic FNV-1a digest"

requirements-completed: [INFRA-01, INFRA-02, INFRA-03, INFRA-04]

# Metrics
duration: ~40min
completed: 2026-05-20
---

# Phase 1 Plan 01a: Foundation Trunk Summary

**Expo SDK 55 + RN 0.83 TS-strict trunk with the four non-UI Phase-1 invariants locked: Zod schema-versioned save envelope + migrations, seeded prando RNG with a snapshot/fromSnapshot resume contract, i18next 4-namespace discipline, and an ID-only dual-name contentProvider — all green under tsc, ESLint, and 19 passing tests.**

## Performance

- **Duration:** ~40 min (this session — Tasks 3 & 4; Task 1 scaffold + Task 2 checkpoint completed in prior sessions)
- **Completed:** 2026-05-20
- **Tasks:** 4 (Task 1 scaffold, Task 2 package-legitimacy checkpoint [approved], Task 3 persistence trunk, Task 4 RNG/i18n/content/theme)
- **Files modified:** 30+ across src/, tests/, config

## Accomplishments
- **INFRA-01** — `SaveEnvelope` Zod discriminated-union on `schemaVersion`, forward-only `runMigrations` + no-op v1 migration, SHA-256 checksum, `MmkvSaveStore` (6 methods), and `hydrate()` D-16 backup-then-error path (corrupt active → backup → throw; none → `{fresh:true}`).
- **INFRA-02** — seeded `Rng` with `match`/`world`/`flavor` named streams and a LOCKED `snapshot()`/`fromSnapshot()` resume contract, round-trip-tested over 100 draws.
- **INFRA-03** — i18next init (4 namespaces, `returnNull:false`, `returnEmptyString:false`) + en locale files carrying every Phase-1-trunk CTA/error/funnel string; `no-literal-string` lint active from the first commit.
- **INFRA-04** — `contentProvider.displayName(id)` routing real (dev) vs fictional (release) dictionaries by `EXPO_PUBLIC_USE_REAL_NAMES`; `realNames.json` authored on disk but gitignored.
- Zustand `careerStore` (with `rngState` resume slot) + transient `uiStore` over a debounced (~1s) MMKV adapter exposing `flush()`.
- UI theme tokens per UI-SPEC; `golden-career-v1.json` forward-compat anchor.

## Resume API (verbatim — 01-04a & 01-05 depend on these)

```ts
// src/domain/rng/index.ts
snapshot(): { seed: number; baseState: number }
static fromSnapshot({ seed, baseState }: { seed: number; baseState: number }): Rng
// careerStore MUST call setRngState(rng.snapshot()) after EACH tick.
// On hydrate, 01-04a reconstructs via Rng.fromSnapshot(careerStore.rngState).
// Shape EXACTLY matches the Zod RngStateV1 schema in src/persistence/schema.ts.
```

## Debounced MMKV adapter (01-04b & 01-05 reference)

```ts
// src/stores/persistence.ts — mmkvZustandStorage: StateStorage & { flush(): void }
// ~1s trailing per-key debounce; flush() runs all pending writes immediately.
// Re-exported from careerStore.ts; wired into commitDraft() and advanceMatchday().
```

## Path alias

`@/*` → `src/*` (tsconfig `paths` + babel `module-resolver` + jest `moduleNameMapper`), unchanged from Task 1 scaffold.

## Task Commits

1. **Task 1: Scaffold** - `e3dda34` (feat) — prior session
2. **Task 2: Package-legitimacy checkpoint** - approved by user this session (no commit; verification only)
3. **Task 3: Persistence trunk** - Layer A `0496e70`, Layers B+C `20d0987`, Layer D `ed83325` (feat)
4. **Task 4: RNG / i18n / content / theme** - Layer A `812878e`, Layer B `061b793`, Layer C `94db639`, Layer D `ae3381d`, Layer E `f36dfa0` (feat)

## Files Created/Modified
See frontmatter `key-files`. Notable: `src/content/internal/realNames.json` exists on disk for dev builds but is gitignored (legal constraint — real names never enter the repo).

## Decisions Made
See frontmatter `key-decisions`. The MMKV v4 API change, the jest 29 pin, and the prando string-seed fix were the load-bearing calls.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] react-native-mmkv v4 API change**
- **Found during:** Task 3 Layer B (MmkvSaveStore typecheck)
- **Issue:** PATTERNS.md verbatim used `new MMKV({id})` and `.delete(key)` (v3 API). v4 (Nitro) makes `MMKV` a type-only export; instances come from the `createMMKV({id})` factory and removal is `.remove(key)`.
- **Fix:** Switched `mmkvSaveStore.ts` and `stores/persistence.ts` to `createMMKV` + `remove`; updated the `tests/setup.ts` mock to export `createMMKV` and add `remove()`.
- **Files modified:** src/persistence/mmkvSaveStore.ts, src/stores/persistence.ts, tests/setup.ts
- **Verification:** tsc 0; persistence tests pass.
- **Committed in:** `20d0987`

**2. [Rule 3 - Blocking] babel-preset-expo not hoisted**
- **Found during:** Task 3 Layer D (running persistence tests)
- **Issue:** `babel.config.js` requires `babel-preset-expo`, but it was only nested under `expo/node_modules` and not resolvable by the jest transform → "Cannot find module 'babel-preset-expo'".
- **Fix:** `npx expo install babel-preset-expo --dev` (pinned `~55.0.8`, SDK-55-compatible). This is the canonical Expo preset, not a substitution.
- **Files modified:** package.json, package-lock.json
- **Verification:** jest transform resolves; tests run.
- **Committed in:** `ed83325`

**3. [Rule 1 - Bug] jest@30 incompatible with jest-expo@55**
- **Found during:** Task 3 Layer D (running persistence tests)
- **Issue:** Task 1 installed `jest@^30.4.2`, but `jest-expo@55.0.18` ships jest-29 internals (`@jest/globals: ^29`). The mismatch threw `this._moduleMocker.clearMocksOnScope is not a function` at runtime — no tests could run.
- **Fix:** Pinned `jest@^29.7.0` + `@types/jest@^29.5.14` to match jest-expo. (SDK 55's jest-expo has not yet moved to jest 30.)
- **Files modified:** package.json, package-lock.json
- **Verification:** All 19 tests run and pass.
- **Committed in:** `ed83325`

**4. [Rule 1 - Bug] prando sub-streams seeded from raw float collapse to ~0.5**
- **Found during:** Task 4 Layer E (RNG independence test)
- **Issue:** Seeding `new Prando(base.next())` with a raw float in [0,1) collapses prando to a degenerate stream that always returns ~0.5 — `match`, `world`, and `flavor` produced identical sequences, breaking determinism independence.
- **Fix:** Seed sub-streams from `base.next().toString()` (per PATTERNS.md), which hashes to distinct integer seeds.
- **Files modified:** src/domain/rng/index.ts
- **Verification:** Independence test + resume round-trip both pass.
- **Committed in:** `f36dfa0`

---

**Total deviations:** 4 auto-fixed (3 blocking, 1 bug)
**Impact on plan:** All four were necessary for the trunk to type-check, test, and produce correct determinism. No scope creep — every fix kept the implementation within the plan's intended behavior. The MMKV-v4 and jest-29 facts should inform 01-01b and Plan 02's CI.

## Issues Encountered
- ESLint emits informational warnings that `boundaries/element-types` is renamed to `boundaries/dependencies` in plugin v6. The rule still functions and exits 0; left as-is because the plan's acceptance criteria assert the literal `element-types` name. A future plan may migrate to the new selector syntax.
- The i18next chaining import triggers `import/no-named-as-default-member`; suppressed inline with a justification comment (documented i18next API).
- `ios/` native project is absent — `expo prebuild` on Windows generates only `android/`; iOS scaffolding happens on macOS during EAS Build. This was a Task 1 condition accepted at the checkpoint, not a regression.

## User Setup Required
None for this plan. (`EXPO_PUBLIC_USE_REAL_NAMES` defaulting to `false` in the `eas.json` production profile is an 01-01b / Plan-02 concern.)

## Next Phase Readiness
- The persistence, RNG, i18n, content, and theme trunk is complete and import-clean. 01-01b can build the boot path (i18n init wiring, navigation, hydrate → SaveUnreadable routing) and UI primitives on top.
- Files later plans will edit: `src/persistence/schema.ts` (01-03a tightens subStats; 01-04a expands `WorldStateV1` — must keep `tableState: z.unknown()` so the golden fixture still validates), `src/stores/careerStore.ts` (01-03b funnel actions, 01-04a season/resume wiring), `src/i18n/locales/en/{ui,flavor}.json` and `src/content/{internal,public}/*.json` (01-03a fills full lists).
- CI note for Plan 02: jest is pinned to 29, and `babel-preset-expo` is now a top-level devDep.

## Self-Check: PASSED

All 10 spot-checked created files exist on disk; all 8 Task-3/Task-4 Layer commits (`0496e70`, `20d0987`, `ed83325`, `812878e`, `061b793`, `94db639`, `ae3381d`, `f36dfa0`) are present in git history. Verification gate: `npx tsc --noEmit` exits 0, `npx eslint src/ --max-warnings 0` exits 0, `npx jest` 19/19 tests pass.

---
*Phase: 01-foundations-first-playable-career*
*Completed: 2026-05-20*
