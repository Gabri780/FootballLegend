---
phase: 01
phase_name: "foundations-first-playable-career"
project: "FootballLegend"
generated: "2026-05-20"
counts:
  decisions: 11
  lessons: 6
  patterns: 6
  surprises: 6
missing_artifacts:
  - "UAT.md (on-device playtests were run live on the Pixel_4 emulator and recorded in STATE.md, not as a UAT.md artifact)"
---

# Phase 1 Learnings: foundations-first-playable-career

## Decisions

### jest pinned to ^29 (not the planned ^30)
`jest-expo@55` ships jest-29 internals; jest 30 throws `clearMocksOnScope is not a function`.

**Rationale:** The Expo SDK 55 test preset is built against jest 29; matching it avoids a runtime crash. CI (Plan 02) must also use jest 29.
**Source:** 01-01a-SUMMARY.md

### react-native-mmkv v4 (Nitro) API
Instances via `createMMKV({id})` factory (not `new MMKV()`); removal is `.remove(key)`; `MMKV` is a type-only export.

**Rationale:** v4 migrated to Nitro Modules and changed the surface; the PATTERNS.md examples were v3 and would not compile.
**Source:** 01-01a-SUMMARY.md

### RNG resume contract locked
`snapshot(): {seed, baseState}` / `static fromSnapshot({seed, baseState})`; numeric seed (string seeds FNV-1a hashed); `baseState` = base-stream draw count fast-forwarded via `skip()`. Sub-streams seeded from `base.next().toString()`.

**Rationale:** prando exposes no public internal state, so resume is reconstructed by replaying draw count. This is the load-bearing INFRA-02/SC3/SC5 capability — every career save carries its seed + draw count.
**Source:** 01-01a-SUMMARY.md

### Canonical 28 sub-stat set anchored to the golden fixture
`SUB_STATS_BY_FACE` uses `marking` (not `defAwareness`) and has no `dribbling` sub-stat, matching the committed `golden-career-v1.json` — the PLAN prose listed a conflicting 29 keys.

**Rationale:** The committed fixture is the single ground-truth artifact and the one T-03a-04 mandates keeps validating; trusting it over conflicting prose kept determinism intact.
**Source:** 01-03a-SUMMARY.md

### `generatePlayer(input)` takes the Rng as a parameter
The generator never creates its own Rng; it consumes `rng.world` for jitter only.

**Rationale:** Determinism (T-03a-03) — all randomness flows from the one seeded stream stored in the save, never from a fresh/implicit source.
**Source:** 01-03a-SUMMARY.md

### INFRA-04 real-name exclusion via a Metro `resolver.resolveRequest`
Imports under `src/content/internal/**` are redirected to a stub when real names are disabled, rather than a lazy `require`.

**Rationale:** A bare lazy `require()` still gets statically bundled by Metro; only a build-time resolver guarantees real names are absent from the release bytecode. Proven leak=0 (off) / leak>0 (on).
**Source:** 01-02-SUMMARY.md (Critical Finding) + INFRA-04 leak-fix commit `fbb5850`

### Live-app persistence routes through an explicit debounced subscriber (Option B)
`persistCareerNow()` serializes the committed career slice → `MmkvSaveStore.write()` with D-14 backup rotation, instead of routing Zustand-persist's `StateStorage` through the save store (Option A).

**Rationale:** `MmkvSaveStore.write()` is async (expo-crypto checksum) while `StateStorage.setItem` is sync, and Zustand-persist has no hook for backup rotation. The explicit writer keeps the validated envelope as the single source of truth and respects the persistence→stores boundary.
**Source:** 01-GAP-persistence-wiring-SUMMARY.md

### Real-name data: tracked stubs + gitignored `*.private.json` sidecars (Option A)
Committed real-name-FREE stubs at the imported `internal/*.json` paths; real data in gitignored `*.private.json` sidecars; Metro + jest redirect to the sidecar only when `EXPO_PUBLIC_USE_REAL_NAMES=true` and it exists.

**Rationale:** Keeps real names entirely out of git history (safest if the repo ever goes public) while making every import resolve on a clean checkout. Chosen over tracking real names in the private repo + `.gitattributes export-ignore`.
**Source:** 01-GAP-ci-realnames-resolution-SUMMARY.md

### build.yml narrowed to `--platform android`
Per-PR EAS Cloud build produces a signed Android APK only; iOS is deferred.

**Rationale:** A signed iOS `.ipa` requires Apple Developer Program enrollment ($99/yr) for provisioning — a launch-time external step, not a code gap. Android proves the INFRA-06 pipeline now.
**Source:** .github/workflows/build.yml + STATE.md

