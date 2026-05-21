import type Prando from 'prando';
import {
  padToPowerOfTwo,
  resolveKnockout,
  type TournamentTeam,
} from './tournament';
import type { TournamentV2T } from '../../persistence/schema';

/**
 * 02-03 (D-13 / WORLD-01) — the per-league domestic cup.
 *
 * Each of the 6 modeled leagues runs its own playable domestic cup every season:
 * a single-league aggregate-fidelity KNOCKOUT over that league's clubs. It REUSES
 * the SAME exported bracket helpers from tournament.ts (`resolveKnockout` +
 * `padToPowerOfTwo`) — there is exactly ONE bracket implementation. There is no
 * group stage (a domestic cup is straight single-elimination), so `groups` is
 * empty; the champion is always one of that league's own clubs.
 *
 * Consumes only the supplied `rng` stream (rng.cont — shared with the continental
 * cup, both club competitions). Deterministic per seed: running twice with the
 * same seed yields a byte-identical bracket + champion.
 */
export function resolveDomesticCup(
  leagueId: string,
  leagueClubs: TournamentTeam[],
  season: number,
  rng: Prando,
): TournamentV2T {
  // Seed the bracket by descending overall (then id) so the strongest clubs are
  // top-seeded and meet late — the same deterministic ordering tournament.ts uses.
  const seeded = [...leagueClubs].sort((a, b) =>
    b.overall !== a.overall ? b.overall - a.overall : a.id < b.id ? -1 : 1,
  );
  const ko = resolveKnockout(padToPowerOfTwo(seeded), rng);

  return {
    kind: 'domesticCup',
    season,
    leagueId,
    groups: [],
    knockout: ko.rounds,
    champion: ko.champion,
  };
}
