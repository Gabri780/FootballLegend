# Balance Simulation Harness

A headless, multi-decade simulation harness for FootballLegend. It boots the
pure-domain world, ticks N full seasons in a plain Node process (no React
Native, no Metro), dumps a per-year CSV, and asserts a small set of smoke
invariants after every season.

## Purpose

This is the longest-running Phase-1 protection against world-model drift
(PITFALLS.md Pitfall #4). It exists for two reasons:

1. **Structural domain-purity proof.** The harness imports ONLY from
   `src/domain/`. If anyone accidentally couples the simulation to `src/ui`,
   `src/stores`, or the MMKV save store, this CLI stops running under plain
   Node — failing loudly in CI.
2. **Balance signal.** The CSV is uploaded as a CI artifact so the per-season
   league winner, top-scorer tally, and top-league average age are human
   reviewable across many simulated years.

Phase 1 ships only THREE smoke invariants (CD-05). Phase 2 (INFRA-05) tightens
to the full invariant set (see "Phase-2 invariant additions" below).

## Usage

```
node --import tsx tools/balance-sim/run.ts [--seed <string>] [--years <number>]
```

Defaults: `--seed phase1-smoke`, `--years 10`.

npm scripts:

- `npm run harness:smoke` — `--seed phase1-smoke --years 5` (the every-PR CI run).
- `npm run harness:long` — `--seed phase1-long --years 30` (local stress run).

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
year,top_scorer_goals,table_winner_id,player_avg_age_top_league
```

and exactly one data row per simulated year (`year` is 0-based). The CSV is
overwritten on each run.

## Exit codes

- `0` — clean: every smoke invariant held for all N simulated years.
- non-zero — an invariant threw. The error message names the failing invariant +
  the year (and the player ID + attribute for the attribute checks).

## The three Phase-1 smoke invariants (CD-05)

Asserted after EACH `tickSeason` call (see `invariants.ts`):

1. **No NaN / out-of-bound attributes** on any active player — the user-player
   AND every NPC in every club squad. Each face value + sub-stat must be a finite
   number in `[1,99]`. Throws `NaN attr ...` or `Attr out of bounds: ...`.
2. **Season counter monotonic** — exactly one season advances per loop iteration.
   `createWorld` initializes the calendar at season 1, and each `tickSeason`
   advances past week 34, rolling the calendar to the next season. So AFTER the
   year-`y` iteration the live calendar season is `y + 2` (year 0 → season 2,
   year 1 → season 3, ...). The invariant asserts exactly this; a mismatch throws
   `Season drift: expected ... got ...`.
3. **Player always has a contract** — `player.contract.clubId !== null`. Phase 1
   has no transfer market (Phase 2 CAR-06), so the user stays at their initial
   club for every simulated year; this invariant must always hold.

## Phase-2 invariant additions (DEFERRED — do NOT add in Phase 1)

INFRA-05 tightens the set with:

- (d) top-league average age stays in `[24,30]`.
- (e) Ballon d'Or rotation plausible — no single NPC monopolizes for more than 3
  consecutive seasons in a 20-year sim.
- (f) league-strength ordering preserved — top-tier clubs don't sink to the
  bottom over the long run.
- (g) no implausible-minnow continental wins (Phase 2 ships continental
  competitions).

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
