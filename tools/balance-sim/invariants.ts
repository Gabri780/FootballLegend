import type Prando from 'prando';
import type { WorldState, Player, NpcPlayer, NamedStar, Award, PlayerLine, Fixture } from '../../src/domain/entities';
import { loadLeague } from '../../src/content/leagueProvider';
import { deriveClubOveralls } from '../../src/domain/world/clubStrength';
import { tierFromOverall } from '../../src/domain/world/clubOverall';
import { Rng } from '../../src/domain/rng';
import { resolvePlayerLine, type SquadMember } from '../../src/domain/match/playerLine';
import { synthesizeLine, type SynthesizeAttrs } from '../../src/domain/match/synthesizeLine';
import type { BracketTieV2T, PlayerLineV1T } from '../../src/persistence/schema';

/**
 * The FULL INFRA-05 hard invariant set (D-38, LOCKED by the roadmap — SC4). The
 * headless balance harness asserts all SEVEN after EVERY simulated season of the
 * 6-league world. Phase 1 shipped only the first three smoke invariants; Phase 2
 * (this file) tightens to the full set.
 *
 * The full set (02-RESEARCH.md §"Validation Architecture"):
 *   1. Attribute sanity   — no NaN / out-of-[1,99] on any active player.
 *   2. Season monotonic   — exactly one season per loop iteration.
 *   3. No active players >40 except a small named allow-list (rare exceptions).
 *   4. Top-league average age ∈ [24,30] per modeled league's tier-1 clubs.
 *   5. Ballon d'Or rotation — no NPC wins >3 consecutive seasons over any 20y window.
 *   6. League-strength ordering preserved — the league ranking by mean club overall
 *      stays stable across 30y (no minnow league overtaking a giant league).
 *   7. No implausible-minnow continental win — the continental champion's club
 *      overall/tier is within a plausible band (a tier-5 minnow cannot win).
 *
 * Invariants 5 + 6 + 7 need cross-season context (a rolling Ballon d'Or ledger,
 * the baseline league order, the season's continental champion). The harness owns
 * a mutable `InvariantContext` it threads through each call.
 *
 * Each invariant throws an Error whose message names the failing condition + the
 * year, so a CI failure points straight at the offending season + entity.
 */

/** The 6 face values + every sub-stat must be a finite number in [1,99]. */
const FACE_KEYS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const;

/**
 * Invariant 3 — "no active players >40 except a small allow-list of rare named
 * exceptions" (D-38). Real football has a handful of 40-43yo players (especially
 * keepers); the newgen model retires each player at their individual `retiresAtAge`
 * (up to 45 in the schema), so a SMALL fraction legitimately plays past 40. The
 * invariant guards against IMPLAUSIBLE aging two ways:
 *   (a) a HARD age ceiling — NO active player may exceed AGE_CEILING (a 44+yo on
 *       the pitch is implausible and signals a broken retirement path); and
 *   (b) a population FRACTION cap — over-40 players must stay a rare minority
 *       (≤ OVER_40_MAX_FRACTION of all active players), not become the norm.
 */
const AGE_CEILING = 43;
const OVER_40_MAX_FRACTION = 0.05;
/** Invariant 4 — the locked top-league average-age band (SC4). */
const AVG_AGE_MIN = 24;
const AVG_AGE_MAX = 30;
/**
 * Invariant 4 — small-sample tolerance for the PER-LEAGUE tier-1 average. The
 * canonical "top league" metric (the AGGREGATE across ALL tier-1 clubs of all
 * leagues) is held STRICTLY in [24,30] and is the SC4 signal — measured over 30y
 * it stays in ~[24.8,29.1]. A single league's tier-1 subset can be as small as 2
 * clubs (FRA — ~50 players), whose newgen-driven season-to-season variance swings
 * the per-league mean across ~[22.4,30.1] with NO broken aging. This epsilon (band
 * [22,32]) catches a genuinely broken league (a depopulated 18yo squad, or a 35+yo
 * geriatric league) while ignoring legitimate small-sample noise.
 */