### Live WorldState vs persisted WorldStateV1 split
In-memory `WorldState.calendar` is a `Calendar` class instance; the serialized `WorldStateV1.calendar` is a plain object rebuilt via the constructor.

**Rationale:** Keeps the tick ergonomic (methods) without putting class instances in the save blob; 01-04b owns the (de)serialization seam.
**Source:** 01-04a-SUMMARY.md

### Flavor outcome computed in the command from a dedicated `rng.flavor` stream
The matchday flavor key is derived in `advanceMatchday` from `rng.flavor`, written into the result, and never touched by the render path.

**Rationale:** Keeps non-deterministic narration variation OUT of the SC5-deterministic `rng.match` stream AND stable across re-renders.
**Source:** 01-04b-SUMMARY.md

---

## Lessons

### A static `import` bundles regardless of any runtime flag
`contentProvider.ts` statically imported `realNames.json`, so all real names landed in the release Hermes `.hbc` even with `EXPO_PUBLIC_USE_REAL_NAMES=false`. The CI real-name sweep caught it on its first real run.

**Context:** The runtime `if (USE_REAL) ...` only chose which already-bundled dict to read — it never affected what Metro bundled. Exclusion must happen at build/resolver time, not via a runtime branch.
**Source:** 01-02-SUMMARY.md

### Unit tests can pass while the shipping app bypasses the tested code entirely
INFRA-01's Zod validation + migration + D-16 recovery were exercised only by tests; the live app wrote/read a *different* MMKV instance, so the validated-save path was dead code on-device. Goal-backward verification caught it; the green test suite did not.

**Context:** Two MMKV instances (`football-legend-zustand` vs `football-legend-save`) never crossed. Tests round-tripped the save store directly, never the careerStore↔envelope wiring the app actually uses.
**Source:** 01-VERIFICATION.md → 01-GAP-persistence-wiring-SUMMARY.md

### Gitignored content breaks a clean checkout across four independent resolvers
`src/content/internal/**` being gitignored meant Metro, ESLint, tsc, AND jest each failed to resolve the imports on a fresh GitHub clone — and each needed its own fix. Lint-green and typecheck-green locally said nothing about CI.

**Context:** Local dev had the files, so everything passed; CI (clean clone) failed step-by-step (lint → typecheck → would-be jest). "Green locally" is not "green on a clean checkout."
**Source:** 01-GAP-ci-realnames-resolution-SUMMARY.md

### Verification tooling needs its own precision check
The real-name sweep had a false-positive bug — it flagged by-design public strings (shared country names, real-club abbreviations embedded in public ID keys like `club.eredivisie.PSV`), which would have kept CI permanently red even after the real leak was fixed.

**Context:** A guard that cries wolf is as useless as no guard. The sweep needed teeth (catches real leaks) AND precision (ignores legitimately-public content).
**Source:** INFRA-04 leak-fix report

### Most "EAS-deferred" work needed only a local build, not the cloud/account
The on-device playtests (SC1, SC3, walking skeleton, season loop) were repeatedly deferred as "needs EAS" — but `expo run:android` built and installed a dev-client on the emulator with no Expo account at all. Only the *cloud signed artifact* + CI token genuinely needed provisioning.

**Context:** "EAS deferral" conflated two separable things: local dev-client builds (no account) vs cloud/CI signed artifacts (account + token). Separating them unblocked 4/5 success criteria immediately.
**Source:** STATE.md (on-device verification 2026-05-20)

### gsd-sdk state mutators don't parse this project's prose STATE.md
`state.advance-plan` / `record-session` / `record-metric` couldn't parse the narrative "Plan: N of 8" format; STATE fields had to be edited directly while `roadmap.update-plan-progress` and `requirements.mark-complete` still worked.

**Context:** Multiple executors hit this. STATE.md updates in this project are largely manual; only the structured roadmap/requirements verbs are reliable.
**Source:** 01-03a-SUMMARY.md, 01-05-SUMMARY.md

---

## Patterns

### Anchor ambiguous spec content to the single committed ground-truth artifact
When PLAN prose conflicts with a committed fixture/schema, trust the fixture and adjust the implementation + prose to match it.

**When to use:** Any time generated content (attributes, schemas, IDs) has a committed golden/fixture that other tests validate against — the fixture wins over prose.
**Source:** 01-03a-SUMMARY.md

### Build-time module resolver redirect to swap real/stub by env flag
A Metro `resolver.resolveRequest` (mirrored in jest `moduleNameMapper`) redirects an import to a real sidecar or an empty stub based on an env flag, so the same import statement yields different modules per build.

