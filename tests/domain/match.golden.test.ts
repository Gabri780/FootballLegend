import { Rng } from '@/domain/rng';
import { resolveMatch, type ResolveMatchContext } from '@/domain/match/oneShotResolver';
import { createWorld } from '@/domain/world/init';
import type { SquadMember } from '@/domain/match/playerLine';

// SC5 — per-match byte-identical determinism. This is the load-bearing
// reproducibility contract: identical seed + inputs => identical match outcome.
describe('match resolver — INFRA-02 / SC5 determinism', () => {
  it('same seed + same inputs produces byte-identical outcome', () => {
    const seed = 'golden-match-001';
    const rng1 = new Rng(seed);
    const rng2 = new Rng(seed);
    const w1 = createWorld({ rng: rng1 });
    const w2 = createWorld({ rng: rng2 });
    const fixture = w1.leagues.NL1.calendar.fixturesThisMatchday()[0];

    const ctx1: ResolveMatchContext = {
      squads: w1.leagues.NL1.squads as Record<string, SquadMember[]>,
      userPlayerId: null,
    };
    const ctx2: ResolveMatchContext = {
      squads: w2.leagues.NL1.squads as Record<string, SquadMember[]>,
      userPlayerId: null,
    };

    const r1 = resolveMatch(fixture, ctx1, rng1.match);
    const r2 = resolveMatch(fixture, ctx2, rng2.match);
    expect(JSON.stringify(r1)).toEqual(JSON.stringify(r2));
  });

  it('golden snapshot regression', () => {
    const rng = new Rng('phase1-golden-fixture');
    const w = createWorld({ rng });
    const fixture = w.leagues.NL1.calendar.fixturesThisMatchday()[0];
    const ctx: ResolveMatchContext = {
      squads: w.leagues.NL1.squads as Record<string, SquadMember[]>,
      userPlayerId: null,
    };
    const result = resolveMatch(fixture, ctx, rng.match);
    expect(result).toMatchSnapshot();
  });
});
