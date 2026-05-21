---
phase: 03-four-life-systems-thin-integrated-slice
plan: 03
subsystem: life-money-image
tags: [money, image, reputation, sponsors, ledger, investments, deterministic, pure-domain]
dependency-graph:
  requires:
    - "03-01: LifeStateV3 schema (money/image sub-schemas, AssetV3T/InvestmentV3T/SponsorshipV3T)"
    - "03-01: Rng phase-3 sub-streams (rng.investment, rng.sponsor)"
    - "src/domain/economy/scales.ts (TIER_SCALES, clampTier)"
    - "src/content/leagueProvider.ts (league.country — the per-league tax key)"
  provides:
    - "settleMonth(money, leagueCountry, ctx) -> { netWorth, lines } — the lean per-league-tax ledger"
    - "buyAsset / sellAsset / totalUpkeep — bounded assets"
    - "resolveInvestment(inv, rng.investment) -> { payout, wipedOut } — deterministic bounded risk/reward"
    - "applyReputation / applyScandal (fame-amplified) / reputationTier — the 0-100 image score + sponsor gate"
    - "generateSponsorOffer / terminateOnCollapse / tickSponsors — reputation-gated, pay-over-time, break-on-collapse"
  affects:
    - "03-05 (wiring): consumes settleMonth + the sponsor/investment functions at the monthly beat"
    - "03-02 (apply_* effect hooks): the reputation/money mutations these expose"
    - "03-07 (content + harness): tunes the STARTER constants against the ruin-reachability oracle"
tech-stack:
  added: []
  patterns:
    - "scales.ts tunable-constant-table discipline (tune the CONSTANTS, never the algorithm)"
    - "RNG injected as a Prando sub-stream parameter (never Math.random — T-03-07)"
    - "lines reconcile to the netWorth delta (no silent rounding leak) for the UI ledger view"
key-files:
  created:
    - src/domain/life/money/ledger.ts
    - src/domain/life/money/assets.ts
    - src/domain/life/money/investments.ts
    - src/domain/life/image/reputation.ts
    - src/domain/life/image/sponsors.ts
    - tests/unit/life/ledger.test.ts
    - tests/unit/life/investments.test.ts
    - tests/unit/life/reputation.test.ts
    - tests/unit/life/sponsorTermination.test.ts
  modified: []
decisions:
  - "settleMonth takes a lightweight SettleContext { lifestyle: tag, extraordinaryDebit? } rather than the schema's health.lifestyle {diet,training} — the burn is driven by a lifestyle TAG + a one-off debit (divorce), keeping the ledger pure and decoupled from the health sub-object the plan's prose loosely referenced"
  - "Ledger lines ALWAYS reconcile to the netWorth delta (netWorth = start + sum(lines)) so the UI breakdown can never disagree with the total"
  - "resolveInvestment reads exactly 2 draws (wipe roll, then multiplier sample) regardless of outcome, so the rng.investment stream position is stable + reproducible"
  - "Sponsor tier (1-4, SponsorshipV3) maps to the economy wage band (TIER_SCALES 1-5) via SPONSOR_TIER_TO_WAGE_BAND so a tier-4 reputation deal pays the most; sponsor pay = 0.5x the equivalent wage band (a deal, not a salary)"
  - "reputationTier thresholds 75/55/35 (tier 4/3/2, else 1); scandal hit = SCANDAL_BASE_HIT*severity*(1 + fame/100*FAME_AMP_K) — fame-amplification is multiplicative (D-10)"
metrics:
  duration: ~35 min
  completed: 2026-05-21
  tasks: 3
  files: 9
  tests-added: 37
---

# Phase 3 Plan 03: Money & Image Life-System Math Summary

The Money and Image life systems as pure, deterministic TypeScript — the "resource pair" where Image gates Sponsors gates Money: a lean net-worth ledger with per-league tax + lifestyle burn + asset upkeep (net worth can go negative — risk of ruin), bounded assets + risk/reward investments, a single 0-100 reputation score with fame-amplified scandals, and reputation-gated sponsorships that pay over time and break on collapse (the SC3 Image→Sponsors→Money cascade math).

## What Was Built

**Task 1 — Money ledger + assets + investments** (`feat 36bcce4`)
- `ledger.ts`: `settleMonth(money, leagueCountry, ctx)` credits wage take-home (`weeklyWage * 4.33 * (1 - TAX_RATE_BY_COUNTRY[country])`) + active sponsor income, debits a lifestyle burn + asset upkeep + an optional extraordinary one-off (divorce). Returns the new `netWorth` (CAN be negative) + an itemized `lines: {labelKey, amount}[]` breakdown that reconciles exactly to the delta. `TAX_RATE_BY_COUNTRY` keyed by `country.*` ids (ENG 0.45 / ESP 0.47 / ITA 0.43 / GER 0.45 / FRA 0.45 / NL 0.49 — STARTER values) + `DEFAULT_TAX_RATE` fallback.
- `assets.ts`: `buyAsset` (resale strictly below purchase, per-kind upkeep) / `sellAsset` / `totalUpkeep` for house/car/luxury (D-19).
- `investments.ts`: `resolveInvestment(inv, rng.investment)` — a deterministic, BOUNDED roll: a wipe-out chance keyed by kind, else a multiplier sampled in `[minMultiplier, maxMultiplier]`. Can multiply (payout > principal) OR wipe out (payout 0). `makeInvestment` factory with per-kind tuning bands.