**When to use:** Excluding sensitive/optional assets from specific builds without changing call sites — and any time runtime branching is too late (static bundling already happened).
**Source:** INFRA-04 leak-fix + 01-GAP-ci-realnames-resolution-SUMMARY.md

### Tracked stub + gitignored secret sidecar
Commit a real-data-FREE stub at the imported path (so all tools resolve on a clean checkout); keep the real data in a gitignored `*.private.json` sidecar that the resolver swaps in locally.

**When to use:** Keeping secrets/licensed data out of git while preserving static import resolution for tsc/eslint/jest/bundler on a fresh clone.
**Source:** 01-GAP-ci-realnames-resolution-SUMMARY.md

### Keep non-determinism out of both the render path and the deterministic stream
Compute presentation-only randomness (flavor text) in the command layer from a dedicated RNG sub-stream, write the resolved key into the result, and never sample RNG during render.

**When to use:** Any deterministic simulation with cosmetic variation — isolate cosmetic RNG so it can't perturb the reproducible stream or change across re-renders.
**Source:** 01-04b-SUMMARY.md

### Prove a CI-only failure locally by simulating a clean checkout
Move the gitignored/absent-on-CI files out of the tree, run the full CI command sequence, confirm the failure reproduces, apply the fix, confirm green, then restore.

**When to use:** Debugging "passes locally, fails in CI" issues caused by gitignored/generated files — reproduce the clean-clone condition before pushing to avoid blind CI round-trips.
**Source:** both gap-closure SUMMARYs (this session)

### Goal-backward verification gate as a structural net for what unit tests can't see
A verifier that traces the actual runtime path (app boot → write → reload) catches integration disconnects (two-instance saves, dead code) that isolated unit tests structurally cannot.

**When to use:** After a phase whose headline guarantee spans multiple modules wired together at runtime — verify the wired path, not just the units.
**Source:** 01-VERIFICATION.md

---

## Surprises

### A local dev-client ran on the emulator with zero cloud/account setup
`expo run:android` compiled and installed the full dev-client (mmkv Nitro, expo-crypto, i18n, navigation) on the Pixel_4 emulator before any `eas login` — collapsing most of the "EAS deferral" backlog instantly.

**Impact:** SC1 + SC3 + the walking-skeleton/funnel/season playtests were verifiable immediately; only the iOS signed artifact stayed blocked (Apple account).
**Source:** STATE.md (2026-05-20 on-device session)

### Two "bugs" in the playtest were both correct behavior
The EOS attribute delta looked missing (it sits below an 18-row league table — scroll, not absence) and the contract-renewal modal didn't appear (it only fires at `yearsRemaining=0`, i.e. end of season 2 from a 2-year start).

**Impact:** No code change — but it surfaced an information-hierarchy smell (the most personal "did I improve?" card is buried below the table) worth revisiting against the UI-SPEC.
**Source:** STATE.md on-device playtest + eos-summary.tsx / advanceMatchday.ts

### 30-year sim stays dynamic with no transfer market
The headless harness produced a winner distribution of FEY 21 / PSV 7 / AJX 2 over 30 seasons.

**Impact:** Confidence that the season model has enough variance to feel alive even before any transfer/economy system exists.
**Source:** 01-05-SUMMARY.md

### prando sub-streams collapse to ~0.5 if seeded from a raw float
Seeding a sub-stream from a raw `base.next()` float produced a degenerate stream; seeding from `base.next().toString()` fixed it.

**Impact:** A determinism-critical fix made during 01-01a; without it every named sub-stream would have been near-constant.
**Source:** 01-01a-SUMMARY.md

### One full-season save is 413 KB
After a complete season the MMKV save weighs ~413 KB (under the 500 KB comfort line), dominated by 306 `matchHistory` entries.

**Impact:** Fine for Phase 1, but `matchHistory` is flagged for a Phase-2 SQLite split before careers span many seasons.
**Source:** 01-04b-SUMMARY.md

### The user-player's persisted squad copy validates as an NPC (drops `weeklyWage`)
The user-player inserted into `world.squads` serializes as `NpcPlayerV1`, losing `weeklyWage`; the canonical `Player` lives in `payload.player` and is re-inserted on the next tick.

**Impact:** Accepted as the persisted contract (the golden fixture encodes it) rather than fixed — the durable determinism slice still round-trips byte-identically.
**Source:** 01-05-SUMMARY.md + 01-GAP-persistence-wiring-SUMMARY.md
