---
phase: 3
slug: four-life-systems-thin-integrated-slice
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-05-21
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | jest ^29.7.0 (jest-expo@55 ships jest-29 internals) + @testing-library/react-native |
| **Config file** | jest config via the jest-expo preset (package.json); `testPathIgnorePatterns` excludes `.claude/worktrees/` |
| **Quick run command** | `npx jest <path> -x` (single file, fail-fast) |
| **Full suite command** | `npm test` (~250 tests today) + `npm run harness:long` (30y sweep) + `npm run test:golden` |
| **Estimated runtime** | quick single-file ~3-8s; full `npm test` ~60-90s; `npm run harness:long` ~30-60s |

---

## Sampling Rate

- **After every task commit:** Run the relevant single-file `npx jest <file> -x`
- **After every plan wave:** Run `npm test` (full jest suite) + `tsc` 0 + `npm run lint` 0 + `npm run sweep:realnames` (leak=0)
- **Before `/gsd:verify-work`:** Full suite green + `npm run harness:long` exit 0 (with the new life invariants) + `npm run test:golden` (re-frozen additively)
- **Max feedback latency:** ~8 seconds (single-file quick run)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 03-01-01 | 01 | 1 | CONTENT-01 | T-03-01 / T-03-02 | Zod allow-list parses valid events, rejects unknown ops (injection-proof DSL) | unit | `npx jest tests/unit/events/dsl.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-01-02 | 01 | 1 | CONTENT-01 | T-03-03 | v2→v3 migration stamps a valid complete `life` block; SaveEnvelopeV3 validates | unit | `npx jest tests/unit/migrate_v2_v3.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-02-01 | 02 | 2 | CONTENT-01 | T-03-04 | Read-model is RNG-free; `evalCondition` exhaustive over the allow-list (organic gating) | unit | `npx jest tests/unit/events/evaluate.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-02-02 | 02 | 2 | CONTENT-01 | T-03-04 | `applyEffects` exhaustive; ordered cascade steps; generic arcs/flags (no per-arc branch) | unit | `npx jest tests/unit/events/apply.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-02-03 | 02 | 2 | CONTENT-01 | T-03-05 | Selection deterministic from the seed; ≤1 major/beat; variant pick reproducible | unit | `npx jest tests/unit/events/select.test.ts tests/unit/events/engine.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-03-01 | 03 | 2 | LIFE-MONEY-01/05 | T-03-08 | Ledger settlement deterministic; ruin path reachable (≤0 net worth) | unit | `npx jest tests/unit/life/ledger.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-03-02 | 03 | 2 | LIFE-MONEY-03/04 | T-03-09 | Reputation collapse terminates active sponsors; investment risk/reward deterministic | unit | `npx jest tests/unit/life/sponsorTermination.test.ts tests/unit/life/investment.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-03-03 | 03 | 2 | LIFE-IMG-01 | T-03-10 | Reputation moves on scandal/performance/sponsor (single 0-100, clamped) | unit | `npx jest tests/unit/life/reputation.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-04-01 | 04 | 2 | LIFE-REL-02 | T-03-11 | Affair discovery cumulative, deterministic + grounded (same seed → same beat) | unit | `npx jest tests/unit/life/affairRisk.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-04-02 | 04 | 2 | LIFE-REL-04 | T-03-11 | Divorce settlement debits ledger + hits mental (cascade); deterministic | unit | `npx jest tests/unit/life/divorce.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-04-03 | 04 | 2 | LIFE-IMG-05 | T-03-12 | Beef arc binds a `world.namedStars` rival + recurs | unit | `npx jest tests/unit/life/beef.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-04-04 | 04 | 2 | LIFE-HEALTH-05 | T-03-12 | Surgery vs conservative outcome variance (deterministic via rng) | unit | `npx jest tests/unit/life/surgery.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-05-01 | 05 | 3 | LIFE-MONEY-01, CONTENT-01 | T-03-15 | Life slice persists in SaveEnvelopeV3; rehydrate round-trips the life block | integration | `npx jest tests/integration/lifePersistenceWiring.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-05-02 | 05 | 3 | LIFE-HEALTH-01 | T-03-13 | Injured player removed from N matchdays (availability gated on recoveryMatchdaysRemaining) | integration | `npx jest tests/integration/injuryAvailability.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-05-03 | 05 | 3 | CONTENT-01 (SC5 determinism) | T-03-16 | Career with life beats byte-identical from a seed (golden re-frozen additively) | golden / integration | `npx jest tests/integration/lifePersistenceWiring.test.ts tests/persistence/career.golden.test.ts -x` ; `npm run test:golden` | ⚠️ extend existing | ⬜ pending |
| 03-06-01 | 06 | 4 | LIFE-REL-01, LIFE-MONEY-01/02, LIFE-IMG-01, LIFE-HEALTH-01/03 | T-03-17 | Life tab renders the four systems; hidden attrs (jealousy/loyalty/proneness) never shown | component | `npx jest tests/ui/lifeTab.test.tsx -x` | ❌ W0 | ⬜ pending |
| 03-06-02 | 06 | 4 | LIFE-IMG-01 (SC1) | T-03-17 | Cascade card renders ordered color-coded steps; modal choice dispatches resolveLifeEvent | component | `npx jest tests/ui/cascadeCard.test.tsx -x` | ❌ W0 | ⬜ pending |
| 03-07-01 | 07 | 5 | CONTENT-01 | T-03-20 / T-03-21 | `validate` CLI fails on unknown op / missing locale key / missing variant / bad id; real-name sweep clean | integration | `npx jest tests/integration/contentValidate.test.ts -x` | ❌ W0 | ⬜ pending |
| 03-07-02 | 07 | 5 | LIFE-REL-01..05, LIFE-MONEY-01..05, LIFE-IMG-01..05, LIFE-HEALTH-01..05 | T-03-20 / T-03-22 | ≥150 events, allow-list-only, key-only; LIFE-REL-03 (children) + LIFE-REL-05 (family) events FIRE over a multi-year sweep | integration | `npx jest tests/integration/contentValidate.test.ts -x && npm run validate:content` | ❌ W0 | ⬜ pending |
| 03-07-03 | 07 | 5 | LIFE-MONEY-05, LIFE-HEALTH-01 (SC2/SC4) | T-03-23 | Harness over 30y: ruin reachable-but-not-ubiquitous, no NaN/OOB, plausible injury rate | harness | `npm run harness:long` | ⚠️ extend existing | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `tests/unit/events/dsl.test.ts` — DSL allow-list parse/reject (CONTENT-01)
- [ ] `tests/unit/events/evaluate.test.ts` — read-model + exhaustive condition evaluator
- [ ] `tests/unit/events/apply.test.ts` — effect applier + ordered cascade steps + generic arcs (03-02 Task 2)
- [ ] `tests/unit/events/select.test.ts` — deterministic event selection
- [ ] `tests/unit/events/engine.test.ts` — `runLifeBeat` orchestrator
- [ ] `tests/unit/migrate_v2_v3.test.ts` — migration safety (Pitfall 5)
- [ ] `tests/unit/life/ledger.test.ts` — ledger settlement + ruin reachability
- [ ] `tests/unit/life/sponsorTermination.test.ts` — reputation-collapse → sponsor termination
- [ ] `tests/unit/life/investment.test.ts` — investment risk/reward determinism
- [ ] `tests/unit/life/reputation.test.ts` — reputation movement (clamped 0-100)
- [ ] `tests/unit/life/affairRisk.test.ts` — cumulative deterministic discovery roll
- [ ] `tests/unit/life/divorce.test.ts` — divorce settlement → ledger + mental cascade
- [ ] `tests/unit/life/beef.test.ts` — beef arc bound to a `world.namedStars` rival
- [ ] `tests/unit/life/surgery.test.ts` — surgery-vs-conservative outcome variance
- [ ] `tests/integration/injuryAvailability.test.ts` — the football-loop injury-gating seam (Pitfall 2)
- [ ] `tests/integration/lifePersistenceWiring.test.ts` — WIRED-path verification (Pitfall 6) — extend the existing `livePersistenceWiring.test.ts`
- [ ] `tests/integration/contentValidate.test.ts` — the `validate` CLI gate (SC5)
- [ ] `tests/ui/lifeTab.test.tsx` — Life tab render + hidden-attr absence
- [ ] `tests/ui/cascadeCard.test.tsx` — narrated cascade card (SC1)
- [ ] Extend `tools/balance-sim/run.ts` + `invariants.ts` — life-system invariants (CD-06)
- [ ] Extend `tests/persistence/career.golden.test.ts` + `tests/fixtures/career.golden.json` ADDITIVELY (empty/seeded `life` block + new checksum)
- Framework install: none — jest + harness + @testing-library/react-native already present.

---

## Manual-Only Verifications

All phase behaviors have automated verification.

*(Phase 3 is pure-TS domain math + a functional UI tested via @testing-library/react-native; per `workflow.human_verify_mode` the polished-shell visual pass is deferred to Phase 4. No behavior in this phase lacks an automated check.)*

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 8s (single-file quick run)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-05-21
