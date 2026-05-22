---
phase: 5
slug: spectator-drama-live-match-engine
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-05-22
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Derived from `05-RESEARCH.md` §Validation Architecture.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Jest 29 (`jest-expo@55` ships jest-29 internals) + `@testing-library/react-native` |
| **Config file** | `jest-expo` preset (existing) |
| **Quick run command** | `npx jest <file> -x` |
| **Full suite command** | `npm test` + `npm run harness:smoke` / `npm run harness:long` |
| **Estimated runtime** | ~quick <30s · full suite ~existing baseline (518 tests) + new |

---

## Sampling Rate

- **After every task commit:** Run `npx jest <touched-file> -x` (sub-30s) — PLUS the golden test (`npx jest match.golden.test.ts -x`) whenever RNG/streams are touched.
- **After every plan wave:** Run `npm test` (full unit) + `npm run harness:smoke`.
- **Before `/gsd:verify-work`:** Full suite + `npm run harness:long` green; `node tools/realname-sweep/sweep.ts` leak=0.
- **Max feedback latency:** ~30 seconds (per-task quick run).

---

## Per-Task Verification Map

> Seed mapping from RESEARCH §"Phase Requirements → Test Map". The planner refines Task IDs/waves to match the final PLAN.md breakdown.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 5-xx | — | — | CAR-03 | — | Trigger ruleset + D-04 must-play gate fires live; else aggregate | unit | `npx jest src/domain/competitions/__tests__/liveTrigger.test.ts -x` | ❌ W0 | ⬜ pending |
| 5-xx | — | — | CAR-03 | — | Opt-in (D-02) flags live without altering outcome | unit | `npx jest src/stores/commands/__tests__/watchLive.test.ts -x` | ❌ W0 | ⬜ pending |
| 5-xx | — | — | CAR-04 | — | `buildLiveTimeline` emits 8–15 beats; goal beats == scoreline; never exceeds | unit | `npx jest src/domain/match/__tests__/liveTimeline.test.ts -x` | ❌ W0 | ⬜ pending |
| 5-xx | — | — | CAR-04 | — | Synthesized `PlayerLineV1` shape valid + position-weighted rating | unit | `npx jest src/domain/match/__tests__/synthesizeLine.test.ts -x` | ❌ W0 | ⬜ pending |
| 5-xx | — | — | CAR-04 | T-info-disclosure | Beat copy resolves via `t()`; zero real names | integration | `npx jest` i18n + `node tools/realname-sweep/sweep.ts` | ❌ W0 | ⬜ pending |
| 5-xx | — | — | CAR-05 | — | Shootout kick-by-kick deterministic; player's-turn detection (D-15) | unit | `npx jest src/domain/match/__tests__/shootout.test.ts -x` | ❌ W0 | ⬜ pending |
| 5-xx | — | — | CAR-05 | T-input-validation | Penalty math balanced (good choice ≠ guaranteed goal; plausible ranges) | unit (statistical) | `npx jest src/domain/match/__tests__/penalty.test.ts -x` | ❌ W0 | ⬜ pending |
| 5-xx | — | — | CAR-05 / CD-06 | — | Structural single-input guard: only `player-penalty` beat mounts a chooser | component | `npx jest src/ui/screens/__tests__/liveMatch.guard.test.tsx -x` | ❌ W0 | ⬜ pending |
| 5-xx | — | — | SC5 | T-integrity | Aggregate-vs-live distributions match within tolerance (1k matches) | harness | `npm run harness:long` (extended) | ⚠️ extend balance-sim | ⬜ pending |
| 5-xx | — | — | Determinism | T-integrity | Existing goldens stay byte-identical after `liveMatch` stream added | golden | `npx jest match.golden.test.ts -x` + multi-league golden | ✅ exists (stay green) | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/domain/competitions/liveTrigger.ts` + test — CAR-03 LOCKED trigger predicate (SC1)
- [ ] `src/domain/match/liveTimeline.ts` + test — CAR-04 beat synthesis (pure core)
- [ ] `src/domain/match/synthesizeLine.ts` + test — CAR-04 synthesized `PlayerLineV1`
- [ ] `src/domain/match/shootout.ts` + `penalty.ts` + tests — CAR-05
- [ ] `src/domain/rng/index.ts` — add `PHASE5_SUBSTREAMS = ['liveMatch']` + stream + `RngBundle` entry (zero base draws)
- [ ] `tools/balance-sim` — SC5 aggregate-vs-live distribution comparison invariant (CD-07)
- [ ] `src/i18n/locales/en/live.json` — beat-copy variant pools (D-18) + chrome copy
- [ ] Component test harness for the live route single-input guard (CD-06)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| ≥3 outside playtesters rate ≥3/5 late-KO matches "exciting" | SC4 | Subjective playtest bar — cannot be automated | Recruit ≥3 testers; play 5 late-KO live matches each; record exciting-rating per match |
| ≥50fps / no-jank live screen + shootout on low-end Android | SC5 (perf half) | Physical low-end device (Galaxy A14 tier) deferred per D-18; emulator proxy only | Profile live screen + auto-paced beats + shootout on device when available; PARTIAL until then |

*The statistical-consistency half of SC5 is automated (harness); the perf half is device-pending (D-18).*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