const AVG_AGE_LEAGUE_EPS = 2.0;
/** Invariant 5 — the LOCKED max consecutive Ballon d'Or wins for any single NPC. */
const MAX_CONSECUTIVE_BALLON_DOR = 3;
/**
 * Invariant 7 — the plausible continental-champion overall floor. A continental
 * winner whose club overall sits below this (a clear minnow) is implausible. The
 * club-overall scale is [40,90] (tierFromOverall buckets 1-5); a champion should
 * comfortably be a tier-1/2 club. Floor set to the tier-3 boundary so a genuine
 * giant-killing run is allowed but a tier-5 minnow win throws.
 */
const CONTINENTAL_MIN_OVERALL = 64;

function checkPlayerAttributes(p: Player | NpcPlayer | NamedStar, year: number): void {
  const attrs = p.attributes;
  for (const k of FACE_KEYS) {
    const v = attrs[k];
    if (typeof v !== 'number' || Number.isNaN(v)) {
      throw new Error(`NaN attr ${k} on ${p.id} year ${year}`);
    }
    if (v < 1 || v > 99) {
      throw new Error(`Attr out of bounds: ${p.id}.${k} = ${v}`);
    }
  }
  for (const [k, v] of Object.entries(attrs.subStats)) {
    if (typeof v !== 'number' || Number.isNaN(v)) {
      throw new Error(`NaN attr ${k} on ${p.id} year ${year}`);
    }
    if (v < 1 || v > 99) {
      throw new Error(`Attr out of bounds: ${p.id}.${k} = ${v}`);
    }
  }
}

/**
 * Invariant 6 — the minimum baseline mean-overall GAP between two leagues for the
 * "ordering preserved" check to apply. Leagues separated by less than this are a
 * statistical TIE (the Big-5 + NL1 cluster within ~1 point of each other) and may
 * freely swap ranks as season-to-season noise; only a meaningful gap (a genuine
 * giant vs minnow league) must never invert (SC4 "no minnow league overtaking a
 * giant league"). Calibrated against the observed cluster (~0.5–1.0 spread).
 */
const LEAGUE_ORDER_GAP = 1.0;

/**
 * The mutable cross-season state invariants 5 + 6 carry between iterations. The
 * harness creates ONE of these and threads it through every assertInvariants call.
 */
export interface InvariantContext {
  /**
   * Invariant 5 — the rolling Ballon d'Or winner ledger: the winner id per
   * season index. A 20-season sliding window is scanned for >3 consecutive wins.
   */
  ballonDorLedger: string[];
  /** Invariant 6 — the baseline per-league mean club overall at year 0. */
  baselineLeagueMeans: Record<string, number> | null;
}

/** Create a fresh InvariantContext for a harness run. */
export function createInvariantContext(): InvariantContext {
  return { ballonDorLedger: [], baselineLeagueMeans: null };
}

/** Per-league mean club overall (the league-strength signal). */
function leagueMeans(state: WorldState): Record<string, number> {
  const overalls = deriveClubOveralls(state);
  const means: Record<string, number> = {};
  for (const [id, league] of Object.entries(state.leagues)) {
    let sum = 0;
    let n = 0;
    for (const clubId of league.clubs) {
      const o = overalls[clubId];
      if (o !== undefined) {
        sum += o;
        n++;
      }
    }
    means[id] = n === 0 ? 0 : sum / n;
  }
  return means;
}

/** The longest run of consecutive identical winners in the ledger window. */
function maxConsecutive(ledger: string[]): { id: string; run: number } {
  let best = { id: '', run: 0 };
  let curId = '';
  let curRun = 0;
  for (const w of ledger) {
    if (w && w === curId) {
      curRun++;
    } else {
      curId = w;
      curRun = w ? 1 : 0;
    }
    if (curRun > best.run) best = { id: curId, run: curRun };
  }
  return best;
}

export interface AssertInvariantsArgs {
  state: WorldState;
  player: Player;
  year: number;
  /** The season's Ballon d'Or winner id (from the season summary awards). */
  ballonDorWinnerId: string;
  /** The season's continental champion club id (resolved by the harness). */
  continentalChampionId: string;
  /** Cross-season context (mutated in place by invariants 5 + 6). */
  ctx: InvariantContext;
}

