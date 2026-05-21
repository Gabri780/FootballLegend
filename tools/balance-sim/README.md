# Balance Simulation Harness

A headless, multi-decade simulation harness for FootballLegend. It boots the
pure-domain 6-league world, ticks N full seasons in a plain Node process (no
React Native, no Metro), dumps a per-year CSV, and asserts the full INFRA-05
invariant set after every season.

## Purpose

This is the longest-running protection against world-model drift (PITFALLS.md
Pitfall #4) and the LOCKED acceptance gate for INFRA-05 (SC4). It exists for two
reasons:

1. **Structural domain-purity proof.** The harness imports ONLY from
   `src/domain/` + `src/content/`. If anyone accidentally couples the simulation
   to `src/ui`, `src/stores`, the MMKV save store, OR the `expo-sqlite`
   `HistoryStore` (SQLite cannot run in pure Node — Pitfall #5), this CLI stops
   running under plain Node — failing loudly in CI.
2. **Balance signal.** The CSV is uploaded as a CI artifact so the per-season
   league winner, top-scorer tally, top-league average age, Ballon d'Or winner,
   continental champion, and league-strength order are human reviewable across
   many simulated years.

Phase 1 shipped THREE smoke invariants (CD-05). Phase 2 (INFRA-05 / D-38)
tightened to the full SEVEN-invariant set (see "The full INFRA-05 invariant set"
below). The harness fast-forwards **30 in-game years** of the 6-league world by
default with zero player input.

## Usage

```
node --import tsx tools/balance-sim/run.ts [--seed <string>] [--years <number>]
```

Defaults: `--seed phase1-smoke`, `--years 30` (INFRA-05 fast-forwards 30y).

npm scripts:

- `npm run harness:smoke` — `--seed phase1-smoke --years 5` (the every-PR CI run).
- `npm run harness:long` — `--seed phase1-long --years 30` (the full INFRA-05 run).

## CI integration

Invoked by `.github/workflows/harness.yml` on push to `main` and on
path-filtered PRs (paths: `src/domain/**`, `tools/balance-sim/**`) via
`npm run harness:smoke`. The workflow uploads `balance-sim-*.csv` as a build
artifact. The workflow file itself is owned by Plan 02 and is NOT edited by this
plan — only the `harness:smoke` script body changed (from a stub `exit 0` to the
real CLI invocation), keeping the CI seam stable.

## Output

Writes `balance-sim-{seed}-{years}y.csv` with the header:

```
year,top_scorer_goals,table_winner_id,player_avg_age_top_league,ballon_dor_winner,continental_champion,league_order
```

and exactly one data row per simulated year (`year` is 0-based). The CSV is
overwritten on each run. `league_order` is the leagues ranked by mean club
overall (pipe-separated), so a reviewer can eyeball the league-strength order
drift across decades.

## Exit codes

- `0` — clean: every INFRA-05 invariant held for all N simulated years.
- non-zero — an invariant threw. The error message names the failing invariant +
  the year (and the player ID + attribute for the attribute checks).

## The full INFRA-05 invariant set (D-38, LOCKED — 7 invariants)

Asserted after EACH `tickSeason` call (see `invariants.ts`). Invariants 5/6/7
carry cross-season context through the harness's `InvariantContext`:

1. **Attribute sanity** — no NaN / out-of-`[1,99]` on any active player (the
   user, every NPC in every club squad across all 6 leagues, AND every named
   star). Throws `NaN attr ...` or `Attr out of bounds: ...`.
2. **Season counter monotonic** — exactly one season advances per loop iteration.
   AFTER the year-`y` iteration the live calendar season is `y + 2` (year 0 →
   season 2, ...). A mismatch throws `Season drift: expected ... got ...`.
3. **No active players >40** except a small rare minority — enforced as a HARD
   age ceiling (no active player past 43, which would signal a broken retirement
   path) plus a population-fraction cap (over-40s stay ≤5% of all active players).
   The newgen model retires each player at their individual `retiresAtAge`, so a
   handful of 40-43yo players is realistic and allowed; an implausibly-old player
   or a geriatric population throws.
4. **Top-league average age ∈ [24,30]** — the AGGREGATE across ALL tier-1 clubs of
   all modeled leagues is held STRICTLY in `[24,30]` (the canonical SC4 metric;
   measured ~`[24.8,29.1]` over 30y). Each individual league's tier-1 subset is
   ALSO checked with a ±2.0 small-sample tolerance (FRA has only 2 tier-1 clubs,
   whose newgen-driven mean legitimately swings ~`[22.4,30.1]`).
5. **Ballon d'Or rotation plausible** — no single NPC wins more than 3 consecutive
   seasons over any 20-year window (a rolling winner ledger is scanned).
6. **League-strength ordering preserved** — no minnow league overtaking a giant
   league. The per-league mean club overall is frozen at year 0; any PAIR of
   leagues separated by a meaningful baseline gap (≥1.0) must never invert.
   Near-tied leagues (the tightly clustered Big-5 + NL1) may swap freely as noise.
7. **No implausible-minnow continental win** — the harness resolves the
   continental champion each season (`resolveContinental`, rng.cont) and asserts
   the champion's club overall is ≥64 (a tier-5 minnow cannot win the continental
   cup; a genuine giant-killing run by a mid-tier club is still allowed).

## Determinism golden

`npm run test:golden` (tests/domain/career.golden.test.ts) freezes BOTH the
Phase-1 single-league season AND the Phase-2 multi-league full-world `tickSeason`
(all 6 leagues + cups + awards + club-overall + aging + newgens). Two identical
seeds produce byte-identical multi-league careers (SC5 extended to the v2 world).

## Debugging a failing invariant

The error message includes the year + player ID + attribute. Re-run with the
same seed up to the year of failure and inspect the CSV:

```
node --import tsx tools/balance-sim/run.ts --seed <same-seed> --years <year-of-failure+1>
```

The pure-domain ticks are reproducible from the seed alone (deterministic RNG),
so a failure is always reproducible locally from the seed.

## Tuning loop

01-04b's SUMMARY observed end-of-season point totals around top=71 / bottom=19
on its seed (the CD-04 target band is top ~70-80, bottom ~20-30 — bottom was 1
point under the floor on that single seed). If the harness shows the bottom of
the table SYSTEMATICALLY below the target across many seeds, tune
`HOME_ADVANTAGE_GOALS` / `BASELINE_XG` / `DIFF_SCALE` in
`src/domain/match/oneShotResolver.ts`, re-run the harness, and verify the band.
Do NOT widen the invariant tolerance to hide a real imbalance — the Phase-1
smoke set deliberately does NOT assert on point totals (that is Phase-2
INFRA-05's job), so a single-seed off-by-one is observed in the CSV, not
enforced, until Phase 2.

## Phase-3 life sweep (CD-06 — SC2 ruin reachability + SC4 injury sanity)

After the football season sweep, `run.ts` runs a **multi-seed life sweep**: for
16 deterministic seeds it drives `runLifeBeat` over `--years` seasons (~10 monthly
life beats per season, the D-01 MONTHLY clock), threading the shipped event corpus
+ the monthly ledger (`settleMonth`), and asserts three LIFE invariants:

- **L1 — ruin REACHABLE-but-not-ubiquitous (SC2 / Pitfall 3).** At least one seed
  must reach `netWorth <= 0` (ruin is a real risk via the lavish-burn / divorce /
  investment chains) AND the ruined-seed fraction must stay below
  `RUIN_MAX_FRACTION` (most careers stay solvent). The sweep splits seeds into a
  RECKLESS quarter (modest wage + lavish lifestyle + high-jealousy partner + the
  riskier major-event choice) and a PRUDENT majority (top wage + normal lifestyle +
  the safe choice). Tune the **03-03 constants** (`LIFESTYLE_BURN`,
  `TAX_RATE_BY_COUNTRY`, the divorce/investment magnitudes in the event corpus),
  never the algorithm, until both bounds hold.
- **L2 — no NaN / OOB meters.** Every beat asserts reputation ∈ [0,100],
  mental ∈ [0,100], proneness ∈ [0,1], and a finite netWorth (which CAN be
  negative — ruin).
- **L3 — plausible injury rate (SC4).** A bounded fraction of player-seasons carry
  an injury (the harness models recovery as ~4 matchdays elapsed per life beat, so
  an injury is a bounded absence, not a permanent state). Outside
  `[INJURY_RATE_MIN, INJURY_RATE_MAX]` throws.

Observed (2026-05): `harness:long` (30y) ruin 31% / injury 24%; `harness:smoke`
(5y) ruin 44% / injury 56% — both within bounds (the shorter smoke sweep gives
injuries less time to heal across the fewer seasons, so its rate sits higher).

The life sweep imports `src/domain/` + the pure `tools/content-validate/loadEvents`
helper ONLY — never stores/ui/persistence-runtime (the same headless boundary the
football sweep preserves).
