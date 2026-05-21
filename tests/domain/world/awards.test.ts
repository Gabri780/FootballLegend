import Prando from 'prando';
import {
  computeAwards,
  seasonScore,
  recencyPenalty,
  synthesizeStarStats,
  type AwardCandidate,
} from '@/domain/world/awards';

/**
 * 02-04 (WORLD-04 / WORLD-05 / CD-01) — awards engine tests.
 * Deterministic scoring; rng.award for tie-breaks only.
 */

function cand(over: Partial<AwardCandidate> & { id: string }): AwardCandidate {
  return {
    clubId: 'club.x',
    leagueId: 'ENG',
    countryId: 'country.ENG',
    positionId: 'ST',
    ovr: 80,
    goals: 10,
    assists: 5,
    ballonDorWins: 0,
    consecutiveBallonDor: 0,
    lastBallonDorSeason: 0,
    ...over,
  };
}

describe('computeAwards (WORLD-04)', () => {
  it('produces all four award classes', () => {
    const candidates = [
      cand({ id: 'a', ovr: 90, goals: 30, assists: 12, clubId: 'club.eng.LON' }),
      cand({ id: 'b', ovr: 85, goals: 20, leagueId: 'ESP', clubId: 'club.esp.MAD', countryId: 'country.ESP' }),
      cand({ id: 'c', ovr: 82, goals: 15, leagueId: 'ESP', clubId: 'club.esp.BCN', countryId: 'country.ESP' }),
    ];
    const { awards } = computeAwards({
      candidates,
      leagueChampions: {},
      domesticCupChampions: {},
      season: 5,
      rng: new Prando('a'),
    });
    const kinds = new Set(awards.map((a) => a.kind));
    expect(kinds.has('ballonDor')).toBe(true);
    expect(kinds.has('leagueMvp')).toBe(true);
    expect(kinds.has('goldenBoot')).toBe(true);
    expect(kinds.has('nationalRanking')).toBe(true);
  });

  it('is deterministic per seed', () => {
    const candidates = [cand({ id: 'a' }), cand({ id: 'b', ovr: 81 })];
    const a = computeAwards({ candidates, leagueChampions: {}, domesticCupChampions: {}, season: 1, rng: new Prando('s') });
    const b = computeAwards({ candidates, leagueChampions: {}, domesticCupChampions: {}, season: 1, rng: new Prando('s') });
    expect(a).toEqual(b);
  });

  it('a domestic-cup win raises the award score (titles-won includes the cup, D-13/D-07)', () => {
    const withCup = cand({ id: 'champ', clubId: 'club.eng.LON', leagueId: 'ENG' });
    const withoutCup = cand({ id: 'plain', clubId: 'club.eng.MNC', leagueId: 'ENG' });
    const noTitle = seasonScore(withoutCup, {}, {});
    const cupTitle = seasonScore(withCup, {}, { ENG: 'club.eng.LON' });
    // An identical player whose club won the domestic cup scores strictly higher.
    expect(cupTitle).toBeGreaterThan(noTitle);
  });

  it('a league championship ALSO counts as a title (the other half of the signal)', () => {
    const c = cand({ id: 'x', clubId: 'club.eng.LON', leagueId: 'ENG' });
    const noTitle = seasonScore(c, {}, {});
    const leagueTitle = seasonScore(c, { ENG: 'club.eng.LON' }, {});
    const bothTitles = seasonScore(c, { ENG: 'club.eng.LON' }, { ENG: 'club.eng.LON' });
    expect(leagueTitle).toBeGreaterThan(noTitle);
    expect(bothTitles).toBeGreaterThan(leagueTitle); // league + cup both count
  });

  it('a mid-table player never wins the Ballon d\'Or against elite stars (D-29)', () => {
    const star = cand({ id: 'star', ovr: 92, goals: 35, assists: 14, clubId: 'club.eng.LON', leagueId: 'ENG' });
    const player = cand({ id: 'player.user', ovr: 68, goals: 4, assists: 2, clubId: 'club.eng.MID', leagueId: 'ENG' });
    const { ballonDorWinnerId } = computeAwards({
      candidates: [star, player],
      leagueChampions: { ENG: 'club.eng.LON' },
      domesticCupChampions: {},
      season: 3,
      rng: new Prando('z'),
    });
    expect(ballonDorWinnerId).toBe('star');
  });

  it('rotation: no NPC wins the Ballon d\'Or for >3 consecutive seasons over 20 (SC3)', () => {
    // A fixed pool of elite stars; simulate 20 seasons updating the ledger each
    // year exactly as tickSeason does. Assert no id wins >3 in a row.
    let pool: AwardCandidate[] = [
      cand({ id: 's1', ovr: 92, goals: 30, clubId: 'c1', leagueId: 'ENG', countryId: 'country.ENG' }),
      cand({ id: 's2', ovr: 91, goals: 29, clubId: 'c2', leagueId: 'ESP', countryId: 'country.ESP' }),
      cand({ id: 's3', ovr: 90, goals: 28, clubId: 'c3', leagueId: 'ITA', countryId: 'country.ITA' }),
      cand({ id: 's4', ovr: 90, goals: 31, clubId: 'c4', leagueId: 'GER', countryId: 'country.GER' }),
    ];
    let consecutive: Record<string, number> = {};
    let last: Record<string, number> = {};
    let maxConsecutive = 0;
    let prevWinner = '';
    let streak = 0;
    for (let season = 1; season <= 20; season++) {
      const { ballonDorWinnerId } = computeAwards({
        candidates: pool,
        leagueChampions: {},
        domesticCupChampions: {},
        season,
        rng: new Prando(`r-${season}`),
      });
      streak = ballonDorWinnerId === prevWinner ? streak + 1 : 1;
      maxConsecutive = Math.max(maxConsecutive, streak);
      prevWinner = ballonDorWinnerId;
      // Update the ledger the way tickSeason does.
      consecutive = { ...consecutive };
      last = { ...last };
      for (const id of Object.keys(consecutive)) {
        if (id !== ballonDorWinnerId) consecutive[id] = 0;
      }
      consecutive[ballonDorWinnerId] = (last[ballonDorWinnerId] === season - 1
        ? (consecutive[ballonDorWinnerId] ?? 0) + 1
        : 1);
      last[ballonDorWinnerId] = season;
      pool = pool.map((c) => ({
        ...c,
        ballonDorWins: c.id === ballonDorWinnerId ? c.ballonDorWins + 1 : c.ballonDorWins,
        consecutiveBallonDor: consecutive[c.id] ?? 0,
        lastBallonDorSeason: last[c.id] ?? 0,
      }));
    }
    expect(maxConsecutive).toBeLessThanOrEqual(3);
  });

  it('the PLAYER is subject to the same Ballon d\'Or recency cap as NPC stars (SC3 / CR-02)', () => {
    // Regression for the 02 gap: tickSeason/seasonGala used to build the player's
    // award candidate with hardcoded consecutiveBallonDor:0, so an elite player
    // could win the Ballon d'Or forever with no rotation penalty. Now the player's
    // accrued ledger is threaded into the candidate. Here an elite player who has
    // ALREADY won 3 in a row carries that ledger; a comparable rival must take the
    // 4th — exactly as the NPC rotation guarantees.
    const player = cand({
      id: 'player.user',
      ovr: 93,
      goals: 34,
      assists: 12,
      clubId: 'club.eng.LON',
      leagueId: 'ENG',
      ballonDorWins: 3,
      consecutiveBallonDor: 3,
      lastBallonDorSeason: 5,
    });
    const rival = cand({
      id: 'rival',
      ovr: 92,
      goals: 33,
      assists: 12,
      clubId: 'club.esp.MAD',
      leagueId: 'ESP',
      countryId: 'country.ESP',
    });
    // Season 6 = the player's 4th consecutive bid. The recency penalty must drop
    // the player below the (penalty-free) rival.
    const { ballonDorWinnerId } = computeAwards({
      candidates: [player, rival],
      leagueChampions: {},
      domesticCupChampions: {},
      season: 6,
      rng: new Prando('cap'),
    });
    expect(ballonDorWinnerId).toBe('rival');
    // Sanity: with NO prior ledger the same elite player WOULD win (proving it's
    // the recency cap doing the work, not a raw scoring gap).
    const freshPlayer = cand({ ...player, ballonDorWins: 0, consecutiveBallonDor: 0, lastBallonDorSeason: 0 });
    const fresh = computeAwards({
      candidates: [freshPlayer, rival],
      leagueChampions: {},
      domesticCupChampions: {},
      season: 6,
      rng: new Prando('cap'),
    });
    expect(fresh.ballonDorWinnerId).toBe('player.user');
  });

  it('recencyPenalty grows with consecutive wins (the rotation lever)', () => {
    const fresh = cand({ id: 'a', consecutiveBallonDor: 0, lastBallonDorSeason: 0 });
    const repeat = cand({ id: 'a', consecutiveBallonDor: 3, lastBallonDorSeason: 5 });
    expect(recencyPenalty(fresh, 6)).toBe(0);
    expect(recencyPenalty(repeat, 6)).toBeGreaterThan(0);
  });

  it('synthesizeStarStats: attackers out-score defenders deterministically', () => {
    const st = synthesizeStarStats({ ovr: 88, positionId: 'ST' }, new Prando('p'));
    const cb = synthesizeStarStats({ ovr: 88, positionId: 'CB' }, new Prando('p'));
    expect(st.goals).toBeGreaterThanOrEqual(cb.goals);
  });
});
