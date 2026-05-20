---
phase: 2
slug: living-football-world-career-backbone
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-05-20
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | jest 29.x (unit/integration) + `tools/balance-sim` headless CLI (INFRA-05 invariants) |
| **Config file** | `jest.config.js` |
| **Quick run command** | `npm test` |
| **Full suite command** | `npm test && npm run harness:smoke` |
| **Estimated runtime** | ~30 seconds (jest) + ~1–3s (harness:smoke); `harness:long` 30y stress separate |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test && npm run harness:smoke`
- **Before `/gsd:verify-work`:** Full suite green + `npm run harness:long` (30y INFRA-05 invariants) green
- **Max feedback latency:** ~35 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-T1 | 02-01 | 1 | INFRA-05, WORLD-01 | T-02-01, T-02-03 | v1→v2 migration Zod-validated; RNG sub-streams zero base-draw drift | unit/golden | `npx jest tests/persistence/migrate_v1_v2.test.ts tests/domain/rng/subStreams.golden.test.ts tests/domain/career.golden.test.ts --bail` | ❌ Wave 0 (new) | ⬜ pending |
| 01-T2 | 02-01 | 1 | WORLD-01, INFRA-02 | T-02-03 | pure squad-role minutes (no RNG); per-league matchday derivation | unit | `npx jest tests/domain/world/multiLeague.test.ts tests/domain/career/squadRole.test.ts --bail` | ❌ Wave 0 (new) | ⬜ pending |
| 01-T3 | 02-01 | 1 | WORLD-01 | T-02-02 | dual-name stubs; zero real-name leak in public bundle | typecheck/lint/sweep | `npm run typecheck && npm run lint && npm run sweep:realnames` | ⚠️ sweep exists; new sidecars | ⬜ pending |
| 02-T1 | 02-02 | 2 | CAR-07, CAR-08, WORLD-05 | T-02-04 | extended contract Zod-validated; pure market-value/agent (no RNG) | unit | `npx jest tests/domain/career/marketValue.test.ts tests/domain/career/agent.test.ts tests/domain/career/contract.test.ts --bail` | ❌ Wave 0 (new) | ⬜ pending |
| 02-T2 | 02-02 | 2 | CAR-06 | T-02-05 | deterministic offers (rng.transfer only); loan trigger off minutesPlayed | golden/unit | `npx jest tests/domain/career/offers.golden.test.ts tests/domain/career/negotiation.test.ts --bail` | ❌ Wave 0 (new) | ⬜ pending |
| 02-T3 | 02-02 | 2 | CAR-06 | T-02-06, T-02-07 | RNG in command layer; counter input validated; dual-name club names | integration/i18n | `npm run test && npm run lint:i18n` | ⚠️ EXTEND careerStore test | ⬜ pending |
| 03-T1 | 02-03 | 3 | WORLD-03, WORLD-01 | T-02-08, T-02-09, T-02-10 | one shared bracket impl; worldClock pure; per-league domestic-cup champion deterministic; plausible continental champion | unit/golden | `npx jest tests/domain/competitions/worldClock.test.ts tests/domain/competitions/tournament.test.ts tests/domain/competitions/continental.test.ts tests/domain/competitions/domesticCup.test.ts --bail` | ❌ Wave 0 (new) | ⬜ pending |
| 03-T2 | 02-03 | 3 | CAR-09 | T-02-09 | call-up reads form-from-minutes; rng.callup/rng.intl only | unit | `npx jest tests/domain/career/callup.test.ts --bail` | ❌ Wave 0 (new) | ⬜ pending |
| 03-T3 | 02-03 | 3 | WORLD-03, WORLD-01, CAR-09 | T-02-08 | RNG in command layer; intl matches batched at milestones; bracket trees persisted | integration/i18n | `npm run test && npm run lint:i18n` | ⚠️ EXTEND careerStore test | ⬜ pending |
| 04-T1 | 02-04 | 4 | WORLD-05 | T-02-14 | per-position peak-age aging; rng.regen only; reuses sampleNormal | unit/golden | `npx jest tests/domain/progression/peakAge.test.ts tests/domain/world/namedStars.test.ts tests/domain/world/newgen.test.ts --bail` | ❌ Wave 0 (new) | ⬜ pending |
| 04-T2 | 02-04 | 4 | WORLD-04, WORLD-05 | T-02-13, T-02-14 | titles-won includes domestic cup (D-13/D-07); rng.award/rng.clubeval only; rotation + ordering invariants | unit | `npx jest tests/domain/world/awards.test.ts tests/domain/world/clubOverall.test.ts --bail` | ❌ Wave 0 (new) | ⬜ pending |
| 04-T3 | 02-04 | 4 | WORLD-04 | T-02-11, T-02-12 | dual-name star names; zero real-name leak; gala via contentProvider | typecheck/lint/sweep/test | `npm run typecheck && npm run lint && npm run lint:i18n && npm run sweep:realnames && npm run test` | ⚠️ EXTEND gala render test | ⬜ pending |
| 05-CP1 | 02-05 | 5 | INFRA-05 | T-02-SC | package legitimacy gate (expo-sqlite verified; better-sqlite3 gated) | manual checkpoint | n/a (blocking-human gate before optional dev-only install) | n/a | ⬜ pending |
| 05-T1 | 02-05 | 5 | INFRA-05, D-35, D-36 | T-02-15, T-02-16, T-02-18 | parameterized SQL only; SQLite behind port (domain/harness SQLite-free); live save <500 KB | unit/typecheck | `npx jest tests/persistence/historyStore.test.ts && npm run typecheck` | ❌ Wave 0 (new) | ⬜ pending |
| 05-T2 | 02-05 | 5 | INFRA-05, WORLD-05 | T-02-17, T-02-18 | full 7-invariant set over 30y; harness imports only src/domain/; multi-league golden | harness/golden | `npm run harness:long && npm run test:golden` | ⚠️ EXTEND run.ts + invariants.ts | ⬜ pending |
| 05-CP2 | 02-05 | 5 | INFRA-05 | T-02-17 | on-device wired-path verification (dev-client rebuild for expo-sqlite) | manual checkpoint | n/a (blocking on-device verification) | n/a | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

New test stubs created at the start of each plan (RED-first for `tdd="true"` tasks):

- [ ] `tests/persistence/migrate_v1_v2.test.ts` + `tests/domain/rng/subStreams.golden.test.ts` (02-01 T1)
- [ ] `tests/domain/world/multiLeague.test.ts` + `tests/domain/career/squadRole.test.ts` (02-01 T2)
- [ ] `tests/domain/career/marketValue.test.ts` + `agent.test.ts` + `contract.test.ts` (02-02 T1)
- [ ] `tests/domain/career/offers.golden.test.ts` + `negotiation.test.ts` (02-02 T2)
- [ ] `tests/domain/competitions/{worldClock,tournament,continental,domesticCup}.test.ts` (02-03 T1)
- [ ] `tests/domain/career/callup.test.ts` (02-03 T2)
- [ ] `tests/domain/progression/peakAge.test.ts` + `tests/domain/world/{namedStars,newgen}.test.ts` (02-04 T1)
- [ ] `tests/domain/world/awards.test.ts` + `clubOverall.test.ts` (02-04 T2)
- [ ] `tests/persistence/historyStore.test.ts` (02-05 T1)
- [ ] EXTEND `tools/balance-sim/invariants.ts` (3→7) + `run.ts` (N-league, 30y) + `tests/domain/career.golden.test.ts` (multi-league) (02-05 T2)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Full living-world on-device run (creation funnel, transfer inbox, call-up event, gala, mid-season relaunch) | INFRA-05 | Requires dev-client rebuild for the `expo-sqlite` native module; verifies the WIRED path Expo Go cannot host | 02-05 Checkpoint CP2: `npx expo run:android`, then the 6-step on-device script in the plan |
| Package legitimacy gate for optional dev-only `better-sqlite3` | INFRA-05 | Registry verification + human approval before any optional dev-only install | 02-05 Checkpoint CP1: verify on npmjs.com or choose the in-memory mock |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies (the two manual items are explicit blocking checkpoints in 02-05)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 35s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
