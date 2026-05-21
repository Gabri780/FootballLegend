import type Prando from 'prando';
import type { Award, NamedStar } from '../entities';

/**
 * 02-04 (WORLD-04 / WORLD-05 / D-27..D-30 / CD-01) — the season awards engine.
 *
 * Produces the four WORLD-04 awards (D-28): Ballon d'Or (global), per-league MVP,
 * Golden Boot (top scorer), and a FIFA-style national-team ranking. Scoring is
 * deterministic; rng.award is used ONLY for tie-breaks. The "titles won" term
 * reads BOTH the season's league champions AND each league's domestic-cup
 * champion (D-13/02-03) so a domestic-cup win counts toward the Ballon d'Or/MVP
 * score (and the player's 'title' performance clause, D-07).
 *
 * A recency penalty (CD-01) scales with a star's recent + consecutive Ballon d'Or
 * wins so NO NPC wins it for >3 consecutive seasons over a 20-year sim (the SC3
 * rotation invariant the 02-05 harness asserts). The player is in the pool with
 * the SAME scoring — Ballon d'Or is aspirational-but-real (D-29): only a sustained
 * elite season makes the player genuinely competitive.
 */

/** A single award candidate — the player + every named star are scored alike. */
export interface AwardCandidate {
  id: string;
  clubId: string;
  leagueId: string;
  countryId: string;
  positionId: string;
  ovr: number;
  /** Season goals (the player's real total; stars are synthesized deterministically). */
  goals: number;
  /** Season assists (same). */
  assists: number;
  /** Ballon d'Or palmarès for the recency penalty (0 for the player at first). */
  ballonDorWins: number;
  consecutiveBallonDor: number;
  lastBallonDorSeason: number;
}

export interface ComputeAwardsInput {
  candidates: AwardCandidate[];
  /** The season's league champion club id PER league (titles-won signal). */
  leagueChampions: Record<string, string>;
  /** The season's domestic-cup champion club id PER league (D-13 titles-won signal). */
  domesticCupChampions: Record<string, string>;
  season: number;
  /** rng.award — tie-breaks ONLY. */
  rng: Prando;
}

export interface ComputeAwardsResult {
  awards: Award[];
  /** The Ballon d'Or winner id (convenience for the gala highlight + ledger update). */
  ballonDorWinnerId: string;
}

/** Per-position synthetic goal weight — attackers score more (deterministic). */
function positionGoalFactor(positionId: string): number {
  switch (positionId) {
    case 'ST':
      return 1.0;
    case 'LW':
    case 'RW':
    case 'CAM':
      return 0.7;
    case 'CM':
    case 'CDM':
      return 0.35;
    default:
      return 0.12;
  }
}

/**
 * Deterministic synthetic season goals/assists for a star, derived from ovr +
 * position + a seeded roll (rng.award). Used so stars compete on a comparable
 * goals/assists basis with the player without simulating every league match.
 * Pure given the rng draw order (candidates iterated in a stable id order).
 */
export function synthesizeStarStats(
  star: Pick<NamedStar, 'ovr' | 'positionId'>,
  rng: Prando,
): { goals: number; assists: number } {
  const base = Math.max(0, star.ovr - 70); // 0..~20
  const gf = positionGoalFactor(star.positionId);
  const goals = Math.round(base * gf * (0.8 + rng.next() * 0.6));
  const assists = Math.round(base * (gf * 0.6 + 0.15) * (0.8 + rng.next() * 0.6));
  return { goals, assists };
}

/** Whether a candidate's club won a title this season (league OR domestic cup, D-13). */
function titlesWonFor(
  c: AwardCandidate,
  leagueChampions: Record<string, string>,
  domesticCupChampions: Record<string, string>,
): number {
  let titles = 0;
  if (leagueChampions[c.leagueId] === c.clubId) titles++;
  if (domesticCupChampions[c.leagueId] === c.clubId) titles++;
  return titles;
}

/**
 * The core season score (NOT yet recency-penalized). Higher = better. Combines
 * the player's quality (ovr), production (goals heavily, assists), and titles-won
 * (league + domestic cup, D-13). Deterministic — no RNG here.
 */
