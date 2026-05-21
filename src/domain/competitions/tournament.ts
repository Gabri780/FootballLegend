import type Prando from 'prando';
import { samplePoissonInt } from '../match/poisson';
import { BASELINE_XG, DIFF_SCALE, HOME_ADVANTAGE_GOALS } from '../match/oneShotResolver';
import type { BracketRoundV2T, BracketTieV2T, TournamentGroupV2T, TournamentV2T } from '../../persistence/schema';

/**
 * 02-03 (WORLD-03 / D-15 / D-23 / CD-07) — the ONE shared bracket implementation.
 *
 * Every aggregate-fidelity competition in the codebase — international
 * tournaments (tournament.ts), the continental club cup (continental.ts), AND
 * the per-league domestic cups (domesticCup.ts) — resolves through the EXPORTED
 * helpers here (`resolveAggregateMatch` / `buildGroups` / `resolveKnockout`).
 * There is deliberately NO second bracket implementation anywhere else.
 *
 * Match math reuses the Phase-1 one-shot Poisson resolver's CONSTANTS (D-22 —
 * the same attribute-weight tables), but at AGGREGATE fidelity: a team's single
 * "attribute" is its overall rating (no per-player squad needed for national
 * teams / continental entrants). Two teams' overalls feed the same xG formula
 * (`(atk - def)/DIFF_SCALE + BASELINE_XG`) the league uses.
 */

/** A competition entrant: a stable team id + its aggregate overall strength. */
export interface TournamentTeam {
  id: string;
  overall: number;
}

/** A tournament format spec (CD-07): team count, group structure, advancement. */
export interface TournamentFormat {
  /** Total entrant count (WC 32, Euros 24, Copa 16, continental 32). */
  teamCount: number;
  /** Number of groups in the group stage (0 = no group stage, straight KO). */
  groupCount: number;
  /** Top-N from each group that advance directly. */
  advancePerGroup: number;
  /** Extra "best third-placed" qualifiers (Euros = 4); 0 otherwise. */
  bestThirds: number;
}

/** CD-07 formats (RESEARCH §"CD-07"). */
export const FORMATS: Record<'worldCup' | 'euros' | 'copa' | 'continental', TournamentFormat> = {
  // 32 teams, 8 groups of 4, top 2 → R16 → QF → SF → F.
  worldCup: { teamCount: 32, groupCount: 8, advancePerGroup: 2, bestThirds: 0 },
  // 24 teams, 6 groups of 4, top 2 + 4 best thirds = 16 → R16 → QF → SF → F.
  euros: { teamCount: 24, groupCount: 6, advancePerGroup: 2, bestThirds: 4 },
  // 16 teams, 4 groups of 4, top 2 = 8 → QF → SF → F.
  copa: { teamCount: 16, groupCount: 4, advancePerGroup: 2, bestThirds: 0 },
  // 32 clubs, 8 groups of 4, top 2 → R16 → QF → SF → F.
  continental: { teamCount: 32, groupCount: 8, advancePerGroup: 2, bestThirds: 0 },
};

function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Resolve ONE aggregate match between two teams to a deterministic scoreline.
 * Reuses the Phase-1 one-shot constants (D-22): home/away xG from the overall
 * difference, sampled via the same Poisson. The home team gets HOME_ADVANTAGE.
 * Consumes exactly two draws-worth of Poisson sampling from `rng`.
 */
export function resolveAggregateMatch(
  home: TournamentTeam,
  away: TournamentTeam,
  rng: Prando,
): { homeGoals: number; awayGoals: number } {
  const hxG = clamp(0, 5, (home.overall - away.overall) / DIFF_SCALE + BASELINE_XG + HOME_ADVANTAGE_GOALS);
  const axG = clamp(0, 5, (away.overall - home.overall) / DIFF_SCALE + BASELINE_XG);
  const homeGoals = samplePoissonInt(rng, hxG);
  const awayGoals = samplePoissonInt(rng, axG);
  return { homeGoals, awayGoals };
}

interface GroupStanding {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

function emptyStanding(teamId: string): GroupStanding {
  return { teamId, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 };
}

/**
 * Order standings deterministically: points desc, then goal difference desc,
 * then goals-for desc, then team id asc (stable tiebreak — no RNG).
 */
function orderStandings(rows: GroupStanding[]): GroupStanding[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.goalsFor - a.goalsAgainst;
    const gdB = b.goalsFor - b.goalsAgainst;
    if (gdB !== gdA) return gdB - gdA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.teamId < b.teamId ? -1 : a.teamId > b.teamId ? 1 : 0;
  });
}

