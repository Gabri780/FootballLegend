import type { LeagueTable, LeagueTableRow, MatchResult } from '../entities';

/** Build an empty 18-row table for the given clubs (deterministic order). */
export function emptyTable(clubs: string[]): LeagueTable {
  return {
    rows: clubs.map((clubId) => ({
      clubId,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
    })),
  };
}

function applyOne(row: LeagueTableRow, scored: number, conceded: number): LeagueTableRow {
  const won = scored > conceded ? 1 : 0;
  const drawn = scored === conceded ? 1 : 0;
  const lost = scored < conceded ? 1 : 0;
  return {
    ...row,
    played: row.played + 1,
    won: row.won + won,
    drawn: row.drawn + drawn,
    lost: row.lost + lost,
    goalsFor: row.goalsFor + scored,
    goalsAgainst: row.goalsAgainst + conceded,
    points: row.points + won * 3 + drawn,
  };
}

/**
 * Apply a matchday's results to the table (win=3, draw=1, loss=0). Pure —
 * returns a new sorted table. Tiebreak is deterministic:
 * points DESC, goal-difference DESC, goals-for DESC, then clubId ASC.
 */
export function applyResultsToTable(table: LeagueTable, results: MatchResult[]): LeagueTable {
  const byClub = new Map(table.rows.map((r) => [r.clubId, { ...r }]));
  for (const r of results) {
    const home = byClub.get(r.homeId);
    const away = byClub.get(r.awayId);
    if (home) byClub.set(r.homeId, applyOne(home, r.homeGoals, r.awayGoals));
    if (away) byClub.set(r.awayId, applyOne(away, r.awayGoals, r.homeGoals));
  }
  const rows = [...byClub.values()].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.goalsFor - a.goalsAgainst;
    const gdB = b.goalsFor - b.goalsAgainst;
    if (gdB !== gdA) return gdB - gdA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.clubId < b.clubId ? -1 : a.clubId > b.clubId ? 1 : 0;
  });
  return { rows };
}