export function seasonScore(
  c: AwardCandidate,
  leagueChampions: Record<string, string>,
  domesticCupChampions: Record<string, string>,
): number {
  const titles = titlesWonFor(c, leagueChampions, domesticCupChampions);
  return c.ovr * 1.0 + c.goals * 2.0 + c.assists * 1.0 + titles * 6.0;
}

/**
 * The Ballon d'Or recency penalty (CD-01). A star that has won recently +
 * consecutively is penalized so it cannot monopolize: at 3 consecutive wins the
 * penalty is large enough to virtually guarantee rotation (no >3 consecutive).
 */
export function recencyPenalty(c: AwardCandidate, season: number): number {
  if (c.lastBallonDorSeason === 0) return 0;
  const recency = Math.max(0, 4 - (season - c.lastBallonDorSeason)); // 0..4 (this/last few seasons)
  // Consecutive wins compound the penalty hard: 3 consecutive → huge penalty.
  const consecutive = c.consecutiveBallonDor;
  return recency * 4 + consecutive * consecutive * 8;
}

/** Pick the max-scoring candidate; ties broken by a single rng.award draw. */
function pickWinner(
  candidates: AwardCandidate[],
  score: (c: AwardCandidate) => number,
  rng: Prando,
): AwardCandidate | undefined {
  if (candidates.length === 0) return undefined;
  let best = candidates[0];
  let bestScore = score(best);
  for (let i = 1; i < candidates.length; i++) {
    const c = candidates[i];
    const s = score(c);
    if (s > bestScore || (s === bestScore && rng.next() < 0.5)) {
      best = c;
      bestScore = s;
    }
  }
  return best;
}

/**
 * Compute the four WORLD-04 awards for a season. Candidates MUST be supplied in a
 * stable id order so the rng.award tie-break draws are reproducible (SC5).
 */
export function computeAwards(input: ComputeAwardsInput): ComputeAwardsResult {
  const { candidates, leagueChampions, domesticCupChampions, season, rng } = input;
  const awards: Award[] = [];

  // --- Ballon d'Or (global, recency-penalized for rotation) ---
  const ballon = pickWinner(
    candidates,
    (c) =>
      seasonScore(c, leagueChampions, domesticCupChampions) - recencyPenalty(c, season),
    rng,
  );
  const ballonDorWinnerId = ballon?.id ?? '';
  if (ballon) {
    awards.push({
      kind: 'ballonDor',
      season,
      winnerId: ballon.id,
      value:
        Math.round(
          (seasonScore(ballon, leagueChampions, domesticCupChampions) -
            recencyPenalty(ballon, season)) * 100,
        ) / 100,
    });
  }

  // --- Per-league MVP (best raw season score within each league, no recency) ---
  const leagueIds = new Set(candidates.map((c) => c.leagueId));
  for (const leagueId of [...leagueIds].sort()) {
    const inLeague = candidates.filter((c) => c.leagueId === leagueId);
    const mvp = pickWinner(
      inLeague,
      (c) => seasonScore(c, leagueChampions, domesticCupChampions),
      rng,
    );
    if (mvp) {
      awards.push({
        kind: 'leagueMvp',
        season,
        winnerId: mvp.id,
        leagueId,
        value: Math.round(seasonScore(mvp, leagueChampions, domesticCupChampions) * 100) / 100,
      });
    }
  }

  // --- Golden Boot (top scorer GLOBALLY — most season goals) ---
  const boot = pickWinner(candidates, (c) => c.goals, rng);
  if (boot) {
    awards.push({ kind: 'goldenBoot', season, winnerId: boot.id, value: boot.goals });
  }

  // --- National-team ranking (FIFA-style): the country with the highest summed
  //     candidate score. A single 'nationalRanking' award names the top nation. ---
  const byNation: Record<string, number> = {};
  for (const c of candidates) {
    byNation[c.countryId] =
      (byNation[c.countryId] ?? 0) + seasonScore(c, leagueChampions, domesticCupChampions);
  }
  const topNation = Object.entries(byNation).sort((a, b) =>
    b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0]),
  )[0];
  if (topNation) {
    awards.push({
      kind: 'nationalRanking',
      season,
      winnerId: topNation[0],
      value: Math.round(topNation[1] * 100) / 100,
    });
  }

  return { awards, ballonDorWinnerId };
}
