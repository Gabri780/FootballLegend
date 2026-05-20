import type { Fixture } from '../entities';

export interface GameDate {
  season: number;
  week: number;
}

export const MATCHDAYS_PER_SEASON = 34;

/**
 * Double round-robin calendar for an 18-club league (WORLD-02).
 *
 * Built via the classic **Berger table** (circle method): for N=18 clubs the
 * single round-robin has N-1=17 rounds of N/2=9 fixtures; doubling it (swapping
 * home/away in the second half) yields 34 matchdays x 9 fixtures = 306 fixtures,
 * where every ordered pair (home=a, away=b) appears exactly once.
 *
 * Pure + deterministic: fixtures are a pure function of the club-ID order. No
 * RNG, no I/O — the SC5 determinism contract holds at the calendar layer.
 */
export class Calendar {
  readonly season: number;
  readonly week: number;
  readonly clubs: string[];
  private readonly fixtures: Fixture[];

  constructor(clubs: string[], season = 1, week = 1, fixtures?: Fixture[]) {
    this.clubs = clubs;
    this.season = season;
    this.week = week;
    this.fixtures = fixtures ?? Calendar.buildFixtures(clubs, season);
  }

  /** The current {season, week}. */
  get currentDate(): GameDate {
    return { season: this.season, week: this.week };
  }

  /** All fixtures across the whole season (306 for 18 clubs). */
  get allFixtures(): Fixture[] {
    return this.fixtures;
  }

  /** The 9 fixtures scheduled for the current matchday (this.week). */
  fixturesThisMatchday(): Fixture[] {
    return this.fixtures.filter((f) => f.week === this.week);
  }

  /**
   * Advance one matchday. Week 1..33 -> week+1 (same fixtures); at week 34 the
   * season rolls over to {season+1, week:1} with a freshly-built fixture list.
   */
  advance(): Calendar {
    if (this.week >= MATCHDAYS_PER_SEASON) {
      return new Calendar(this.clubs, this.season + 1, 1);
    }
    return new Calendar(this.clubs, this.season, this.week + 1, this.fixtures);
  }

  /**
   * Berger circle-method double round-robin. Returns season*34 weeks worth of
   * fixtures with deterministic IDs.
   */
  private static buildFixtures(clubs: string[], season: number): Fixture[] {
    const n = clubs.length;
    if (n % 2 !== 0) {
      throw new Error(`Calendar requires an even club count, got ${n}`);
    }
    const half = n / 2;
    const rotation = [...clubs];
    const fixtures: Fixture[] = [];
    const singleRounds = n - 1; // 17 for 18 clubs

    for (let round = 0; round < singleRounds; round++) {
      const firstLegWeek = round + 1; // 1..17
      const secondLegWeek = round + 1 + singleRounds; // 18..34
      for (let i = 0; i < half; i++) {
        const a = rotation[i];
        const b = rotation[n - 1 - i];
        // Alternate home/away by round so each club's home games are balanced.
        const homeFirst = (round + i) % 2 === 0;
        const firstHome = homeFirst ? a : b;
        const firstAway = homeFirst ? b : a;

        fixtures.push({
          id: `s${season}.w${firstLegWeek}.${firstHome}-${firstAway}`,
          season,
          week: firstLegWeek,
          homeId: firstHome,
          awayId: firstAway,
        });
        // Second leg: swap venue.
        fixtures.push({
          id: `s${season}.w${secondLegWeek}.${firstAway}-${firstHome}`,
          season,
          week: secondLegWeek,
          homeId: firstAway,
          awayId: firstHome,
        });
      }
      // Rotate all but the first element (standard circle method).
      const fixed = rotation[0];
      const rest = rotation.slice(1);
      rest.unshift(rest.pop() as string);
      rotation.splice(0, rotation.length, fixed, ...rest);
    }

    return fixtures;
  }
}
