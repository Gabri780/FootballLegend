import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tournamentForSeason, summerYearForSeason, BASE_YEAR } from '@/domain/competitions/worldClock';

describe('worldClock (WORLD-03 / D-25)', () => {
  it('maps season to the correct real summer year from the fixed base year', () => {
    expect(summerYearForSeason(1)).toBe(BASE_YEAR);
    expect(summerYearForSeason(2)).toBe(BASE_YEAR + 1);
    expect(summerYearForSeason(5)).toBe(BASE_YEAR + 4);
  });

  it('schedules the World Cup every 4 years (years ≡ 0 mod 4 from base)', () => {
    // Season 1 summer = BASE_YEAR (phase 0) → World Cup.
    expect(tournamentForSeason(1)).toEqual(['worldCup']);
    expect(tournamentForSeason(5)).toEqual(['worldCup']);
    expect(tournamentForSeason(9)).toEqual(['worldCup']);
  });

  it('schedules Euros + Copa América on the offset cycle (years ≡ 2 mod 4)', () => {
    expect(tournamentForSeason(3)).toEqual(['euros', 'copa']);
    expect(tournamentForSeason(7)).toEqual(['euros', 'copa']);
  });

  it('leaves odd off-summers empty (no tournament)', () => {
    expect(tournamentForSeason(2)).toEqual([]);
    expect(tournamentForSeason(4)).toEqual([]);
    expect(tournamentForSeason(6)).toEqual([]);
  });

  it('is deterministic — same season always returns the same tournament(s)', () => {
    for (let s = 1; s <= 40; s++) {
      expect(tournamentForSeason(s)).toEqual(tournamentForSeason(s));
    }
  });

  it('contains NO rng / Math.random / Date.now (pure season→tournament map)', () => {
    const src = readFileSync(
      join(__dirname, '../../../src/domain/competitions/worldClock.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/Math\.random/);
    expect(src).not.toMatch(/Date\.now\(/);
    expect(src).not.toMatch(/\brng\b/);
    expect(src).not.toMatch(/from '\.\.\/rng'/);
  });
});