**Task 2 — Reputation + fame-amplified scandals + tiers** (`feat 2e4ed9b`)
- `reputation.ts`: `applyReputation(rep, signals)` — bounded weighted movement (performance/sponsorPresence/socialActivity), capped ±20/beat, clamped [0,100]. `applyScandal(rep, fame, severity)` — fame-amplified hit (a higher-fame player loses MORE for the same severity, D-10/LIFE-IMG-04). `reputationTier(rep): 1|2|3|4` — threshold bands gating sponsor tiers (D-11/D-20).

**Task 3 — Reputation-gated sponsorships + collapse termination** (`feat 9dd096a`)
- `sponsors.ts`: `generateSponsorOffer(maxTier, performance, rng.sponsor)` — gated so a low-reputation player gets no top-tier offer; pay scaled off `TIER_SCALES`; multi-beat duration (pays over time, LIFE-MONEY-03). `terminateOnCollapse(sponsors, reputation)` — drops any deal whose tier exceeds the current `reputationTier` (the SC3 break-on-collapse cascade). `tickSponsors` ages deals and expires at 0.

## Verification

- `npx jest tests/unit/life/ledger.test.ts tests/unit/life/investments.test.ts tests/unit/life/reputation.test.ts tests/unit/life/sponsorTermination.test.ts` — **37/37 pass** (16 + 12 + 9; ledger.test.ts holds both ledger + asset assertions).
- `tests/domain/career.golden.test.ts` — **still passes** (no football-loop wiring; golden determinism unaffected).
- `tsc --noEmit` — **0 errors**.
- `npm run lint` — **exit 0** (pure-domain modules, no boundary violations).

### Acceptance criteria met
- `TAX_RATE_BY_COUNTRY` keyed by `country.*`; ENG-vs-ESP take-home difference asserted ✓
- `settleMonth` returns netWorth + itemized `lines` ✓
- A ruin path is reachable (netWorth driven < 0 in a test) — SC2 unit-level evidence ✓
- `resolveInvestment` deterministic + can both multiply and wipe out across seeds — LIFE-MONEY-04 ✓
- Higher-fame player takes a larger scandal hit (fame-amplification asserted) — LIFE-IMG-04 / D-10 ✓
- `reputationTier` maps 0-100 → 1-4 at band boundaries; reputation clamped [0,100] ✓
- Sponsor offers reputation-tier gated (low-rep → no top-tier offer); deals pay over time; `terminateOnCollapse` returns terminated deals on collapse — SC3 cascade evidence ✓

## Deviations from Plan

### Auto-fixed / design decisions (no Rule 4 architectural changes)

**1. [Rule 3 - Blocking] jest `testPathIgnorePatterns` excludes `.claude/` — local test runs overridden**
- **Found during:** Task 1 RED run.
- **Issue:** `jest.config.js` has `testPathIgnorePatterns: [..., '/\\.claude/']` (correct for `main` — it excludes leftover worktree copies, per MEMORY). Because this worktree lives under `.claude/worktrees/`, jest matched the absolute path and collected ZERO tests.
- **Fix:** Did NOT edit `jest.config.js` (the pattern is correct for the merge target). Ran local verification with `--testPathIgnorePatterns "/node_modules/" "/android/" "/ios/"` to override. After merge to `main`, the tests run normally (they are no longer under `.claude/`).
- **Files modified:** none (invocation-only override).

**2. [Design] `settleMonth` context shape**
- The plan's prose typed the 3rd arg as `lifestyle: LifeLifestyleT` ("scaled by lifestyle tag + partner spend"). The actual `LifeStateV3.health.lifestyle` is `{ diet, training }` enums — not a burn tag. Chose a lightweight `SettleContext { lifestyle: 'modest'|'normal'|'lavish', extraordinaryDebit? }` so the ledger stays pure and burn-focused; 03-05's wiring derives the tag + the divorce debit when it calls in. This honors the plan's intent (lifestyle burn + a divorce debit drive ruin) without coupling the ledger to the health sub-object.

## Threat Surface

No new threat surface beyond the plan's `<threat_model>`. Zero packages installed (T-03-SC mitigated). Determinism (T-03-07) preserved: `resolveInvestment` / `generateSponsorOffer` read only the injected `rng.investment` / `rng.sponsor` sub-streams, asserted same-seed reproducible. Risk-of-ruin balance (T-03-09) left to the 03-07 harness oracle (Pitfall 3) — this plan only proves ruin is REACHABLE at the unit level, not its final rate.

## Known Stubs

None. All five modules are fully wired pure functions consumed by 03-05/03-02/03-07; no placeholder data, no empty returns flowing to UI.

## Self-Check: PASSED

- Created files (all FOUND): src/domain/life/money/{ledger,assets,investments}.ts, src/domain/life/image/{reputation,sponsors}.ts, tests/unit/life/{ledger,investments,reputation,sponsorTermination}.test.ts
- Commits (all FOUND): 36bcce4, 2e4ed9b, 9dd096a