/**
 * Build + resolve the group stage. Teams are distributed into `groupCount`
 * groups by serpentine seeding on the supplied order (which the caller seeds by
 * overall strength so pots are balanced). Each group plays a single round-robin
 * (every pair once) via `resolveAggregateMatch`, consuming `rng`. Returns the
 * resolved groups (with full standings) — Phase 5 reads these.
 */
export function buildGroups(
  teams: TournamentTeam[],
  groupCount: number,
  rng: Prando,
): TournamentGroupV2T[] {
  const groups: TournamentTeam[][] = Array.from({ length: groupCount }, () => []);
  // Serpentine distribution keeps group strength balanced (snake draft).
  teams.forEach((team, i) => {
    const row = Math.floor(i / groupCount);
    const col = i % groupCount;
    const idx = row % 2 === 0 ? col : groupCount - 1 - col;
    groups[idx].push(team);
  });

  const resolved: TournamentGroupV2T[] = [];
  for (let g = 0; g < groupCount; g++) {
    const members = groups[g];
    const byId = new Map<string, GroupStanding>();
    for (const t of members) byId.set(t.id, emptyStanding(t.id));

    // Single round-robin: each unordered pair plays once; the lower-index team
    // is "home" so the draw order is a pure function of the team order (SC5).
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        const home = members[i];
        const away = members[j];
        const { homeGoals, awayGoals } = resolveAggregateMatch(home, away, rng);
        const hs = byId.get(home.id) as GroupStanding;
        const as = byId.get(away.id) as GroupStanding;
        hs.played++;
        as.played++;
        hs.goalsFor += homeGoals;
        hs.goalsAgainst += awayGoals;
        as.goalsFor += awayGoals;
        as.goalsAgainst += homeGoals;
        if (homeGoals > awayGoals) {
          hs.won++;
          as.lost++;
          hs.points += 3;
        } else if (awayGoals > homeGoals) {
          as.won++;
          hs.lost++;
          as.points += 3;
        } else {
          hs.drawn++;
          as.drawn++;
          hs.points += 1;
          as.points += 1;
        }
      }
    }

    resolved.push({
      groupId: `G${g + 1}`,
      teamIds: members.map((m) => m.id),
      standings: orderStandings([...byId.values()]),
    });
  }
  return resolved;
}

/**
 * Select the qualifiers from resolved groups: the top `advancePerGroup` of each
 * group, plus the `bestThirds` strongest third-placed teams (Euros). Returned in
 * a deterministic seeding order (group winners first, then runners-up, then best
 * thirds) so the knockout bracket pairing is reproducible.
 */
export function selectQualifiers(
  groups: TournamentGroupV2T[],
  format: TournamentFormat,
  teamsById: Map<string, TournamentTeam>,
): TournamentTeam[] {
  const winners: TournamentTeam[] = [];
  const others: TournamentTeam[][] = [];
  const thirds: { standing: GroupStanding; team: TournamentTeam }[] = [];

  for (const group of groups) {
    for (let pos = 0; pos < format.advancePerGroup; pos++) {
      const s = group.standings[pos];
      if (!s) continue;
      const team = teamsById.get(s.teamId);
      if (!team) continue;
      if (pos === 0) winners.push(team);
      else {
        if (!others[pos]) others[pos] = [];
        others[pos].push(team);
      }
    }
    if (format.bestThirds > 0 && group.standings[format.advancePerGroup]) {
      const s = group.standings[format.advancePerGroup];
      const team = teamsById.get(s.teamId);
      if (team) thirds.push({ standing: s, team });
    }
  }

  // Best thirds: rank by points, GD, GF, id (same comparator as orderStandings).
  thirds.sort((a, b) => {
    if (b.standing.points !== a.standing.points) return b.standing.points - a.standing.points;
    const gdA = a.standing.goalsFor - a.standing.goalsAgainst;
    const gdB = b.standing.goalsFor - b.standing.goalsAgainst;
    if (gdB !== gdA) return gdB - gdA;
    if (b.standing.goalsFor !== a.standing.goalsFor) return b.standing.goalsFor - a.standing.goalsFor;
    return a.standing.teamId < b.standing.teamId ? -1 : 1;
  });

  const qualifiers: TournamentTeam[] = [...winners];
  for (let pos = 1; pos < format.advancePerGroup; pos++) {
    if (others[pos]) qualifiers.push(...others[pos]);
  }
  for (let i = 0; i < format.bestThirds && i < thirds.length; i++) {
    qualifiers.push(thirds[i].team);
  }
  return qualifiers;
}

