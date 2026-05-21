import { Rng } from '@/domain/rng';
import { startBeef, escalateBeef, coolBeef } from '@/domain/life/relationships/beef';
import type { NamedStarV2T } from '@/persistence/schema';

/**
 * 03-04 Task 2 — beef = a stateful arc bound to a NAMED rival from the
 * persistent world.namedStars roster (D-15 / D-31 / LIFE-IMG-05). It recurs
 * across beats (escalate/cool) and an escalation moves reputation.
 */

function fakeStar(id: string): NamedStarV2T {
  return {
    id,
    clubId: 'club.X',
    leagueId: 'NL1',
    countryId: 'country.NL',
    positionId: 'ST',
    attributes: {
      pace: 80,
      shooting: 80,
      passing: 70,
      dribbling: 80,
      defending: 40,
      physical: 75,
      subStats: {} as NamedStarV2T['attributes']['subStats'],
    },
    ovr: 84,
    age: 27,
    peakAge: 27,
    retiresAtAge: 34,
    ballonDorWins: 0,
    lastBallonDorSeason: 0,
    consecutiveBallonDor: 0,
  };
}

const ROSTER: NamedStarV2T[] = [fakeStar('star.A'), fakeStar('star.B'), fakeStar('star.C')];

describe('startBeef — binds a rival from world.namedStars (D-15 / D-31)', () => {
  it('selects a rivalId that is a member of the passed roster (reuses, never invents)', () => {
    const { rivalId } = startBeef(ROSTER, new Rng('beef').lifeRoll);
    expect(ROSTER.map((s) => s.id)).toContain(rivalId);
  });

  it('returns arcData carrying the rival + an intensity', () => {
    const { rivalId, arcData } = startBeef(ROSTER, new Rng('beef').lifeRoll);
    expect(typeof arcData.intensity).toBe('number');
    expect(arcData.intensity).toBeGreaterThan(0);
    expect(rivalId.length).toBeGreaterThan(0);
  });

  it('selection is deterministic (same seed -> same rival)', () => {
    const a = startBeef(ROSTER, new Rng('same').lifeRoll);
    const b = startBeef(ROSTER, new Rng('same').lifeRoll);
    expect(a.rivalId).toBe(b.rivalId);
  });
});

describe('escalateBeef / coolBeef — stateful arc (D-15)', () => {
  it('escalation raises intensity; cooling lowers it', () => {
    const { arcData } = startBeef(ROSTER, new Rng('arc').lifeRoll);
    const hot = escalateBeef(arcData);
    expect(hot.arcData.intensity).toBeGreaterThan(arcData.intensity);
    const cooled = coolBeef(hot.arcData);
    expect(cooled.intensity).toBeLessThan(hot.arcData.intensity);
  });

  it('an escalation yields a reputation effect (recurring media event — LIFE-IMG-05)', () => {
    const { arcData } = startBeef(ROSTER, new Rng('rep').lifeRoll);
    const { reputationDelta } = escalateBeef(arcData);
    expect(typeof reputationDelta).toBe('number');
    expect(reputationDelta).not.toBe(0);
  });

  it('intensity never goes below zero on repeated cooling', () => {
    let data = { intensity: 1, rivalIndex: 0 };
    for (let i = 0; i < 10; i++) data = coolBeef(data);
    expect(data.intensity).toBeGreaterThanOrEqual(0);
  });
});
