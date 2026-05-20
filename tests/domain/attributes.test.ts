import { SUB_STATS_BY_FACE, type Position } from '@/domain/attributes/schema';
import { computeFaceFromSubStats, computeOvr, POSITION_FACE_WEIGHTS } from '@/domain/attributes/ovr';

const ALL_POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];

describe('attribute math — CD-02 / CD-03', () => {
  it('every POSITION_FACE_WEIGHTS row sums to exactly 100 (CD-03 invariant)', () => {
    for (const pos of ALL_POSITIONS) {
      const sum = POSITION_FACE_WEIGHTS[pos].reduce((a, b) => a + b, 0);
      expect(sum).toBe(100);
    }
  });

  it('SUB_STATS_BY_FACE total flat count equals 28 (D-05)', () => {
    const total = Object.values(SUB_STATS_BY_FACE).reduce((acc, list) => acc + list.length, 0);
    expect(total).toBe(28);
  });

  it('the 28 sub-stat keys are unique across all faces', () => {
    const flat = Object.values(SUB_STATS_BY_FACE).flat();
    expect(new Set(flat).size).toBe(flat.length);
  });

  it('computeFaceFromSubStats returns the rounded mean of the face sub-stats', () => {
    const subStats: Record<string, number> = {};
    for (const key of SUB_STATS_BY_FACE.pace) subStats[key] = 80;
    expect(computeFaceFromSubStats('pace', subStats)).toBe(80);
  });

  it('computeOvr ST spot-check returns 82', () => {
    // ST weights [20,40,5,20,0,15]: (80*20 + 90*40 + 60*5 + 80*20 + 30*0 + 75*15)/100
    // = (1600 + 3600 + 300 + 1600 + 0 + 1125)/100 = 8225/100 = 82.25 -> 82
    expect(
      computeOvr('ST', { pace: 80, shooting: 90, passing: 60, dribbling: 80, defending: 30, physical: 75 }),
    ).toBe(82);
  });

  it('computeOvr CB spot-check', () => {
    // CB weights [5,0,15,10,55,15]: (70*5 + 40*0 + 60*15 + 55*10 + 85*55 + 80*15)/100
    // = (350 + 0 + 900 + 550 + 4675 + 1200)/100 = 7675/100 = 76.75 -> 77
    expect(
      computeOvr('CB', { pace: 70, shooting: 40, passing: 60, dribbling: 55, defending: 85, physical: 80 }),
    ).toBe(77);
  });

  it('computeOvr GK spot-check', () => {
    // GK weights [0,0,15,10,50,25]: (50*0 + 50*0 + 60*15 + 65*10 + 80*50 + 70*25)/100
    // = (0 + 0 + 900 + 650 + 4000 + 1750)/100 = 7300/100 = 73
    expect(
      computeOvr('GK', { pace: 50, shooting: 50, passing: 60, dribbling: 65, defending: 80, physical: 70 }),
    ).toBe(73);
  });

  it('computeOvr CM spot-check', () => {
    // CM weights [15,15,30,20,10,10]: (70*15 + 65*15 + 80*30 + 75*20 + 60*10 + 70*10)/100
    // = (1050 + 975 + 2400 + 1500 + 600 + 700)/100 = 7225/100 = 72.25 -> 72
    expect(
      computeOvr('CM', { pace: 70, shooting: 65, passing: 80, dribbling: 75, defending: 60, physical: 70 }),
    ).toBe(72);
  });

  it('computeOvr clamps to [1,99]', () => {
    const zero = { pace: 0, shooting: 0, passing: 0, dribbling: 0, defending: 0, physical: 0 };
    const max = { pace: 99, shooting: 99, passing: 99, dribbling: 99, defending: 99, physical: 99 };
    for (const pos of ALL_POSITIONS) {
      expect(computeOvr(pos, zero)).toBe(1);
      expect(computeOvr(pos, max)).toBe(99);
    }
  });
});