/**
 * Assert the full 7-invariant INFRA-05 set after a `tickSeason`. `year` is the
 * 0-based harness loop index; `player` is the post-EOS user-player.
 *
 * Season semantics (unchanged from Phase 1): AFTER the year-`y` iteration the live
 * world's calendar season is `y + 2` (year 0 → season 2, …). The harness README
 * documents this off-by-two explicitly.
 */
export function assertInvariants(args: AssertInvariantsArgs): void {
  const { state, player, year, ballonDorWinnerId, continentalChampionId, ctx } = args;

  // (1) Attribute sanity — the user-player AND every NPC across ALL leagues AND
  //     every named star.
  checkPlayerAttributes(player, year);
  for (const league of Object.values(state.leagues)) {
    for (const squad of Object.values(league.squads)) {
      for (const npc of squad) checkPlayerAttributes(npc, year);
    }
  }
  for (const star of state.namedStars) checkPlayerAttributes(star, year);

  // (2) Season monotonic — exactly one season advanced per iteration.
  const playerLeague = Object.values(state.leagues).find((l) =>
    l.clubs.includes(player.contract.clubId),
  );
  const season = playerLeague?.calendar.season ?? Object.values(state.leagues)[0]?.calendar.season;
  if (season !== year + 2) {
    throw new Error(`Season drift: expected ${year + 2}, got ${season}`);
  }

  // (3) No active players >40 except a small rare minority (D-38). Enforced as a
  //     hard age ceiling (no implausibly-old player) + a population-fraction cap
  //     (over-40s stay a rare minority, not the norm).
  let over40 = 0;
  let total = 0;
  for (const league of Object.values(state.leagues)) {
    for (const squad of Object.values(league.squads)) {
      for (const npc of squad) {
        total++;
        if (npc.age > 40) over40++;
        if (npc.age > AGE_CEILING) {
          throw new Error(
            `Active player past age ceiling ${AGE_CEILING} (year ${year}): ${npc.id} is ${npc.age}`,
          );
        }
      }
    }
  }
  for (const star of state.namedStars) {
    total++;
    if (star.age > 40) over40++;
    if (star.age > AGE_CEILING) {
      throw new Error(
        `Active named star past age ceiling ${AGE_CEILING} (year ${year}): ${star.id} is ${star.age}`,
      );
    }
  }
  if (total > 0 && over40 / total > OVER_40_MAX_FRACTION) {
    throw new Error(
      `Too many active players >40 (year ${year}): ${over40}/${total} = ${((over40 / total) * 100).toFixed(1)}% > ${(OVER_40_MAX_FRACTION * 100).toFixed(0)}%`,
    );
  }

  // (4) Top-league average age ∈ [24,30] (SC4). The canonical metric is the
  //     AGGREGATE across ALL tier-1 clubs of ALL modeled leagues (the stable,
  //     large-sample "top league" population) — held STRICTLY in [24,30]. Each
  //     individual league's tier-1 subset is ALSO checked, but with a small
  //     epsilon for small-sample variance (FRA has only 2 tier-1 clubs).
  let aggSum = 0;
  let aggCount = 0;
  for (const [leagueId, league] of Object.entries(state.leagues)) {
    const meta = loadLeague(`league.${leagueId}`);
    const tier1 = new Set(meta.clubs.filter((c) => c.tier === 1).map((c) => c.id));
    let sum = 0;
    let count = 0;
    for (const [clubId, squad] of Object.entries(league.squads)) {
      if (!tier1.has(clubId)) continue;
      for (const m of squad) {
        sum += m.age;
        count++;
      }
    }
    if (count === 0) continue; // a league with no tier-1 clubs modeled — skip.
    aggSum += sum;
    aggCount += count;
    const avg = sum / count;
    if (avg < AVG_AGE_MIN - AVG_AGE_LEAGUE_EPS || avg > AVG_AGE_MAX + AVG_AGE_LEAGUE_EPS) {
      throw new Error(
        `Top-league avg age out of [${AVG_AGE_MIN},${AVG_AGE_MAX}]±${AVG_AGE_LEAGUE_EPS} for ${leagueId} year ${year}: ${avg.toFixed(2)}`,
      );
    }
  }
  if (aggCount > 0) {
    const aggAvg = aggSum / aggCount;
    if (aggAvg < AVG_AGE_MIN || aggAvg > AVG_AGE_MAX) {
      throw new Error(
        `Aggregate top-league avg age out of [${AVG_AGE_MIN},${AVG_AGE_MAX}] year ${year}: ${aggAvg.toFixed(2)}`,
      );
    }
  }

  // (5) Ballon d'Or rotation plausible — no NPC wins >3 consecutive seasons over
  //     any 20-year window. Append this season's winner, then scan the trailing
  //     20-season window for an over-long consecutive run by a single (non-empty) id.
  ctx.ballonDorLedger.push(ballonDorWinnerId);
  const window = ctx.ballonDorLedger.slice(-20);
  const { id: streakId, run } = maxConsecutive(window);
  if (streakId && run > MAX_CONSECUTIVE_BALLON_DOR) {
    throw new Error(
      `Ballon d'Or monopoly (year ${year}): ${streakId} won ${run} consecutive seasons (>${MAX_CONSECUTIVE_BALLON_DOR})`,
    );
  }

  // (6) League-strength ordering preserved — no minnow league overtaking a giant
  //     league (SC4). Freeze the per-league mean overall at year 0; thereafter, for
  //     every PAIR of leagues separated by a MEANINGFUL baseline gap (≥
  //     LEAGUE_ORDER_GAP — a genuine strength difference, not a near-tie), assert
  //     their relative order has NOT inverted. Near-tied leagues (the tightly
  //     clustered Big-5 + NL1) may swap ranks freely as season noise; only a real
  //     giant-vs-minnow inversion throws.
  const means = leagueMeans(state);
  if (ctx.baselineLeagueMeans === null) {
    ctx.baselineLeagueMeans = means;
  } else {
    const base = ctx.baselineLeagueMeans;
    const ids = Object.keys(base);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i];
        const b = ids[j];
        const gap = base[a] - base[b];
        if (Math.abs(gap) < LEAGUE_ORDER_GAP) continue; // near-tie — order is noise.
        // a was meaningfully stronger than b (gap>0) or weaker (gap<0) at baseline.
        const stillOrdered = gap > 0 ? means[a] >= means[b] : means[a] <= means[b];
        if (!stillOrdered) {
          throw new Error(
            `League-strength ordering inverted (year ${year}): ${a}(${means[a].toFixed(1)}) vs ${b}(${means[b].toFixed(1)}), baseline ${base[a].toFixed(1)}/${base[b].toFixed(1)}`,
          );
        }
      }
    }
  }

  // (7) No implausible-minnow continental win — the continental champion's club
  //     overall must be in a plausible band (a tier-5 minnow cannot win). An empty
  //     id (no continental resolved this season) is skipped.
  if (continentalChampionId) {
    const overalls = deriveClubOveralls(state);
    const champOverall = overalls[continentalChampionId];
    if (champOverall === undefined) {
      throw new Error(
        `Continental champion ${continentalChampionId} has no overall (year ${year})`,
      );
    }
    if (champOverall < CONTINENTAL_MIN_OVERALL) {
      throw new Error(
        `Implausible-minnow continental win (year ${year}): ${continentalChampionId} overall ${champOverall.toFixed(1)} (tier ${tierFromOverall(champOverall)}) < floor ${CONTINENTAL_MIN_OVERALL}`,
      );
    }
  }
}

