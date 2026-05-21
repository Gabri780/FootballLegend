/**
 * 02-03 (WORLD-03 / D-25) — the fixed-base-year world clock.
 *
 * Maps a season counter (season 1 = the first career season) onto the real
 * international-tournament calendar, deterministically and with NO RNG (the model
 * is src/domain/time/calendar.ts — pure date math). The 30-year harness relies on
 * this being a pure function of the season number.
 *
 * Real cycle (D-25): a fixed base year anchors the schedule. The summer BETWEEN
 * league season S and S+1 hosts whichever tournament(s) fall in that calendar
 * year. World Cup runs every 4 years; the Euros run on their own 4-year cycle
 * offset by 2 years from the World Cup; the Copa América runs on its 4-year
 * cycle. We anchor so that:
 *   - World Cup falls in years ≡ 0 (mod 4) from the base    → seasons 4, 8, 12…
 *   - Euros / Copa América fall in years ≡ 2 (mod 4)        → seasons 2, 6, 10…
 * so every even summer has an international tournament and the World Cup and the
 * continental national tournaments never collide (matching the real alternation).
 *
 * Returns the tournament kind(s) firing in the summer after season `season`.
 * NOTE: this is a pure season→calendar map; it does NOT consume any RNG and must
 * never import the Rng (asserted by the unit test).
 */

import { addYears } from 'date-fns';

/** The international tournament kinds the world clock can schedule. */
export type WorldClockTournament = 'worldCup' | 'euros' | 'copa';

/** A fixed real base year the clock is anchored to (D-25). Deterministic. */
export const BASE_YEAR = 2024;

/**
 * The real calendar year of the summer that follows league season `season`.
 * Season 1's summer is BASE_YEAR; each subsequent season advances one year.
 * Uses date-fns for the calendar step (no timezone surprises) — still pure.
 */
export function summerYearForSeason(season: number): number {
  const base = new Date(Date.UTC(BASE_YEAR, 0, 1));
  return addYears(base, season - 1).getUTCFullYear();
}

/**
 * Which international tournament(s) fire in the summer after league season
 * `season` (D-25). World Cup on years ≡ 0 (mod 4) from BASE_YEAR; Euros + Copa
 * América on years ≡ 2 (mod 4). Returns [] for an odd "off" summer. Two calls
 * with the same season always return the same tournaments (deterministic).
 */
export function tournamentForSeason(season: number): WorldClockTournament[] {
  const year = summerYearForSeason(season);
  const phase = ((year - BASE_YEAR) % 4 + 4) % 4;
  if (phase === 0) return ['worldCup'];
  if (phase === 2) return ['euros', 'copa'];
  return [];
}
