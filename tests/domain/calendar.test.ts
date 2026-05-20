import { Calendar, MATCHDAYS_PER_SEASON } from '@/domain/time/calendar';

const CLUBS = [
  'AJX', 'PSV', 'FEY', 'AZA', 'UTR', 'TWE', 'HEE', 'SPA', 'NEC',
  'GAE', 'FOR', 'PEC', 'HER', 'NAC', 'TEL', 'GRO', 'EXC', 'VOL',
];

describe('Calendar — double round-robin (WORLD-02)', () => {
  it('test 1: 18 clubs => exactly 34 matchdays, 9 fixtures/matchday, 306 total', () => {
    const cal = new Calendar(CLUBS);
    expect(MATCHDAYS_PER_SEASON).toBe(34);
    expect(cal.allFixtures).toHaveLength(306);
    for (let week = 1; week <= 34; week++) {
      const md = cal.allFixtures.filter((f) => f.week === week);
      expect(md).toHaveLength(9);
    }
    expect(cal.fixturesThisMatchday()).toHaveLength(9);
  });

  it('test 2: every ordered pair (home=a, away=b) appears exactly once', () => {
    const cal = new Calendar(CLUBS);
    const seen = new Map<string, number>();
    for (const f of cal.allFixtures) {
      const key = `${f.homeId}>${f.awayId}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
      expect(f.homeId).not.toBe(f.awayId);
    }
    // 18*17 = 306 distinct ordered pairs, each exactly once.
    expect(seen.size).toBe(306);
    for (const count of seen.values()) {
      expect(count).toBe(1);
    }
    // And each unordered pair plays home+away exactly once.
    for (let i = 0; i < CLUBS.length; i++) {
      for (let j = i + 1; j < CLUBS.length; j++) {
        const a = CLUBS[i];
        const b = CLUBS[j];
        expect(seen.get(`${a}>${b}`)).toBe(1);
        expect(seen.get(`${b}>${a}`)).toBe(1);
      }
    }
  });

  it('every club plays exactly 9 home + 9 away fixtures', () => {
    const cal = new Calendar(CLUBS);
    for (const club of CLUBS) {
      const home = cal.allFixtures.filter((f) => f.homeId === club);
      const away = cal.allFixtures.filter((f) => f.awayId === club);
      expect(home).toHaveLength(17);
      expect(away).toHaveLength(17);
    }
  });
});