/** Extract the Ballon d'Or winner id from a season's award list ('' if none). */
export function ballonDorWinnerFromAwards(awards: Award[]): string {
  return awards.find((a) => a.kind === 'ballonDor')?.winnerId ?? '';
}

// ---------------------------------------------------------------------------
// Phase-3 LIFE invariants (CD-06 — SC2 ruin reachability + SC4 injury sanity).
//
// The four-life-systems slice adds three balance oracles the harness asserts at
// the END of a multi-seed life sweep (run.ts drives runLifeBeat per season over
// 30y for each seed, accumulating into a LifeInvariantContext):
//
//   L1. Ruin REACHABLE-but-not-ubiquitous (SC2 / Pitfall 3). Over the multi-seed
//       30y sweep, at LEAST one seed/path must drive netWorth <= 0 (ruin is a real
//       risk via divorce/investment/lavish-burn chains) AND it must NOT be the norm
//       (the ruined fraction stays below RUIN_MAX_FRACTION). The constants in
//       03-03 (tax/burn/investment variance/divorce split) are the tuning knobs —
//       tune the CONSTANTS, never the algorithm, until BOTH bounds hold.
//   L2. No NaN / out-of-range on reputation [0,100], mental [0,100],
//       proneness [0,1], and netWorth must be finite (it CAN be negative — ruin).
//   L3. Plausible injury rate (SC4). A BOUNDED fraction of player-seasons carry an
//       injury — not ~0% (the injury system never fires) and not ~100% (everyone is
//       always hurt). Real top-flight squads see a meaningful-but-minority injury
//       incidence per season.
// ---------------------------------------------------------------------------

