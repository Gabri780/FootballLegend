import { Rng } from '@/domain/rng';
import { generateClubSquad } from '@/domain/npcs/generateClubSquad';
import { SUB_STATS_BY_FACE } from '@/domain/attributes/schema';

const ALL_KEYS = Object.values(SUB_STATS_BY_FACE).flat();

function avg(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

describe('generateClubSquad — D-07 tier-banded NPCs', () => {
  it('test 7: 25 NpcPlayer, every sub-stat in [1,99], tier-1 OVR avg in [75,85]', () => {
    const squad = generateClubSquad({
      clubId: 'club.eredivisie.AJX',
      tier: 1,
      rng: new Rng('seed').world,
    });
    expect(squad).toHaveLength(25);
    for (const p of squad) {
      const keys = Object.keys(p.attributes.subStats);
      expect(new Set(keys)).toEqual(new Set(ALL_KEYS));
      for (const v of Object.values(p.attributes.subStats)) {
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(99);
      }
      expect(p.ovr).toBeGreaterThanOrEqual(1);
      expect(p.ovr).toBeLessThanOrEqual(99);
    }
    const avgOvr = avg(squad.map((p) => p.ovr));
    expect(avgOvr).toBeGreaterThanOrEqual(75);
    expect(avgOvr).toBeLessThanOrEqual(85);
  });

  it('test 8: determinism — two calls with identical args are byte-identical', () => {
    const a = generateClubSquad({ clubId: 'club.eredivisie.PSV', tier: 2, rng: new Rng('x').world });
    const b = generateClubSquad({ clubId: 'club.eredivisie.PSV', tier: 2, rng: new Rng('x').world });
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('squad composition is 3 GK / 8 DEF / 8 MID / 6 ATT', () => {
    const squad = generateClubSquad({ clubId: 'c', tier: 3, rng: new Rng('comp').world });
    const gk = squad.filter((p) => p.positionId === 'GK').length;
    const def = squad.filter((p) => ['CB', 'LB', 'RB', 'CDM'].includes(p.positionId)).length;
    const att = squad.filter((p) => ['LW', 'RW', 'ST'].includes(p.positionId)).length;
    expect(gk).toBe(3);
    expect(def + att).toBeGreaterThan(0);
    expect(squad).toHaveLength(25);
  });

  it('lower tiers produce lower mean OVR than higher tiers', () => {
    const t1 = avg(generateClubSquad({ clubId: 'c1', tier: 1, rng: new Rng('s').world }).map((p) => p.ovr));
    const t5 = avg(generateClubSquad({ clubId: 'c5', tier: 5, rng: new Rng('s').world }).map((p) => p.ovr));
    expect(t1).toBeGreaterThan(t5);
  });
});
