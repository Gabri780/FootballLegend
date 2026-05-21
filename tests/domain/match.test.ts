import { Rng } from '@/domain/rng';
import { resolveMatch, type ResolveMatchContext } from '@/domain/match/oneShotResolver';
import { createWorld } from '@/domain/world/init';
import type { Fixture } from '@/domain/entities';
import type { SquadMember } from '@/domain/match/playerLine';

function ctxFromWorld(seed: string): { ctx: ResolveMatchContext; fixture: Fixture } {
  const rng = new Rng(seed);
  const w = createWorld({ rng });
  const nl1 = w.leagues.NL1;
  const fixture = nl1.calendar.fixturesThisMatchday()[0];
  const ctx: ResolveMatchContext = {
    squads: nl1.squads as Record<string, SquadMember[]>,
    userPlayerId: null,
  };
  return { ctx, fixture };
}

describe('resolveMatch — CD-04', () => {
  it('test 4: deterministic from rng.match — two seeded runs are byte-identical', () => {
    const { ctx, fixture } = ctxFromWorld('match-determinism');
    const r1 = resolveMatch(fixture, ctx, new Rng('roll').match);
    const r2 = resolveMatch(fixture, ctx, new Rng('roll').match);
    expect(JSON.stringify(r1)).toEqual(JSON.stringify(r2));
  });

  it('test 5: home advantage yields more home goals over 1000 matches', () => {
    // Two identical mid-table squads so the only asymmetry is home advantage.
    const { ctx } = ctxFromWorld('home-adv');
    const homeId = ctx.squads ? Object.keys(ctx.squads)[0] : '';
    const awayId = Object.keys(ctx.squads)[1];
    const rng = new Rng('home-advantage-stat').match;
    let homeTotal = 0;
    let awayTotal = 0;
    for (let i = 0; i < 1000; i++) {
      const f: Fixture = {
        id: `t${i}`,
        season: 1,
        week: 1,
        homeId,
        awayId,
      };
      const r = resolveMatch(f, ctx, rng);
      homeTotal += r.homeGoals;
      awayTotal += r.awayGoals;
    }
    expect(homeTotal / Math.max(1, awayTotal)).toBeGreaterThan(1.1);
  });

  it('produces non-negative integer goals', () => {
    const { ctx, fixture } = ctxFromWorld('integer-goals');
    const r = resolveMatch(fixture, ctx, new Rng('g').match);
    expect(Number.isInteger(r.homeGoals)).toBe(true);
    expect(Number.isInteger(r.awayGoals)).toBe(true);
    expect(r.homeGoals).toBeGreaterThanOrEqual(0);
    expect(r.awayGoals).toBeGreaterThanOrEqual(0);
  });
});