/** L1 — ruin must be REACHABLE: at least one seed reaches netWorth <= 0. */
export const RUIN_MIN_HITS = 1;
/** L1 — ruin must NOT be ubiquitous: the ruined-seed fraction stays below this. */
export const RUIN_MAX_FRACTION = 0.6;
/** L3 — the plausible injury-incidence band over player-seasons (SC4). */
export const INJURY_RATE_MIN = 0.02;
export const INJURY_RATE_MAX = 0.85;

/**
 * The accumulator the life sweep threads across seeds + beats. run.ts creates one,
 * updates it every beat (recordLifeBeat), and asserts the three life invariants at
 * the end (assertLifeInvariants).
 */
export interface LifeInvariantContext {
  /** Total seeds run in the life sweep. */
  seeds: number;
  /** Seeds whose netWorth went <= 0 at any point (ruin reachable count). */
  ruinedSeeds: number;
  /** Player-seasons observed (one per season per seed). */
  playerSeasons: number;
  /** Player-seasons that carried an injury at any beat that season. */
  injuredPlayerSeasons: number;
}

export function createLifeInvariantContext(): LifeInvariantContext {
  return { seeds: 0, ruinedSeeds: 0, playerSeasons: 0, injuredPlayerSeasons: 0 };
}

/** One observed life meter snapshot the harness validates each beat (L2). */
export interface LifeMeters {
  reputation: number;
  mental: number;
  proneness: number;
  netWorth: number;
}

/**
 * L2 — assert a single beat's meters are sane (no NaN / OOB). Throws an Error that
 * names the failing meter + seed + beat so a CI failure points straight at it.
 */
export function assertLifeMeters(m: LifeMeters, seed: string, beat: number): void {
  const inBand = (v: number, lo: number, hi: number) =>
    typeof v === 'number' && !Number.isNaN(v) && v >= lo && v <= hi;
  if (!inBand(m.reputation, 0, 100)) {
    throw new Error(`Life meter OOB: reputation=${m.reputation} (seed ${seed}, beat ${beat})`);
  }
  if (!inBand(m.mental, 0, 100)) {
    throw new Error(`Life meter OOB: mental=${m.mental} (seed ${seed}, beat ${beat})`);
  }
  if (!inBand(m.proneness, 0, 1)) {
    throw new Error(`Life meter OOB: proneness=${m.proneness} (seed ${seed}, beat ${beat})`);
  }
  if (typeof m.netWorth !== 'number' || Number.isNaN(m.netWorth) || !Number.isFinite(m.netWorth)) {
    throw new Error(`Life meter non-finite: netWorth=${m.netWorth} (seed ${seed}, beat ${beat})`);
  }
}

/**
 * Assert the three Phase-3 life invariants at the END of the multi-seed sweep.
 * L2 is enforced per-beat via assertLifeMeters during the sweep; this final gate
 * covers the cross-seed aggregates L1 (ruin reachable-but-rare) + L3 (injury rate).
 */
