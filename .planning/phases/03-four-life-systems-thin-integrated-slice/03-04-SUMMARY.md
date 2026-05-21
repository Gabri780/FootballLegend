---
phase: 03-four-life-systems-thin-integrated-slice
plan: 04
subsystem: life-systems-relationships-health
tags: [relationships, health, affair, divorce, beef, injury, mental, surgery, deterministic, pure-domain]
requires:
  - "schema: PartnerV3T / ChildV3T / InjuryStateV3T / LifeStateV3 / NamedStarV2T (03-01)"
  - "rng: rng.lifeRoll / rng.affairRisk / rng.injuryRoll sub-streams (03-01)"
  - "content: randomNames.json fictional pool (dual-name pipeline)"
  - "domain: peakAge ageCurve + endOfSeasonDelta aging seam (02-04 — modulated, not replaced)"
provides:
  - "generatePartner(rng): procedural partner (5 visible + 2 hidden attrs, deterministic)"
  - "discoveryRisk(arc, fame, jealousy) + rollDiscovery(risk, rng): cumulative deterministic affair-discovery"
  - "settleDivorce(netWorth, marriageLengthBeats, hasChildren): proportional split + alimony + mental hit (ruin path)"
  - "startBeef/escalateBeef/coolBeef: named-rival stateful arc bound to world.namedStars"
  - "rollInjury + decrementRecovery + lifestyleDeclineMultiplier: injury engine in MATCHDAYS with proneness drift"
  - "applyMental + formModifier: soft bounded mental meter (non-determinant)"
  - "resolveSurgery/resolveConservative: surgery-vs-conservative outcome variance"
affects:
  - "03-05 wiring (injury<->matchday availability seam; apply_* effect hooks call these)"
  - "03-02 engine (apply.ts effect handlers fan out to these pure functions)"
  - "03-07 content (affair/divorce/beef/injury/surgery events compose the DSL verbs over these)"
tech-stack:
  added: []
  patterns:
    - "Pure deterministic domain math (state, input, rng) — RNG injected via passed Prando sub-stream, never rng.world (Pitfall 1)"
    - "Tunable-constant tables (TIER_SCALES discipline — tune CONSTANTS, never the formula)"
    - "Recovery denominated in MATCHDAYS not months (Pitfall 2 — the football-clock availability seam)"
key-files:
  created:
    - src/domain/life/relationships/partner.ts
    - src/domain/life/relationships/affair.ts
    - src/domain/life/relationships/divorce.ts
    - src/domain/life/relationships/beef.ts
    - src/domain/life/health/injury.ts
    - src/domain/life/health/mental.ts
    - src/domain/life/health/surgery.ts
    - tests/unit/life/affairRisk.test.ts
    - tests/unit/life/divorce.test.ts
    - tests/unit/life/beef.test.ts
    - tests/unit/life/injury.test.ts
    - tests/unit/life/surgery.test.ts
  modified: []
decisions:
  - "Partner names read randomNames.json directly with the PASSED sub-stream (not pickRandomName, which forces rng.world) — keeps the SC5 match stream untouched (Pitfall 1) while staying dual-name-safe"
  - "Beef arcData is number-only (intensity + rivalIndex) to fit ArcStateV3.data Record<string,number>; rivalId returned alongside for binding"
  - "decrementRecovery clears the injury (returns null) at zero matchdays; a lasting injury's mark is the proneness drift applied at roll time, not a permanent absence"
metrics:
  duration: ~8 min
  completed: 2026-05-21
  tasks: 3
  files: 12
  tests_added: 35
---

# Phase 3 Plan 04: Relationships & Health Life-System Math Summary

Built the Relationships and Health life-system math as pure deterministic TypeScript: procedural partners (5 visible / 2 hidden attrs), the cumulative affair-discovery risk curve, proportional divorce settlement as a risk-of-ruin path, the beef stateful arc bound to a named rival, the injury engine with hidden injury-proneness drift and recovery in matchdays, the soft mental-health meter, and the surgery-vs-conservative decision with outcome variance — all SYSTEMS-FIRST (D-00b), unit-tested, with no event content yet.

## What Was Built

### Task 1 — Procedural partners + affair-discovery + divorce (commit 62dccab)
- `partner.ts` — `generatePartner(rng: Prando)`: 5 visible (affection/fame/spend/personality/wantsChildren) + 2 hidden (jealousy/loyalty) attrs sampled deterministically; name via the fictional `randomNames.json` pool read with the passed sub-stream (dual-name discipline). A `jealous` personality skews hidden jealousy high. Validates against `PartnerV3` (D-12 / LIFE-REL-01).
- `affair.ts` — `discoveryRisk(arc, fame, partnerJealousy)`: the cumulative formula `base + fame*k1 + recklessness*k2 + beatsHidden*k3 + partnerJealousy*k4`, clamped to [0,1], rising monotonically with each input (D-14 / Pitfall 4). `rollDiscovery(risk, rng.affairRisk)` is deterministic. `beDiscreet(arc)` lowers exposure (the end/discreet action).
- `divorce.ts` — `settleDivorce(netWorth, marriageLengthBeats, hasChildren)`: split fraction ramps min(0.15)→max(0.5) over a saturation window, so a long high-net-worth marriage reaches a ruin-magnitude split (≥40% asserted, SC2); alimony scales with the split and is raised by child support; a fixed mental hit. Pure, no RNG (D-16 / LIFE-REL-04).

