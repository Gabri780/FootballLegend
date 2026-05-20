import { Calendar } from '@/domain/time/calendar';

const CLUBS = [
  'AJX', 'PSV', 'FEY', 'AZA', 'UTR', 'TWE', 'HEE', 'SPA', 'NEC',
  'GAE', 'FOR', 'PEC', 'HER', 'NAC', 'TEL', 'GRO', 'EXC', 'VOL',
];

describe('Calendar.advance — season boundary', () => {
  it('test 3: advancing within a season increments week', () => {
    const cal = new Calendar(CLUBS, 1, 1);
    const next = cal.advance();
    expect(next.currentDate).toEqual({ season: 1, week: 2 });
  });

  it('test 3: advancing at week 34 rolls over to {season: N+1, week: 1}', () => {
    let cal = new Calendar(CLUBS, 3, 34);
    expect(cal.currentDate).toEqual({ season: 3, week: 34 });
    cal = cal.advance();
    expect(cal.currentDate).toEqual({ season: 4, week: 1 });
  });

  it('the new season has a fresh full 306-fixture calendar', () => {
    const cal = new Calendar(CLUBS, 1, 34).advance();
    expect(cal.allFixtures).toHaveLength(306);
    expect(cal.allFixtures.every((f) => f.season === 2)).toBe(true);
  });

  it('advancing 34 times from week 1 lands at the next season week 1', () => {
    let cal = new Calendar(CLUBS, 1, 1);
    for (let i = 0; i < 34; i++) cal = cal.advance();
    expect(cal.currentDate).toEqual({ season: 2, week: 1 });
  });
});