export function assertLifeInvariants(ctx: LifeInvariantContext): void {
  // L1 — ruin reachable.
  if (ctx.ruinedSeeds < RUIN_MIN_HITS) {
    throw new Error(
      `Ruin NOT reachable over ${ctx.seeds} seeds: ${ctx.ruinedSeeds} ruined (need >= ${RUIN_MIN_HITS}). ` +
        `Tune 03-03 constants (burn/investment variance/divorce split) UP — ruin must be a real risk (SC2).`,
    );
  }
  // L1 — ruin not ubiquitous.
  const ruinFraction = ctx.seeds > 0 ? ctx.ruinedSeeds / ctx.seeds : 0;
  if (ruinFraction >= RUIN_MAX_FRACTION) {
    throw new Error(
      `Ruin is UBIQUITOUS: ${ctx.ruinedSeeds}/${ctx.seeds} = ${(ruinFraction * 100).toFixed(0)}% ` +
        `>= ${(RUIN_MAX_FRACTION * 100).toFixed(0)}%. Tune 03-03 constants DOWN — most careers should stay solvent (Pitfall 3).`,
    );
  }
  // L3 — plausible injury rate.
  const injuryRate = ctx.playerSeasons > 0 ? ctx.injuredPlayerSeasons / ctx.playerSeasons : 0;
  if (injuryRate < INJURY_RATE_MIN || injuryRate > INJURY_RATE_MAX) {
    throw new Error(
      `Injury rate implausible: ${ctx.injuredPlayerSeasons}/${ctx.playerSeasons} = ` +
        `${(injuryRate * 100).toFixed(1)}% outside [${(INJURY_RATE_MIN * 100).toFixed(0)}%,${(INJURY_RATE_MAX * 100).toFixed(0)}%] (SC4).`,
    );
  }
}

// ---------------------------------------------------------------------------
// Phase-5 SC5 invariant — aggregate-vs-live distribution consistency (CD-07).
//
// The hybrid drama model (D-05) computes the FINAL scoreline from the EXISTING
// aggregate resolver, so SC5 ("aggregate-mode and live-mode outcomes share the
// same attribute-weight tables") holds BY CONSTRUCTION for the scoreline. But
// the synthesized continental/national player line (CD-02) is a NEW distribution
// — `synthesizeLine` draws `rng.liveMatch` and adds a broad position-aware rating
// term (D-09). This invariant is the AUTOMATED PROOF that the live synthesized
// `PlayerLineV1` and the aggregate `resolvePlayerLine` produce statistically
// consistent goal / assist / rating distributions over a 1k-match comparison.
//
// Design (RESEARCH §"Validation Architecture" SC5 row + CD-07):
//   - Hold the player PROFILE + POSITION constant so the position-weighted rating
//     term (D-09) is compared like-for-like (an attacking outfield headline check;
//     a defender profile as a second band).
//   - Feed BOTH paths the SAME scoreline distribution (the same per-match team
//     goals), so any divergence is the synthesis math, not the outcome engine.
//   - The two paths draw from INDEPENDENT streams (`rng.match` for aggregate,
//     `rng.liveMatch` for live) by design — that independence is exactly what the
//     consistency band validates: same math, different stream → same distribution
//     within sampling tolerance.
//   - Accumulate mean goals / assists / rating per path; band-assert each pair
//     within a documented tolerance (mirror RUIN_MAX_FRACTION's descriptive
//     throw). A deliberately-skewed synthesizeLine must trip a band.
// ---------------------------------------------------------------------------

/** CD-07 — the comparison sample size: a genuinely consistent pair must pass at 1k. */
export const SC5_MATCH_COUNT = 1000;
/**
 * CD-07 tolerance bands. The two paths share the SAME goal/assist sampling math
 * (cap-by-team-goals, finishing/200, vision/220) and — for a NON-defensive profile
 * — the SAME `6.0 + goals*1.2 + assists*0.7 + jitter` rating formula; they differ
 * ONLY in the RNG stream. Over 1k matches the means converge tightly; these bands
 * pass a genuinely consistent pair (observed gaps are well inside them) yet a
 * deliberately-skewed synthesizeLine (e.g. doubled goal chance, +2 rating) trips.
 */
export const SC5_GOALS_TOL = 0.1;
export const SC5_ASSISTS_TOL = 0.1;
export const SC5_RATING_TOL = 0.3;