/** Round label for a KO bracket with `n` teams remaining. */
function roundLabel(remaining: number): string {
  switch (remaining) {
    case 16:
      return 'R16';
    case 8:
      return 'QF';
    case 4:
      return 'SF';
    case 2:
      return 'F';
    default:
      return `R${remaining}`;
  }
}

/**
 * Resolve a single-elimination knockout bracket over `teams` (must be a power of
 * two — callers pad with byes first). Pairs 1-v-last, 2-v-second-last, … in each
 * round (standard seeded bracket). Each tie is one `resolveAggregateMatch`; a
 * draw is broken deterministically in favour of the higher-overall team, then by
 * id, so the bracket never stalls and stays byte-identical per seed. Returns the
 * full list of rounds (the bracket TREE) + the champion id.
 */
export function resolveKnockout(
  teams: TournamentTeam[],
  rng: Prando,
): { rounds: BracketRoundV2T[]; champion: string } {
  let alive = [...teams];
  const rounds: BracketRoundV2T[] = [];

  while (alive.length > 1) {
    const ties: BracketTieV2T[] = [];
    const next: TournamentTeam[] = [];
    const half = alive.length / 2;
    for (let i = 0; i < half; i++) {
      const home = alive[i];
      const away = alive[alive.length - 1 - i];
      const { homeGoals, awayGoals } = resolveAggregateMatch(home, away, rng);
      let advancer: TournamentTeam;
      if (homeGoals > awayGoals) advancer = home;
      else if (awayGoals > homeGoals) advancer = away;
      // Deterministic draw tiebreak: higher overall, then lexicographic id.
      else if (home.overall !== away.overall) advancer = home.overall > away.overall ? home : away;
      else advancer = home.id < away.id ? home : away;

      ties.push({ homeId: home.id, awayId: away.id, homeGoals, awayGoals, advancerId: advancer.id });
      next.push(advancer);
    }
    rounds.push({ round: roundLabel(alive.length), ties });
    alive = next;
  }

  return { rounds, champion: alive[0]?.id ?? '' };
}

/** Pad a team list up to the next power of two with bye opponents (weakest). */
export function padToPowerOfTwo(teams: TournamentTeam[]): TournamentTeam[] {
  let target = 1;
  while (target < teams.length) target *= 2;
  if (target === teams.length) return [...teams];
  const padded = [...teams];
  // A bye is an overall-0 placeholder that always loses; ids are stable.
  for (let i = padded.length; i < target; i++) {
    padded.push({ id: `bye.${i}`, overall: 0 });
  }
  return padded;
}

/**
 * Resolve a full group-stage + knockout tournament (WC / Euros / Copa /
 * continental). `teams` is the entrant pool (length must equal
 * `format.teamCount`); they are seeded into groups by descending overall so pots
 * are balanced. Consumes only the supplied `rng` stream (rng.intl for national
 * tournaments, rng.cont for continental — the caller chooses). Returns the full
 * TournamentV2 with the group standings + the knockout bracket tree + champion.
 */
export function resolveTournament(
  teams: TournamentTeam[],
  kind: TournamentV2T['kind'],
  format: TournamentFormat,
  season: number,
  rng: Prando,
): TournamentV2T {
  // Seed by descending overall (then id) for balanced serpentine groups.
  const seeded = [...teams].sort((a, b) =>
    b.overall !== a.overall ? b.overall - a.overall : a.id < b.id ? -1 : 1,
  );
  const teamsById = new Map(seeded.map((t) => [t.id, t]));

  const groups = buildGroups(seeded, format.groupCount, rng);
  const qualifiers = selectQualifiers(groups, format, teamsById);
  const ko = resolveKnockout(padToPowerOfTwo(qualifiers), rng);

  return {
    kind,
    season,
    groups,
    knockout: ko.rounds,
    champion: ko.champion,
  };
}
