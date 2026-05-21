---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: executing
last_updated: "2026-05-21T18:40:00.000Z"
progress:
  total_phases: 7
  completed_phases: 2
  total_plans: 13
  completed_plans: 13
  percent: 28
---

# STATE: FootballLegend

**Initialized:** 2026-05-19
**Last updated:** 2026-05-21 (**Phase 2 on-device UAT (`/gsd-verify-work 02`) — DRIVEN live on Pixel_4 dev-client at user request ("conduce tu socio").** Tests 1/2/3/5 PASS (cold-start + v1→v2 migration; creation league→club funnel D-39/D-40; transfer-window inbox+agent+counter+cross-league accept; mid-season force-quit resume). Test 4 (gala) initially ISSUE, both findings FIXED + verified live → reclassified PASS (commit `79489f4`): (G1) raw entity IDs on hub/creation/inbox/gala were a **DATA OMISSION** in `fictionalNames.json` (the 6 league labels + all 96 Big-5 club display names were absent → `displayName` `?? id` fallback); added 6 league names + 96 PES-style fictional club names (city/region + kit colors, no real names/nicknames) — confirmed live `club.eng.AST`→"Birmingham Claret"; (G2) "Cannot update EosSummary while rendering" warning was `dismissEos()` in season-gala.tsx render body → moved to a `useEffect`. tsc 0 / sweep leak=0 / 250 tests pass / golden determinism unaffected. **Remaining (NOT a phase blocker, tracked in 02-UAT.md):** the call-up/tournament-summary half of Test 4 + the CR-01 gala↔tournament cup cross-check never triggered — the tester career's low OVR (62-65) did not fire a national call-up this tournament summer; needs a higher-OVR retest. PRIOR: **Phase 2 EXECUTED — all 5 plans complete across 5 sequential waves** via `/gsd-execute-phase` (worktree-isolated opus executors, merged + post-merge build/test gate per wave). 02-01 multi-league foundation (schema v2 + v1→v2 migration + 8 RNG sub-streams + N-league createWorld/tickSeason + D-19 squad-role minutes + Big-5/ROW dual-name content); 02-02 transfer-window slice (offer inbox, market value, agent, single-counter negotiation, release clause, extended contract schema, creation league→club step); 02-03 national-team slice (fixed-base world clock, WC/Euros/Copa + continental + per-league domestic cup via ONE shared aggregate-bracket helper, call-ups + qualifiers, full bracket trees stored for Phase 5); 02-04 living-world slice (~115 named stars aging on per-position peak curves + retire + newgen backfill, awards engine with recency rotation incl domestic-cup titles, hybrid club-overall inertia+mean-reversion, EOS gala); 02-05 persistence split (HistoryStore port + SqliteHistoryStore append-only, flush-on-season-close keeps the durable blob small) + full 7-invariant INFRA-05 30y harness + multi-league determinism golden. **Code review (advisory)** flagged 4 Critical/10 Warn; **phase verification** caught 2 real blockers → **GAP-CLOSED in commit `a9656aa`**: (1) SC3/WORLD-04/CR-02 — player Ballon d'Or recency ledger was never accrued (PlayerV1 lacked the fields + candidate hardcoded 0), now PlayerV1 carries ballonDorWins/consecutiveBallonDor/lastBallonDorSeason (additive, stays v2), both candidate builders read the live ledger, tickSeason returns playerWithLedger + advanceMatchday calls careerStore.applyBallonDorWin on a win, regression test proves the player is subject to the >3-consecutive cap; (2) SC4/CR-01 — the live gala re-resolved domestic cups but never stored them so acceptCallup read nothing, now computeSeasonGala stores each cup on world.competitions (key domesticCup.{lid}.s{N}) so gala + tournament-summary show the IDENTICAL champion. Golden fixtures re-frozen ADDITIVE-ONLY (3 zero fields + checksum; no match/award/table/cup/RNG drift — determinism preserved). **Re-verification: 5/5 success criteria VERIFIED programmatically** (250 tests, tsc 0, sweep leak=0, harness:long 30y exit 0); status `human_needed` — 3 on-device items deferred to an EAS dev-client build (expo-sqlite native; same dependency as Phase-1's deferred playtests), tracked in `02-HUMAN-UAT.md`. Also fixed jest `testPathIgnorePatterns` to exclude `.claude/worktrees/` (leftover worktree copies were doubling test collection). Tracking commits per wave + `e80d5d2`. PRIOR: Phase 2 context gathered — `/gsd-discuss-phase 2`. Conducted in Spanish at user request; CONTEXT.md/DISCUSSION-LOG.md written in English. Captured 40 decisions (D-01..D-40) + 10 Claude-discretion items across 20 discussed gray areas for **Living Football World & Career Backbone** (INFRA-05, WORLD-01/03/04/05, CAR-06/07/08/09). Headlines: offer-inbox transfer window + single counter-offer + agent improves terms&volume (commission); contract levers salary/length/release-clause real, signing+performance bonuses modeled-but-not-negotiated; **6 fully-modeled playable leagues = Big-5 + Eredivisie reused** at real size (~18-20), free start/transfer across all, ROW = clubs+tier+named-stars only; **continental club competition modeled as real aggregate groups+KO** (pre-builds Phase-5 live bracket); club strength = **continuous hybrid overall** (independent w/ inertia, mean-reverts toward squad strength — chosen over squad-mean for prestige stability + SC4 ordering invariant); player value = OVR+age+form+contract, meritocratic young→giant jumps preserved; squad role by OVR-vs-squad → minutes→form→call-ups, **loans as first-class offer type**; national team = one (from origin), call-up as decision event, qualifiers = group mini-league, tournaments = real groups+KO at aggregate fidelity, summer tournament between seasons, world clock anchored to fixed base year + real calendar (NO interleaved FIFA breaks); all 4 WORLD-04 awards ship, end-of-season gala card, Ballon d'Or aspirational-but-real; persistent ~80-150 named-star roster (exact count → balancing, must sustain retirements/regens/transfers; **youth regen confirmed required**); **player ages with per-player position-based peak (GK late / winger early) — SC4 age invariant emergent**, player does NOT retire (Phase 6); **SQLite split lands here** — player matches detailed + other leagues season-aggregated, closed seasons flush MMKV→SQLite append-only (history *view* still Phase 4); realistic € magnitudes; harness tightens to full INFRA-05 invariant set over 30y. Creation funnel gains league→club step (origin suggests, doesn't restrict). Out-of-scope reaffirmed: injuries/health/lifestyle (P3), money/image/relationships (P3), retirement+post-retirement (P6), history view + multi-slot (P4). Commit `b309109`. **Next: `/clear` then `/gsd-plan-phase 2`.** PRIOR: CI clean-checkout real-name resolution gap-closure — INFRA-04/CI: replaced the gitignored-internal-pack scheme (which made `internal/*.json` static imports ABSENT on a fresh GitHub clone, breaking tsc/lint/jest) with **tracked, real-name-FREE stubs + gitignored `*.private.json` sidecars**. Stubs committed at the imported paths (`realNames.json={}`, `countries.json={}`, `leagues/eredivisie.real.json`=ID-only) so a clean checkout resolves every import; real data moved to gitignored `*.private.json` sidecars (none lost). Metro resolver + jest moduleNameMapper now redirect `internal/<x>.json`→`<x>.private.json` ONLY when `EXPO_PUBLIC_USE_REAL_NAMES=true` AND the sidecar exists; sweep reads sidecar-first (full teeth locally) / empty `{}` stub on CI (correctly clean); eslint `import/no-unresolved` ignore removed (imports resolve now); obsolete `emptyNames.js` deleted. PROVEN on a simulated clean checkout (sidecars moved out): typecheck went RED→**GREEN**, and lint/jest(89)/expo export/sweep(leak=0)/harness:smoke all **exit 0**. Teeth re-confirmed: flag-on export → sweep leak>0 (Ajax/Feyenoord in `.hbc`); flag-off WITH sidecars present → leak=0. Determinism unchanged (golden byte-identical flag on/off). Commits `1ea125e` + `dc76746`. **This unblocks INFRA-06/SC4 CI from going green on a fresh GitHub clone.** PRIOR: INFRA-01 gap-closure: the live app now reads AND writes the SAME Zod-checksummed SaveEnvelope — careerSaveWriter routes createCareer/advanceMatchday/renewContract/background through persistCareerNow → MmkvSaveStore (D-14 backup rotation, D-13 ~1s debounce preserved); Zustand-persist partialized to the in-funnel draft only, so football-legend-zustand is no longer a second silent career save. Boot rehydrate (hydrateFromSave → rehydrateFromPayload) + D-16 corruption→backup→SaveUnreadable now fire on the REAL boot path. New tests/integration/livePersistenceWiring.test.ts proves careerStore↔envelope round-trip incl rngState + live D-14 backup fallback; saveRoundTripDeterminism drains the live writer before its manual round-trip. 89 tests (was 86; +3), tsc 0 / eslint 0, sweep clean, harness:smoke exit 0. deferred-items PERS item RESOLVED. PRIOR: 01-05 complete: headless balance harness + SC5 golden — the final Phase-1 plan. tools/balance-sim/run.ts is a pure-Node CLI ticking N seasons + asserting 3 CD-05 smoke invariants (no NaN/OOB attrs, monotonic season, player always under contract); harness:smoke now runs the real CLI (was Plan-02 exit-0 stub), harness:long = 30y stress (~0.86s). career.golden.test.ts freezes a full-season SaveEnvelope (sha256 7a2b78…16ff) and enforces SC5 byte-identical determinism; saveRoundTripDeterminism.test.ts proves RNG resume survives a real MMKV write/clear/reload cycle. 86 tests (was 81; +3 golden +2 round-trip), tsc 0 / eslint 0. 30y winner distribution FEY 21 / PSV 7 / AJX 2 (world stays dynamic without transfers). 2 deviations: Rule 1 — insertPlayerIntoSquad stamps clubId so the serialized squad validates as NpcPlayerV1; Rule 3 — boundaries guard added to eslint.config.js (flat config) not .eslintrc.js. Out-of-scope: two unconnected save paths logged to deferred-items.md (Phase-2 PERS). ALL 8 Phase-1 plans complete; SC5 enforced, SC4 harness real; deferred = EAS provisioning + on-device playtests + GitHub-remote CI run (SC1 unmeasured, INFRA-06 PARTIAL).)

## Project Reference

- **Name:** FootballLegend
- **Core Value:** Make the player genuinely feel they ARE a footballer — living a realistic, detailed life on and off the pitch, where their career decisions matter.
- **Mode:** mvp (vertical slices)
- **Granularity:** standard
- **Current focus:** Phase 02 — living-football-world-career-backbone

## Current Position

Phase: 02 (living-football-world-career-backbone) — 5/5 plans EXECUTED + gaps closed; 5/5 success criteria verified programmatically (`human_needed` — 3 on-device items deferred to a dev-client build)
Plan: 5 of 5 done (02-01..02-05); gap-closure commit `a9656aa`; re-verification 5/5

- **Milestone:** v1
- **Phase:** 2 — Living Football World & Career Backbone (complete pending on-device sign-off)
- **Plan:** 5 plans across 5 sequential waves, all complete with SUMMARYs; verification passed 5/5 programmatic (SC1 transfers, SC2 national team, SC3 awards rotation incl player, SC4 30y harness + live gala/summary cup consistency, SC5 6 leagues + cups + ROW)
- **Status:** Phase 02 verified (programmatic); on-device UAT pending
- **Progress:** [██████████] 100% plans (5/5); 250 tests green, tsc 0, sweep leak=0, 30y INFRA-05 harness exit 0

### Current Goal

Player can create a footballer and play one season-by-season career to completion on a save that survives an app restart — all atop the infrastructure that cannot be retrofitted (Zod save schema with schemaVersion + forward-only migrations, seeded PRNG, i18n discipline with no-raw-strings lint, ID-only content + dual-name build flag + CI sweep against real-name leakage, headless multi-decade harness scaffold, Expo dev-client cross-platform pipeline producing signed artifacts on every PR).

## Performance Metrics

| Metric | Current | Target | Notes |
|--------|---------|--------|-------|
| Phases complete | 0 | 7 | v1 |
| v1 requirements mapped | 57/57 | 57 | Roadmap |
| v1 requirements complete | 8 (INFRA-06 Android; iOS deferred) | 57 | INFRA-01 (live-app validated save, on-device confirmed), INFRA-02 (golden-enforced), INFRA-03, INFRA-04, CAR-01, WORLD-02, CAR-02, **INFRA-06** — EAS provisioned (project `14ddf460`, EXPO_TOKEN set), all 3 CI workflows GREEN on real GitHub CI, signed Android APK produced per-PR on EAS Cloud (`1baf68e5`); local dev-client also runs on emulator. iOS signed-artifact half deferred (Apple Developer Program enrollment) — the only remaining Phase-1 external dependency |
| Phase 1 success criteria met | 5/5 (iOS build deferred) | 5 | SC1+SC2+SC3+SC5 fully met (SC1/SC3 CONFIRMED ON-DEVICE 2026-05-20 Pixel_4 emulator; SC2/SC5 by tests). **SC4 MET on real GitHub CI** (Gabri780/FootballLegend private repo, 2026-05-20): all 3 workflows green on a clean clone — PR CI (lint/typecheck/jest-89/expo-export/sweep leak=0/harness:smoke), Harness, and **PR Build → signed Android APK produced on EAS Cloud** (build `1baf68e5`, https://expo.dev/artifacts/eas/4qhsCumGsE4FjqzjCeLySv.apk). Only the iOS signed-artifact half of SC4/INFRA-06 is deferred — needs Apple Developer Program enrollment ($99/yr), a launch-time external step. Non-blocking: GH actions on deprecated Node 20 (bump later) |
| Phase 1 plans executed | 8/8 | 8 | 01-01a + 01-03a + 01-01b code + 01-02 (Tasks 1-3) + 01-04a + INFRA-04 leak repair + 01-03b funnel + **01-04b season loop** |
| Phase 01 P04b | ~70min | 1 tasks | 23 files |

### Plan Execution Log

| Plan | Duration | Tasks | Files | Tests | Result |
|------|----------|-------|-------|-------|--------|
| 01-01a | ~40 min | 4 | 30+ | 19 passing | tsc 0, eslint 0 — INFRA-01..04 locked |
| 01-01b | ~1 session | 1 of 4 (code; Tasks 2-4 EAS deferred) | 7 created + 4 modified | 19 passing | tsc 0, eslint 0 — Walking Skeleton UI green; INFRA-03/04 done, INFRA-06 PARTIAL (EAS deferred) |
| 01-03a | ~25 min | 2 | 12 created + 4 modified | 34 passing | tsc 0, eslint 0 — CAR-01 + WORLD-02 + INFRA-04; PlayerV1 tightened to strict 28-key shape |
| 01-02 | ~30 min | 3 of 4 (Task 4 blocked) | 7 created + 2 modified | 34 passing | tsc 0, eslint 0 — CI/build/harness workflows + sweep + Dependabot + eas.json; sweep CAUGHT a real-name leak in the .hbc (contentProvider static import) |
| 01-04a | ~35 min | 1 | 18 created + 2 modified | 57 passing | tsc 0, eslint 0 — WORLD-02 + INFRA-02; pure-domain match engine (calendar/Poisson/NPC/EOS/ticks), SC5 per-match golden, WorldStateV1 expanded + fixture still validates. Season table top=72/bottom=28 pts (in target) |
| 01-03b | ~50 min | 1 of 2 (Task 2 deferred) | 21 created + 6 modified | 73 passing | tsc 0, eslint 0 — CAR-01 funnel: 5 screens + Card/ListRow/Pill/Bar + createCareer commits Player→HubStub + RawPlayerName validation; +16 funnel tests. Task 2 on-device SC1 playtest DEFERRED (EAS build + device) |
| 01-04b | ~70 min | 1 of 2 (Task 2 deferred) | 14 created + 9 modified | 81 passing | tsc 0, eslint 0 — CAR-02 + WORLD-02: real Hub replaces HubStub + 7 career screens + worldStore + advanceMatchday (Rng fromSnapshot/setRngState resume) + renewContract + 54-line flavor corpus; fullSeason (306 fixtures) + relaunchRoundTrip (SC3) integration tests; flavorKey from rng.flavor out of render path (SC5-safe). Save 413KB/season. Task 2 on-device season playtest DEFERRED (EAS build + device) |
| 01-05 | ~55 min | 2 | 6 created + 3 modified | 86 passing | tsc 0, eslint 0 — INFRA-02 + INFRA-06 (harness half): pure-Node balance harness (tools/balance-sim) + 3 CD-05 smoke invariants; harness:smoke real (was Plan-02 stub) + harness:long (30y, ~0.86s); SC5 career.golden.test.ts + frozen fixture (sha256 7a2b78…16ff) + saveRoundTripDeterminism (SC3∩SC5). 2 deviations (Rule 1 clubId stamp; Rule 3 eslint.config.js guard). 30y winners FEY21/PSV7/AJX2 |

## Accumulated Context

### Key Decisions Locked at Roadmap Time

1. **MVP mode:** Each phase must ship a vertical playable slice, never a horizontal technical layer. Phase 1 absorbs the heavy infrastructure load because retrofitting it later is documented as 10× more expensive.
2. **Four life systems launch together in Phase 3 at thin (~20%) depth**, sharing one EventEngine and condition DSL. They deepen together in Phase 6 via content scale-up. They do not silo across phases.
3. **Live spectator matches get their own dedicated phase (5)** because they are the highest design risk in the project and need playtesting attention.
4. **Submission-fragile work is last (Phase 7):** ads with consent ordering, RevenueCat IAP, cloud save, observability, rename-pass verification, sensitive content audit, store metadata, soft launch.
5. **Stack (locked by research):** Expo SDK 55 + React Native 0.83 + TypeScript + Zustand + react-native-mmkv + expo-sqlite + Zod + prando + i18next + AdMob + RevenueCat + Sentry + PostHog + Firebase Remote Config + EAS Build/Submit.
6. **Real names are a release blocker:** ID-only content scheme + dual-name build flag + CI sweep from Phase 1, never a "rename pass at the end."

### Decisions Locked During Execution (01-01a)

1. **react-native-mmkv v4 (Nitro)** — instances via `createMMKV({id})` factory (not `new MMKV()`); removal is `.remove(key)` (not `.delete()`); `MMKV` is a type-only export. PATTERNS.md examples were v3.
2. **jest pinned to ^29.7.0** (not the plan's ^30) — `jest-expo@55` ships jest-29 internals; jest 30 throws `clearMocksOnScope is not a function`. CI (Plan 02) must use jest 29.
3. **babel-preset-expo ~55.0.8** added as a top-level devDep (was only nested under `expo/`, unresolvable by the jest transform).
4. **Rng resume contract LOCKED** — `snapshot(): {seed:number, baseState:number}` / `static fromSnapshot({seed,baseState})`. Numeric seed (string seeds FNV-1a hashed); `baseState` = base-stream draw count (prando exposes no public state; uses `skip()` to fast-forward). Sub-streams seeded from `base.next().toString()` (raw float collapses prando to ~0.5).

### Decisions Locked During Execution (01-03a)

1. **Canonical 28 sub-stat key set anchored to the golden fixture** — `SUB_STATS_BY_FACE` uses `marking` (not `defAwareness`) and has NO `dribbling` sub-stat under the dribbling face, matching the committed `golden-career-v1.json`. The PLAN's prose listed 29 keys (a doc bug); anchoring to the fixture keeps T-03a-04 (fixture validates against tightened schema) satisfied. Specialty boosts Wall/Sweeper boost `marking`.
2. **`generatePlayer(input)` takes the Rng as a parameter** (never creates one — T-03a-03), consumes `rng.world` for ±3 jitter only. Baseline `BASE=60` + per-position deltas; tune deltas/BASE not jitter. All 50 position×specialty combos land OVR in [60,75] at age 17.
3. **PlayerV1.attributes.subStats tightened** from `z.record` to a strict 28-key `subStatsZodObject()` built from the single `SUB_STATS_BY_FACE` constant; persistence imports from domain (allowed by boundaries config).
4. **EXC fictional name = "RTM Red Black"** (vs FEY "RT Red White Stripes") — CD-08 red-kit disambiguation for the two red Rotterdam clubs. All 18 fictional names unique. League name "Eredivisie" kept (generic Dutch noun, not a trademark).

### Decisions Locked During Execution (01-04a)

1. **Live WorldState vs persisted WorldStateV1 split** — the in-memory domain `WorldState.calendar` is a `Calendar` CLASS instance (with `advance()`/`fixturesThisMatchday()`); the serialized `WorldStateV1.calendar` is a plain `{season,week,fixtures}` object. 01-04b's createCareer/save path owns the (de)serialization seam; `new Calendar(clubs, season, week, fixtures)` rebuilds from the persisted shape. Keeps the tick ergonomic without methods in the save blob.
2. **`resolveMatch(fixture, ctx:{squads,userPlayerId}, rng)` signature** (adapted from PATTERNS.md's `resolveMatch(f, clubs, rng)`) — the live world stores squads-by-club, and the player line needs a `userPlayerId`. Determinism intent preserved: consumes `rng.match` (home Poisson, away Poisson, then player-line rolls in fixed order); flavor deferred to `rng.flavor`. SC5 golden snapshot committed.
3. **NPC tier band sampled around the tier mean OVR directly** (78/73/68/64/60, stddev 5) with 0.4x position-delta emphasis + bounded re-sample (cap 3, T-04a-04). Tier-1 lands OVR avg [75,85]; tiers strictly order t1>t5. Reusing 01-03a's BASE=60 directly gave ~63 (too low).
4. **WorldStateV1 expanded additively + forward-only** — `squads/calendar/table/matchHistory` all `.optional()`, `tableState` RETAINED as `z.unknown().optional()`. The 01-01a `golden-career-v1.json` fixture validates with NO migration (`worldSchemaCompat.test.ts` proves it). **Phase-2 handoff:** a v1→v2 migration must deprecate `tableState` and make the new fields required (in-code comment flags this).
5. **Match constants need no tuning for Phase 1** — starter `HOME_ADVANTAGE_GOALS=0.3 / BASELINE_XG=1.3 / DIFF_SCALE=30` produce top=72 / bottom=28 pts over a season (RESEARCH.md target 70-80 / 20-30). `tickSeason.summary.avgAgeTopLeague` added for the 01-05 harness CSV.

### Decisions Locked During Execution (01-04b)

1. **flavorKey is RUNTIME-only** — lives on `AdvanceMatchdayResult` (the advanceMatchday return value passed to the Matchday screen via the route param), NOT on the FINAL 01-04a `MatchResultV1` schema (adding it would re-open the locked schema + golden snapshot). Computed inside advanceMatchday from `rng.flavor.nextInt(1, FLAVOR_COUNTS[class])` BEFORE returning — out of the UI render path AND off the persisted shape. SC5 preserved (rng.flavor independent of rng.match).
2. **worldStore holds the LIVE world but is NOT persisted** — the `calendar` is a `Calendar` class instance, so the store is an in-session live cache; the flattened plain `WorldStateV1` is mirrored into `careerStore.world` after each tick (which IS persisted via the MMKV adapter + the save envelope). Single durable source of truth = careerStore. `worldSerialization.toLiveWorld/toPersistedWorld` own the seam 01-04a flagged.
3. **advanceMatchday applies endOfSeasonDelta at week 34, NOT tickSeason** — the Hub advances one matchday per tap (D-11), so by week 34 the season is already simulated tick-by-tick; calling `tickSeason` (which itself loops 34 ticks) would double-simulate. Week 34 does only the season-boundary work: EOS delta + decrement contract + reset season stats + roll date. The plan prose said "call tickSeason"; the per-tap loop required only the boundary delta. `fullSeason.test.ts` proves the 34-tap path (306 fixtures, table complete, season 2 week 1).
4. **Save size measured = 413 KB after one full season** (under 500 KB MMKV comfort, D-15) — no Phase-1 SQLite split. CAVEAT: the 306-entry `matchHistory` grows ~410 KB/season; flagged for Phase 2 (PERS-02) to flush completed-season history into SQLite. Table top=71/bottom=19 pts (bottom 1 below the 20-30 target on this seed — mild flag for 01-05's harness, tune `DIFF_SCALE`/`HOME_ADVANTAGE_GOALS` if systematic).
5. **expo-constants NOT installed** (RULE 3 package-install exclusion) — Settings reads the app version via a static `app.json` import, no native module.

### Decisions Locked During Execution (01-05)

1. **harness:smoke body-only rewrite** — the CI script NAME is the stable seam; Plan 02's `harness.yml` + `ci.yml` were NOT edited. `harness:smoke` now runs `node --import tsx tools/balance-sim/run.ts --seed phase1-smoke --years 5`; added `harness:long` (30y stress) + `test:golden`.
2. **Boundaries guard in `eslint.config.js` (flat config), not `.eslintrc.js`** — the repo migrated to flat config in 01-01a (eslint@^10). Added a `tools/balance-sim/**` `no-restricted-imports` block blocking ui/stores/mmkv*/react/react-native. `npm run lint` only scans `src/`, so the guard is defensive; `npx eslint tools/balance-sim/` is clean.
3. **Season smoke invariant = `calendar.season === year + 2`** (post-tick) — createWorld starts at season 1; each tickSeason rolls past week 34 to the next season, so after the year-`y` iteration season = y+2. Documented in tools/balance-sim/README.md.
4. **`insertPlayerIntoSquad` stamps `clubId` on the user-player slot (Rule 1)** — the user `Player` has `contract.clubId` but no top-level `clubId`; squads serialize as `NpcPlayerV1[]` which REQUIRE `clubId`, so pre-fix any expanded world FAILED `SaveEnvelope.parse`. Resolver reads id/positionId/attributes only → determinism-neutral. The SC5 golden fixture exposed this.
5. **Save-round-trip determinism slice EXCLUDES `playerSeasonStats`** — by design (`rehydrateFromPayload`) per-season stats are not in the save envelope and reset on reload; they are reconstructible from the persisted matchHistory. The durable surface (attributes/OVR, contract, table, matchHistory, currentDate, rngState) is byte-identical across the MMKV round-trip.
6. **`Rng.snapshot()` returns `baseState:3` constantly** — ticks consume only the named sub-streams (match/world/flavor), never the base. advanceMatchday reconstructs a fresh Rng via fromSnapshot each tick, so per-tick determinism holds and matchHistory resumes byte-identically (proven by saveRoundTripDeterminism).
7. **Did NOT change match constants** — Phase 1 deliberately does NOT assert point totals (that is INFRA-05/Phase 2). The 01-04b bottom=19 single-seed observation is surfaced in the harness CSV for human review, not enforced; no invariant widened to mask it.
8. **~~NEW deferred (Phase-2 PERS): two unconnected save paths~~ — RESOLVED 2026-05-20 by INFRA-01 gap-closure (see below).** Previously: the live app wrote only via careerStore Zustand `persist`; `hydrateFromSave` validated a SaveEnvelope nothing in `src/` wrote. Now wired end-to-end.

### Decisions Locked During Execution (INFRA-01 gap-closure, 2026-05-20)

1. **ONE durable career save = the validated SaveEnvelope.** Chose Option B (explicit debounced subscriber) over routing Zustand-persist through MmkvSaveStore: `MmkvSaveStore.write()` is async (expo-crypto checksum) but Zustand `StateStorage.setItem` is sync — an explicit `careerSaveWriter` that builds the payload, rotates the backup (D-14), then `await`s the write is cleaner than swallowing the async, and D-14 rotation has no Zustand-persist hook. Zustand-persist is now `partialize`d to ONLY the in-funnel `playerDraft` (pre-commit pointer, never part of the SaveEnvelope) — `football-legend-zustand` is no longer a second silent career save.
2. **persistCareerSoon (debounce ~1s, D-13) / persistCareerNow (flush+await at natural breakpoints).** createCareer / advanceMatchday / renewContract / AppState-background now persist the committed slice through the envelope. Boot rehydrate (`hydrateFromSave` → `rehydrateFromPayload`) now actually fires because the app reads the same `football-legend-save` envelope it writes; D-16 corruption→backup→SaveUnreadable is reachable from the real boot path.
3. **The 01-05 squad-`clubId`/NPC-shape strip is the accepted persisted contract.** The user-player's `world.squads` copy validates as `NpcPlayerV1` (drops `weeklyWage`); the canonical Player record is `payload.player` and is re-inserted into the live squad by `ensureLiveWorld` on the next tick. The new end-to-end test asserts the DURABLE slice (player + table + matchHistory + calendar + date + rng) round-trips byte-identically, matching the frozen golden fixture's behavior.
4. **Tests:** added `tests/integration/livePersistenceWiring.test.ts` (3 cases: live write→hydrateFromSave→identical careerStore incl rngState; corrupt active→live D-14 backup fallback; persistCareerSoon debounce flush). Updated `saveRoundTripDeterminism.test.ts` to drain the live writer + clear the shared save store before its manual round-trip (advanceMatchday now writes `football-legend-save`). 89 tests (was 86; +3), tsc 0 / eslint 0, sweep clean, harness:smoke exit 0.

### Decisions Locked During Execution (01-02)

1. **Real-name sweep scans Hermes `.hbc` bytecode** (plan-instructed `.hbc`+`.bundle` extension addition) — this is what empirically CAUGHT a real leak: `src/content/contentProvider.ts` L5 does `import realNames from './internal/realNames.json'`, a static unconditional import that bundles ALL real names into the release `.hbc` regardless of `EXPO_PUBLIC_USE_REAL_NAMES`. Confirmed leaking even with the flag set to `false`. **Fix is architectural** (lazy/conditional import or Metro/Babel transform stripping `src/content/internal/**` for release) in 01-01a/01-03a's owned file — NOT Plan 02's scope. **ci.yml will be red until fixed.** This is the sweep doing its INFRA-04 job (PITFALLS #1 / T-02-02 / T-01b-01).
2. **eas.json CREATED by 01-02** (canonical development/preview/production triplet) because 01-01b deferred it; build.yml's `--profile preview` invocation + Task 3 acceptance both required it. preview+production `EXPO_PUBLIC_USE_REAL_NAMES: "false"`. `app.json.extra.eas.projectId` still `NOT SET` (EAS provisioning deferred).
3. **harness:smoke is a stub** (`echo ...; exit 0`); the stable script name is the CI seam — Plan 05 rewrites the body only, ci.yml/harness.yml unchanged.

### Active Todos

- [x] Execute Wave 2: 01-01b code scope (boot path, primitives, Origin screen, SaveUnreadable) — DONE, green
- [x] Execute Wave 3: 01-03a (domain attribute math + player generator + Eredivisie content) — DONE, green (CAR-01 + WORLD-02 + INFRA-04)
- [x] Execute Wave 3 remainder: 01-02 Tasks 1-3 (CI/build/harness workflows + real-name sweep + Dependabot + eas.json) — DONE, committed. Task 4 BLOCKED (below).
- [x] **REPAIR DONE (high priority):** fixed `src/content/contentProvider.ts` real-name leak via Metro `resolver.resolveRequest` (new `metro.config.js` + `src/content/emptyNames.js` stub) — when `EXPO_PUBLIC_USE_REAL_NAMES !== 'true'`, imports under `src/content/internal/**` resolve to `{}`. Commit `fbb5850`. Sweep proves leak=0 with flag off, leak=17 with flag on (teeth confirmed). Also fixed a false-positive bug in the sweep tool itself (`tools/realname-sweep/sweep.ts`). INFRA-04 now genuinely satisfied.
- [x] **DONE (2026-05-20):** 01-02 Task 4 — repo pushed to GitHub (Gabri780/FootballLegend, private), `EXPO_TOKEN` secret set, PR #9 opened; **all 3 workflows green on real CI** (PR CI + Harness + PR Build). build.yml narrowed to `--platform android` (iOS deferred). PR #9 squash-merged to main.
- [x] **DONE (2026-05-20):** 01-01b EAS provisioning — `eas init` ran (projectId `14ddf460-d6b5-435c-b692-efd0d943aa59`, owner `gabri780`); first dev-client built+installed on the Pixel_4 emulator via local `expo run:android`; on-device walking-skeleton/funnel/season playtests all confirmed by the user. EAS Cloud signed Android APK produced (`1baf68e5`). **Only iOS remains deferred** — needs Apple Developer Program enrollment ($99/yr), a launch-time step.
- [x] Execute 01-03b (funnel screens) — DONE, green (commit `ffcc63b`). 5-screen funnel + Card/ListRow/Pill/Bar + createCareer command commits a Player to careerStore and routes to HubStub; RawPlayerName validates the typed name; 16 funnel component tests. CAR-01 funnel capability delivered. Task 2 (on-device SC1 stopwatch + relaunch playtest) DEFERRED — needs the deferred EAS dev-client build + a Galaxy A14 5G/emulator (same root cause as the 01-01b/01-02 EAS deferrals).
- [x] Execute 01-04b (real career Hub replacing HubStub + season loop) — DONE, green (commit `fa8c440`). 7 career screens + worldStore + advanceMatchday/renewContract + 54-line flavor corpus; Rng resume contract wired (fromSnapshot/setRngState + flush each tick); flavorKey from rng.flavor out of render path (SC5-safe). CAR-02 + WORLD-02. fullSeason (306 fixtures) + relaunchRoundTrip (SC3) integration tests; 81/81 tests. Task 2 on-device season playtest DEFERRED (EAS build + device). **All 8 Phase-1 plans now code-complete.**
- [x] **DONE (on-device 2026-05-20):** 01-04b Task 2 + 01-03b Task 2 on-device playtests — run on the Pixel_4 Android emulator via local `expo run:android` dev-client. Confirmed by the user: walking-skeleton persistence (country pre-selects after kill/relaunch), full creation funnel fast (<2min, SC1), full season loop with EOS summary + attribute delta callouts + contract-renewal modal (fires at contract yearsRemaining=0, i.e. end of season 2 from the 2yr start), and mid-season force-kill/relaunch resumes the exact state (SC3). No bugs found (the delta card sits below the 18-row EOS table — scroll, not a defect).
- [x] Execute 01-05 (headless balance harness + SC5 golden) — DONE, green (commits `758e8d1` harness, `9153792` golden+round-trip). tools/balance-sim CLI + 3 CD-05 smoke invariants; harness:smoke real (was Plan-02 stub) + harness:long; career.golden.test.ts enforces SC5 (frozen fixture sha256 7a2b78…16ff); saveRoundTripDeterminism proves RNG resume across a real MMKV round-trip. 86/86 tests, tsc 0, eslint 0. ROADMAP phase 01 = Complete (8/8 summaries). INFRA-02 (golden-enforced) + INFRA-06 harness half. 2 deviations (clubId stamp; eslint.config.js guard). **ALL 8 Phase-1 plans now have SUMMARYs.**
- [x] **DONE (2026-05-20) — INFRA-04/CI clean-checkout real-name resolution gap-closure** (commits `1ea125e` + `dc76746`): tracked real-name-free stubs at the imported `internal/*.json` paths + gitignored `*.private.json` sidecars; Metro + jest redirect stub→sidecar only under `EXPO_PUBLIC_USE_REAL_NAMES=true`; sweep reads sidecar-first; `import/no-unresolved` ignore removed; `emptyNames.js` deleted. Proven on a simulated clean checkout: typecheck RED→GREEN, lint/jest(89)/export/sweep(leak=0)/harness:smoke all exit 0; teeth confirmed (flag-on leak>0, flag-off leak=0). SUMMARY: `01-GAP-ci-realnames-resolution-SUMMARY.md`. Unblocks INFRA-06/SC4 CI.
- [ ] **DEFERRED (Phase-2 PERS):** wire the two durable save paths — careerStore Zustand persist (the only path the app writes) does NOT flow through SaveEnvelope validation; App.tsx's hydrateFromSave validates a SaveEnvelope nothing in src/ writes. Logged in `deferred-items.md`. Natural home for the WorldStateV1 v1→v2 migration (deprecate tableState, make squads/calendar/table/matchHistory required).

### Blockers / Deferred

- **DEFERRED — 01-02 Task 4 (gate=blocking human-verify) — same root cause as the 01-01b EAS deferral.** Requires user-only actions, none possible in this environment: (1) push the project to a GitHub remote (none configured), (2) add `EXPO_TOKEN` as a repo secret (the Owner-scope Robot token from 01-01b Task 2 — not yet generated; EAS deferred), (3) open a smoke PR and confirm ci.yml / build.yml / harness.yml run live, (4) `app.json.extra.eas.projectId` still `NOT SET`. The workflows + sweep + eas.json are statically validated and locally exercised — that is the code-scope completion; only the live-PR confirmation is deferred. **Needs: GitHub remote + EXPO_TOKEN secret + smoke-PR validation. build.yml cannot run until EXPO_TOKEN + projectId exist; ci.yml will be RED until the INFRA-04 leak below is repaired.** Resume steps preserved verbatim in `01-02-SUMMARY.md` → "Task 4 — DEFERRED".
- **✓ RESOLVED — INFRA-04 CI clean-checkout import resolution (commits `1ea125e` + `dc76746`, 2026-05-20).** The prior fix (`fbb5850`, Metro redirect to `emptyNames.js` + whole-tree gitignore of `src/content/internal/**`) kept real names out of the bundle, but the gitignored internal pack was ABSENT on a fresh GitHub clone, so the static imports in `contentProvider.ts`/`leagueProvider.ts` failed to resolve — `tsc` RED (`TS2307`), and lint only green via an `import/no-unresolved` ignore that masked it; jest at risk too. Switched to **stubs + sidecars**: tracked real-name-free stubs committed at the imported paths (`realNames.json={}`, `countries.json={}`, `leagues/eredivisie.real.json`=ID-only, league `name`=`league.NL1`), real data moved to gitignored `*.private.json` sidecars (preserved, none lost), `.gitignore` narrowed to `src/content/internal/**/*.private.json`. Metro + jest redirect stub→sidecar only when `EXPO_PUBLIC_USE_REAL_NAMES=true` AND sidecar exists; sweep reads sidecar-first then `{}` stub; `import/no-unresolved` ignore removed; `emptyNames.js` deleted. PROVEN on a simulated clean checkout (sidecars moved out): typecheck RED→GREEN; lint/jest(89/89)/expo export/sweep(leak=0)/harness:smoke all exit 0. Teeth re-confirmed (flag-on export → sweep leak>0; flag-off-with-sidecars → leak=0). Determinism unchanged. **This is what makes ci.yml green on a fresh GitHub clone — unblocks INFRA-06/SC4 once the deferred GitHub remote + EXPO_TOKEN allow the workflow to run.**
- **✓ RESOLVED (superseded) — INFRA-04 real-name leak (commit `fbb5850`).** The original leak (static import of `realNames.json` in `contentProvider.ts` bundling real names into the release `.hbc`) was first fixed via a Metro `resolver.resolveRequest` redirect to an empty stub. That scheme is now SUPERSEDED by the stubs+sidecars gap-closure above (which also fixes the clean-checkout resolution the redirect-only approach left broken). Real-name exclusion remains proven by the sweep.
- **DEFERRED — EAS dev-client build (01-01b Tasks 2-4) — INFRA-06 PARTIAL.** User chose to DEFER (not abort) the EAS provisioning half of 01-01b. The code half is complete and verified (tsc 0, eslint 0, 19/19 tests). What remains, pending the user's Expo account: `eas login`/`eas init` (populates `app.json.extra.eas.projectId`, currently `NOT SET`), writing `eas.json` (the development/preview/production profile triplet — NOT yet created), generating an `EXPO_TOKEN` Robot user (Owner scope) for Plan 02's `build.yml`, provisioning the Android upload keystore, running the first `eas build --profile development --platform android`, and the on-device Walking Skeleton manual verification (boot → Origin → tap → kill → relaunch → pre-selected). **INFRA-06 is therefore only PARTIALLY satisfied** — phase verification must catch it as incomplete. CI workflows are Plan 02's job regardless. Resume steps are preserved verbatim in `01-01b-SUMMARY.md`.
- **Note (carried from 01-01a):** `ios/` native project not yet generated — Windows `expo prebuild` produces only `android/`; iOS scaffolds on macOS during EAS Build.

### Open Questions (deferred to plan-phase)

- Exact match-by-match trigger ruleset (CL R16+, WC/Euros KO confirmed; domestic cup finals threshold needs gameplay-design validation in Phase 5).
- Low-end Android validation device choice (research suggests Samsung Galaxy A14 or Moto G Play tier; lock in Phase 1 plan).
- Cloud save backend choice (iCloud + Play Games Services native vs custom backend; research strongly recommends native — confirm in Phase 1 plan so the persistence layer in Phase 4 hardens around it).
- Premium upgrade exact price point (~$3.99 BitLife-comparable; localize in Phase 7).
- Content tone calibration for sensitive themes (affairs, mental health) — Phase 3 content-design call before authoring scales in Phase 6.

## Session Continuity

### Last Session

- Executed **01-04b** (real career Hub + playable season loop — second observable user capability: play one season). **Last Phase-1 plan; all 8 now code-complete.**
  - CAR-02 / D-11 tap rhythm: Hub → Advance matchday → week summary (scoreline + MIN/G/A/RAT + flavor line) → Next → ×34 → EOS summary (totals + final 18-row table + off-season face deltas) → (year 2+) Contract Renewal modal (D-09 single fork) → next season.
  - 7 career screens (hub/player-card/sub-stats/matchday/eos-summary/contract-renewal + settings) on the existing primitives; HubStub replaced by the real Hub.
  - `advanceMatchday` command: `Rng.fromSnapshot(careerStore.rngState)` → `tickMatchday` → applyTickResult; week 34 → `endOfSeasonDelta` + EOS + decrement contract; `setRngState(rng.snapshot())` + MMKV flush after EACH tick (SC3 resume contract end-to-end).
  - flavorKey computed in advanceMatchday from `rng.flavor` (NOT rng.match), written to the runtime `AdvanceMatchdayResult` before render — SC5 determinism preserved, UI never touches the Rng.
  - `worldStore` (live WorldState) + `worldSerialization` seam (live Calendar class ↔ persisted plain object); flattened world mirrored into the persisted careerStore.world each tick.
  - `renewContract` command (2yr @ 1.5x wage on accept; yearsRemaining=0 on Wait — Phase-1 placeholder). 54-line flavor corpus (CD-09).
  - 1 feat commit `fa8c440` + metadata; tsc 0, eslint 0, 81/81 tests (was 73; +2 fullSeason CAR-02, +3 relaunchRoundTrip SC3, +3 career-screens). Sweep clean. Save 413KB/season; table top=71/bottom=19 pts.
  - 3 deviations (Rule 1: EOS uses endOfSeasonDelta not tickSeason to avoid double-sim; Rule 3: app.json import not expo-constants; Rule 2: flavorKey runtime-only off the FINAL schema) — see 01-04b-SUMMARY.
  - **Task 2 (on-device season playtest + matchday-17 relaunch) DEFERRED** — same EAS dev-client build + device root cause as prior plans; code scope proven by the CAR-02 + SC3 automated tests.

### Earlier This Phase (01-03b)

- Executed **01-03b** (character-creation funnel — first observable user capability).
  - CAR-01 funnel: Origin (search) → Position (10) → Specialty (5 cards w/ boost pills) → Starting Club (18 Eredivisie + tier pill) → Confirm (name TextInput + Random + summary + FIFA preview + Start career).
  - 4 UI primitives: Card / ListRow (48pt) / Pill / Bar (value-banded fill UI-SPEC L97-105).
  - `createCareer` command: generatePlayer(seed, draft) → `commitCareer` (atomic Player + world + rngState snapshot + draft clear) → MMKV flush → `resetTo('HubStub')` (01-04b changed this to 'Hub'). Navigates via `src/platform/navigationRef.ts` so commands never import `src/ui` (boundaries).
  - 1 feat commit `ffcc63b` + metadata; tsc 0, eslint 0, 73/73 tests (was 57, +16 funnel).
  - **Task 2 (on-device SC1 stopwatch + relaunch) DEFERRED** — needs the deferred EAS dev-client build + a device/emulator.

### Earlier This Phase (01-04a)

- Executed **01-04a** (pure-domain match engine + WorldStateV1 expansion).
  - WORLD-02: Calendar (Berger double round-robin, 306 fixtures), leagueTable aggregator, tickMatchday (Pattern 2) + tickSeason (avgAgeTopLeague in summary), createWorld + insertPlayerIntoSquad.
  - INFRA-02 / SC5: resolveMatch (CD-04 Poisson) consumes rng.match; `match.golden.test.ts` proves byte-identical per-match outcomes + committed snapshot.
  - D-07: generateClubSquad (tier-banded deterministic 25-player NPC squads, [75,85] tier-1 band). D-08: endOfSeasonDelta (minutes + age curve, clamps [1,99]).
  - WorldStateV1 expanded (squads/calendar/table/matchHistory .optional() + tableState retained); 01-01a golden fixture still validates (worldSchemaCompat.test.ts).
  - 1 feat commit `db9a30a` + metadata; tsc 0, eslint 0, 57/57 tests pass (was 34, +23 new). Season table top=72/bottom=28 pts.
  - 2 deviations (1 bug: resolveMatch ctx-object signature adaptation; 1 missing-critical: NPC tier-mean shift) — see 01-04a-SUMMARY.

### Earlier This Phase (01-03a)

- Executed **01-03a** (domain attribute math + deterministic player generator + Eredivisie content).
  - CAR-01: `generatePlayer` (28 sub-stats in [1,99], position-weighted OVR in [60,75], deterministic). TDD: RED `8307ebd` → GREEN `3e455d5`.
  - CD-02/CD-03: `SUB_STATS_BY_FACE` + `computeOvr` + `POSITION_FACE_WEIGHTS`; D-06 `applySpecialty`.
  - Tightened `PlayerV1.attributes.subStats` to a strict 28-key `subStatsZodObject()`; golden fixture still validates.
  - WORLD-02/INFRA-04: full 18-club Eredivisie roster (real gitignored + fictional public, red-kit disambiguated), 35-country origin list, `leagueProvider.loadLeague()`, funnel i18n copy. Commit `d879415`.
  - 3 commits + metadata; tsc 0, eslint 0, 34/34 tests pass (was 19, +15 new).
  - 3 deviations (2 doc-bug fixes: 29→28 key reconciliation + EXC name disambiguation, 1 tuning: BASE 58→60) — see 01-03a-SUMMARY.

### Earlier This Phase (01-01a)

- Executed **01-01a** (foundation trunk) — Tasks 3 & 4 (Task 1 scaffold + Task 2 package-legitimacy checkpoint were done previously; checkpoint approved that session).
  - Persistence trunk (INFRA-01): Zod `SaveEnvelope` + migrations + checksum + `MmkvSaveStore` + `hydrate()` D-16 path + Zustand `careerStore`/`uiStore` over a debounced MMKV adapter.
  - RNG (INFRA-02): seeded `Rng` with named streams + LOCKED `snapshot()`/`fromSnapshot()` resume contract.
  - i18n (INFRA-03): i18next 4-namespace init + en locale files; `no-literal-string` lint active.
  - Content (INFRA-04): dual-name `contentProvider`; `realNames.json` gitignored.
  - Theme tokens + `golden-career-v1.json` forward-compat anchor.
  - 9 atomic commits (8 Layer commits + plan metadata); tsc 0, eslint 0, 19/19 tests pass.
  - 4 auto-fixed deviations (MMKV v4 API, jest 29 pin, babel-preset-expo, prando string-seed) — see SUMMARY.

### Prior Sessions

- Planned Phase 1 via `/gsd-plan-phase 1` (research → UI-SPEC → validation → patterns → skeleton → plan)
  - Produced 8 executable plans across 6 waves (see `01-SKELETON.md` for wave table)
  - Resolved all 9 Claude's-discretion items: Eredivisie starter league, FIFA 6-face/28-substat model, position-weighted OVR formula, one-shot Poisson match math, CD-05 smoke invariants, Samsung Galaxy A14 5G device, SaveStore decorator cloud-save seam, PES-style fictional-naming convention, flavor-line corpus
  - Wrote RESEARCH.md, UI-SPEC.md, VALIDATION.md, PATTERNS.md, SKELETON.md, and 01-01a..01-05 PLAN.md files
- Enabled GSD community hooks (`hooks.community: true` in config.json) so STATE.md drift is flagged at session start and on every `.planning/` write

### Prior Sessions

- Gathered Phase 1 context via `/gsd-discuss-phase 1` — 16 decisions (D-01..D-16) + CONTEXT.md + DISCUSSION-LOG.md
- Initialized project (PROJECT.md)
- Defined v1 requirements (REQUIREMENTS.md — 57 requirements)
- Ran research (research/STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md, SUMMARY.md)
- Created roadmap (ROADMAP.md — 7 phases, mvp mode, all 57 requirements mapped)

### Next Session

- **Execute 01-05** (the headless balance harness — final Phase-1 plan by number, but the playable slice is complete): rewrite the `harness:smoke` script BODY (the CI seam name is stable; ci.yml/harness.yml unchanged) + new `tools/balance-sim/*`. Consumes `createWorld`/`tickSeason`/`tickMatchday` + the 01-04b resume contract verbatim; `career.golden.test.ts` exercises the save-round-trip determinism (the seam relaunchRoundTrip already proves at the store level). NO src/ edits — domain (01-04a) + loop (01-04b) are complete. Mild tuning flag from 01-04b: bottom-club totals land ~19 pts on some seeds (target 20-30) — the harness can confirm and `DIFF_SCALE`/`HOME_ADVANTAGE_GOALS` are the tuning knobs.
- **Then:** Phase 1 verification + the deferred user-account work — run 01-01b/01-02 EAS provisioning (`eas init` projectId + EXPO_TOKEN + first dev-client build), then the on-device playtests: 01-03b Task 2 (SC1 funnel stopwatch) + 01-04b Task 2 (one full season + matchday-17 force-kill/relaunch). Until the EAS build exists, INFRA-06 stays PARTIAL and SC1 is unmeasured — phase verification will flag both. SC2/SC3 are proven in code (EOS card + relaunch round-trip tests).
- Full vertical slice now playable end-to-end: create a footballer → play a season → EOS → contract renewal → next season, on a save that survives relaunch (proven by tests). `src/{persistence,stores,domain,i18n,content,ui,platform}` + `App.tsx`; 81 passing tests, tsc 0 / eslint 0, locked deps. The Rng resume contract (fromSnapshot/setRngState each tick) is the load-bearing SC3 capability 01-05's golden test exercises.

---
*State last reconciled 2026-05-20 after 01-04b complete (playable season loop — second observable user capability, CAR-02); ALL 8 Phase-1 plans now code-complete. Task 2 on-device playtests (01-03b SC1 + 01-04b season/relaunch) + EAS provisioning + GitHub-remote CI run still deferred pending the user's Expo account/device — INFRA-06 PARTIAL, SC1 unmeasured (SC2/SC3 proven in code).*