/** A held-constant player profile to compare both paths like-for-like (D-09). */
export interface SC5Profile {
  /** Finishing sub-stat (drives goal chance in BOTH paths). */
  finishing: number;
  /** Vision sub-stat (drives assist chance in BOTH paths). */
  vision: number;
  /** Position id — held constant so the D-09 rating term is compared like-for-like. */
  positionId: string;
  /** Defending sub-stat (the D-09 defensive rating term, live path only). */
  defending: number;
}

/** The accumulated mean line over a sample of matches (the comparison signal). */
interface MeanLine {
  goals: number;
  assists: number;
  rating: number;
}

function accumulate(lines: { goals: number; assists: number; rating: number }[]): MeanLine {
  const n = lines.length || 1;
  let g = 0;
  let a = 0;
  let r = 0;
  for (const l of lines) {
    g += l.goals;
    a += l.assists;
    r += l.rating;
  }
  return { goals: g / n, assists: a / n, rating: r / n };
}

/**
 * Sample one plausible KO scoreline from `rng` — independent of the player-line
 * rolls. Distributions across the comparison must be IDENTICAL for both paths, so
 * the harness samples ONE scoreline per match index and feeds it to both. Modest
 * goal counts (0..4 per side) mirror real KO ties.
 */
function sampleScoreline(rng: Prando): { teamGoals: number; oppGoals: number } {
  // A small, bounded distribution: most ties are low-scoring. Weighted toward 0-2.
  const draw = (): number => {
    const x = rng.next();
    if (x < 0.3) return 0;
    if (x < 0.65) return 1;
    if (x < 0.88) return 2;
    if (x < 0.97) return 3;
    return 4;
  };
  return { teamGoals: draw(), oppGoals: draw() };
}

/** The aggregate path: build a minimal squad with the profiled player and resolve. */
function aggregateLine(
  profile: SC5Profile,
  teamGoals: number,
  oppGoals: number,
  rng: Prando,
): PlayerLine {
  const playerId = 'sc5-player';
  const clubId = 'sc5-club';
  // resolvePlayerLine reads ONLY id / positionId / attributes.subStats.{finishing,vision}
  // off the squad member — a minimal cast suffices (no SQLite/UI/stores touched).
  const member = {
    id: playerId,
    clubId,
    positionId: profile.positionId,
    attributes: { subStats: { finishing: profile.finishing, vision: profile.vision } },
  } as unknown as SquadMember;
  const fixture = { homeId: clubId, awayId: 'sc5-opp' } as unknown as Fixture;
  const line = resolvePlayerLine(fixture, [member], [], teamGoals, oppGoals, playerId, rng);
  if (line === null) throw new Error('SC5: aggregate path returned null for the profiled player');
  return line;
}

/** The live path: synthesize the line from the equivalent tie scoreline. */
function liveLine(
  profile: SC5Profile,
  teamGoals: number,
  oppGoals: number,
  rng: Prando,
): PlayerLineV1T {
  const tie: BracketTieV2T = {
    homeId: 'sc5-club',
    awayId: 'sc5-opp',
    homeGoals: teamGoals,
    awayGoals: oppGoals,
    advancerId: teamGoals >= oppGoals ? 'sc5-club' : 'sc5-opp',
  };
  const attrs: SynthesizeAttrs = {
    finishing: profile.finishing,
    vision: profile.vision,
    positionId: profile.positionId,
    defending: profile.defending,
  };
  return synthesizeLine(tie, 'sc5-club', attrs, 'sc5-player', rng);
}

/**
 * Allow a test to inject a deliberately-skewed live synthesizer (proving the band
 * actually catches drift). Defaults to the real `synthesizeLine` path.
 */
export type LiveLineFn = (
  profile: SC5Profile,
  teamGoals: number,
  oppGoals: number,
  rng: Prando,
) => PlayerLineV1T;

export interface AssertLiveVsAggregateArgs {
  /** Base seed for the comparison (deterministic). */
  seed: string;
  /** The held-constant profiles to compare (headline attacker + optional defender). */
  profiles: SC5Profile[];
  /** Match count (default SC5_MATCH_COUNT = 1000). */
  matches?: number;
  /** Override the live synthesizer (tests inject a skewed one); defaults to liveLine. */
  liveFn?: LiveLineFn;
}