### Task 2 — Beef stateful arc (commit 0bb3443)
- `beef.ts` — `startBeef(namedStars, rng)`: picks a `rivalId` deterministically FROM `world.namedStars` (D-31 reuse — binds by id, never invents an NPC); returns `arcData` with `intensity` + `rivalIndex`. `escalateBeef`/`coolBeef` move `intensity` across beats; an escalation surfaces a `reputationDelta` (the recurring media event, LIFE-IMG-05). Defensive empty-roster guard. Pure, RNG injected (D-15).

### Task 3 — Injury engine + mental + surgery (commit 611f631)
- `injury.ts` — `rollInjury(proneness, load, age, rng.injuryRoll)`: probability modulated by the hidden proneness (dominant), load, and age; recovery set in `recoveryMatchdaysRemaining` by severity (minor 2 / moderate 6 / serious 14 / careerThreatening 30 — **matchdays, not months**, Pitfall 2). A serious+ injury with bad luck returns `pronenessDelta > 0` (permanent drift, D-22). `decrementRecovery(injury)` is the matchday tick (03-05 calls it in advanceMatchday). `lifestyleDeclineMultiplier(diet, training)` is a MILD ±15%-bounded multiplier on the existing decline curve (D-23 — modulates, never replaces).
- `mental.ts` — `applyMental(mental, signals)`: soft, bounded [0,100] movement on divorce/scandal/injury/success/relationship/rest (D-24). `formModifier(mental)`: a ±0.1 non-determinant form nudge so mental never decides a match.
- `surgery.ts` — `resolveSurgery` vs `resolveConservative`: distinct deterministic outcome distributions — surgery longer recovery + lower lasting-effect/recurrence + less proneness drift; conservative faster/cheaper + higher recurrence (D-25 / LIFE-HEALTH-05).

## Deviations from Plan

None — plan executed exactly as written. The one judgment call (partner names read `randomNames.json` directly with the passed sub-stream rather than via `pickRandomName`) was explicitly anticipated by the plan's `read_first` note ("note it uses rng.world — partner generation should use a passed sub-stream") and is not a deviation.

## Verification

- `npx jest tests/unit/life/{affairRisk,divorce,beef,injury,surgery}.test.ts` — **35/35 pass**
- `tsc --noEmit` — **0 errors**
- `npm run lint` (eslint src/ --max-warnings 0) — **0** (only pre-existing boundaries-plugin deprecation warnings on stderr; exit 0; pure-domain modules import only zod/prando/schema types)
- `npm run sweep:realnames` — **leak=0** (partner/rival generation references only the fictional pool + stable ids)
- golden determinism (`career.golden.test.ts` + `match.golden.test.ts`) — **8/8 pass, byte-identical** (no football-loop wiring; new modules are pure additive)

> Note: the repo `npm test`/`test:golden` scripts skip this worktree because `testPathIgnorePatterns` excludes `\.claude\` (worktrees live under `.claude/worktrees/`). Tests were run with `--testPathIgnorePatterns` overridden + `--runTestsByPath`; on the main checkout after merge they collect normally.

## Acceptance Criteria

- [x] `discoveryRisk` rises monotonically with each of fame, recklessness, beatsHidden, partnerJealousy (D-14)
- [x] Discovery roll deterministic (same seed → same outcome) (Pitfall 4 / INFRA-02)
- [x] `settleDivorce` proportional split + alimony; ruin-magnitude split reachable (SC2 / LIFE-REL-04)
- [x] `generatePartner` uses the dual-name pipeline (rawName from the fictional pool, no raw real-name text)
- [x] `startBeef` returns a rivalId that is a member of the passed namedStars (D-31)
- [x] Beef intensity escalates/cools across beats (D-15); escalation yields a reputation effect (LIFE-IMG-05)
- [x] High-proneness player injures more often (D-22); recovery in MATCHDAYS by severity (Pitfall 2 / LIFE-HEALTH-01)
- [x] Serious injury can permanently raise proneness (D-22)
- [x] Surgery vs conservative differ deterministically (D-25 / LIFE-HEALTH-05)
- [x] `applyMental` soft + bounded (D-24 / LIFE-HEALTH-03)
- [x] lint 0; tsc 0; sweep leak=0; golden preserved

## Commits

- `62dccab` feat(03-04): procedural partners + affair-discovery risk + divorce settlement
- `0bb3443` feat(03-04): beef stateful arc bound to a named rival (D-15)
- `611f631` feat(03-04): injury engine + mental meter + surgery variance (D-21/22/24/25)

## Self-Check: PASSED

All 7 source files + 5 test files exist on disk. All 3 task commits present in `git log`. 35 life tests + 8 golden tests green; tsc 0; lint 0; sweep leak=0.
