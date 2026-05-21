import { Rng } from '@/domain/rng';
import { createWorld } from '@/domain/world/init';
import { deriveClubOveralls } from '@/domain/world/clubStrength';
import { resolveDomesticCup } from '@/domain/competitions/domesticCup';
import { SIX_LEAGUE_IDS } from '@/domain/world/leagues';
import type { TournamentTeam } from '@/domain/competitions/tournament';

function entrantsFor(leagueId: string, seed = 'dc'): TournamentTeam[] {
  const world = createWorld({ rng: new Rng(seed) });
  const overalls = deriveClubOveralls(world);
  return world.leagues[leagueId].clubs.map((id) => ({ id, overall: overalls[id] ?? 50 }));
}

describe('resolveDomesticCup (D-13 / WORLD-01)', () => {
  it('runs a single-league single-elimination KO and returns a champion + bracket tree', () => {
    const entrants = entrantsFor('NL1');
    const cup = resolveDomesticCup('NL1', entrants, 3, new Rng('cup').cont);

    expect(cup.kind).toBe('domesticCup');
    expect(cup.leagueId).toBe('NL1');
    expect(cup.groups).toEqual([]); // straight knockout, no group stage
    expect(cup.knockout.length).toBeGreaterThan(0);
    expect(cup.champion).not.toBe('');
  });

  it('the champion is always one of that league’s own clubs', () => {
    const entrants = entrantsFor('ENG');
    const clubIds = new Set(entrants.map((e) => e.id));
    const cup = resolveDomesticCup('ENG', entrants, 1, new Rng('eng-cup').cont);
    expect(clubIds.has(cup.champion)).toBe(true);
  });

  it('each of the 6 modeled leagues resolves its own deterministic champion each season', () => {
    const rng = new Rng('all-leagues');
    for (const lid of SIX_LEAGUE_IDS) {
      const entrants = entrantsFor(lid);
      const cup = resolveDomesticCup(lid, entrants, 1, rng.cont);
      const clubIds = new Set(entrants.map((e) => e.id));
      expect(clubIds.has(cup.champion)).toBe(true);
    }
  });

  it('GOLDEN: running the same seed twice yields byte-identical champions for all 6 leagues', () => {
    const run = (): Record<string, string> => {
      const rng = new Rng('determinism');
      const out: Record<string, string> = {};
      for (const lid of SIX_LEAGUE_IDS) {
        const cup = resolveDomesticCup(lid, entrantsFor(lid), 1, rng.cont);
        out[lid] = cup.champion;
      }
      return out;
    };
    expect(run()).toEqual(run());
  });

  it('reuses the shared bracket helpers (no second knockout implementation)', () => {
    // Compile-time guarantee via import; assert the resolver imports from
    // tournament.ts (the ONE bracket implementation).
    const { readFileSync } = require('node:fs') as typeof import('node:fs');
    const { join } = require('node:path') as typeof import('node:path');
    const src = readFileSync(
      join(__dirname, '../../../src/domain/competitions/domesticCup.ts'),
      'utf8',
    );
    expect(src).toMatch(/from '\.\/tournament'/);
    expect(src).toMatch(/resolveKnockout/);
    expect(src).not.toMatch(/function resolveKnockout/); // no re-implementation
  });
});