/**
 * SC5 (CD-07) — assert the LIVE synthesized player line and the AGGREGATE player
 * line produce statistically consistent goal / assist / rating distributions over
 * `matches` (default 1000) per profile. Throws a descriptive message naming the
 * failing metric + the observed-vs-tolerated gap (mirrors the RUIN_MAX_FRACTION
 * throw style) so a CI failure points straight at the divergent distribution.
 *
 * Both paths consume the SAME per-match scoreline (sampled from a third, scoreline
 * stream) so the only variable is the synthesis math + its independent RNG stream.
 */
export function assertLiveVsAggregateConsistency(args: AssertLiveVsAggregateArgs): void {
  const matches = args.matches ?? SC5_MATCH_COUNT;
  const liveFn = args.liveFn ?? liveLine;

  for (const profile of args.profiles) {
    // Three independent streams off ONE Rng: scoreline (shared input), aggregate
    // (rng.match), live (rng.liveMatch). Independence is the point — same math,
    // different stream → same distribution within tolerance.
    const rng = new Rng(`${args.seed}:sc5:${profile.positionId}:${profile.finishing}`);
    const aggLines: PlayerLine[] = [];
    const liveLines: PlayerLineV1T[] = [];

    for (let i = 0; i < matches; i++) {
      const { teamGoals, oppGoals } = sampleScoreline(rng.world);
      aggLines.push(aggregateLine(profile, teamGoals, oppGoals, rng.match));
      liveLines.push(liveFn(profile, teamGoals, oppGoals, rng.liveMatch));
    }

    const agg = accumulate(aggLines);
    const live = accumulate(liveLines);

    const goalsGap = Math.abs(agg.goals - live.goals);
    if (goalsGap > SC5_GOALS_TOL) {
      throw new Error(
        `SC5 distribution drift — mean GOALS for ${profile.positionId}: aggregate ${agg.goals.toFixed(3)} ` +
          `vs live ${live.goals.toFixed(3)} (gap ${goalsGap.toFixed(3)} > tol ${SC5_GOALS_TOL}) over ${matches} matches. ` +
          `The synthesized line's goal distribution diverged from resolvePlayerLine (CD-07).`,
      );
    }
    const assistsGap = Math.abs(agg.assists - live.assists);
    if (assistsGap > SC5_ASSISTS_TOL) {
      throw new Error(
        `SC5 distribution drift — mean ASSISTS for ${profile.positionId}: aggregate ${agg.assists.toFixed(3)} ` +
          `vs live ${live.assists.toFixed(3)} (gap ${assistsGap.toFixed(3)} > tol ${SC5_ASSISTS_TOL}) over ${matches} matches. ` +
          `The synthesized line's assist distribution diverged from resolvePlayerLine (CD-07).`,
      );
    }
    const ratingGap = Math.abs(agg.rating - live.rating);
    if (ratingGap > SC5_RATING_TOL) {
      throw new Error(
        `SC5 distribution drift — mean RATING for ${profile.positionId}: aggregate ${agg.rating.toFixed(3)} ` +
          `vs live ${live.rating.toFixed(3)} (gap ${ratingGap.toFixed(3)} > tol ${SC5_RATING_TOL}) over ${matches} matches. ` +
          `The synthesized line's rating distribution diverged from resolvePlayerLine (D-09/CD-07).`,
      );
    }
  }
}

/** The headline SC5 comparison profiles (an attacking outfielder + a defender). */
export const SC5_DEFAULT_PROFILES: SC5Profile[] = [
  // Attacker: D-09 defensive term is 0 (non-defensive position), so both paths run
  // the IDENTICAL rating formula — the tightest like-for-like consistency check.
  { finishing: 80, vision: 70, positionId: 'ST', defending: 40 },
  // Defender: synthesizeLine adds the D-09 defensive rating term (clean-sheet +
  // defending-scaled), so the rating band is the looser SC5_RATING_TOL — proving
  // the position-weighting stays within tolerance of the aggregate baseline.
  { finishing: 35, vision: 45, positionId: 'CB', defending: 78 },
];
