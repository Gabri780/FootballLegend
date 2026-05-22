import { playerLiveTie } from '../liveTrigger';
import type { BracketRoundV2T, BracketTieV2T, TournamentV2T } from '../../../persistence/schema';

/**
 * 05-01 Task 1 — the LOCKED CAR-03 trigger ruleset (D-01 / D-03), test-verified.
 */

function tie(homeId: string, awayId: string): BracketTieV2T {
  return { homeId, awayId, homeGoals: 1, awayGoals: 0, advancerId: homeId };
}

function round(label: string, ties: BracketTieV2T[]): BracketRoundV2T {
  return { round: label, ties };
}

function tournament(kind: TournamentV2T['kind'], knockout: BracketRoundV2T[]): TournamentV2T {
  return { kind, season: 4, groups: [], knockout, champion: 'club.X' };
}

const PLAYER_CLUB = 'club.player';

describe('playerLiveTie (CAR-03 locked ruleset)', () => {
  it('continental: returns the R16 tie when the player appears in R16', () => {
    const t = tournament('continental', [
      round('R16', [tie('club.a', 'club.b'), tie(PLAYER_CLUB, 'club.c')]),
      round('QF', [tie('club.x', 'club.y')]),
    ]);
    const out = playerLiveTie(t, PLAYER_CLUB, 'continental');
    expect(out).not.toBeNull();
    expect(out?.round).toBe('R16');
    expect(out?.tie.homeId).toBe(PLAYER_CLUB);
  });

  it('continental: returns the QF tie when the player appears only in QF (not R16)', () => {
    const t = tournament('continental', [
      round('R16', [tie('club.a', 'club.b')]),
      round('QF', [tie('club.c', PLAYER_CLUB)]),
    ]);
    const out = playerLiveTie(t, PLAYER_CLUB, 'continental');
    expect(out?.round).toBe('QF');
    expect(out?.tie.awayId).toBe(PLAYER_CLUB);
  });

  it('continental: returns null when the player appears ONLY in a pre-R16 round', () => {
    const t = tournament('continental', [
      round('R32', [tie(PLAYER_CLUB, 'club.b')]),
      round('R16', [tie('club.a', 'club.c')]),
    ]);
    expect(playerLiveTie(t, PLAYER_CLUB, 'continental')).toBeNull();
  });

  it('continental: returns null when the player is absent from every KO round', () => {
    const t = tournament('continental', [round('R16', [tie('club.a', 'club.b')])]);
    expect(playerLiveTie(t, PLAYER_CLUB, 'continental')).toBeNull();
  });

  it.each(['worldCup', 'euros', 'copa'] as const)(
    '%s: ANY KO round the team appears in returns the tie (no R16+ filter)',
    (kind) => {
      const t = tournament(kind, [
        round('R32', [tie(PLAYER_CLUB, 'nation.b')]),
        round('R16', [tie('nation.a', 'nation.c')]),
      ]);
      const out = playerLiveTie(t, PLAYER_CLUB, kind);
      expect(out?.round).toBe('R32');
    },
  );

  it.each(['worldCup', 'euros', 'copa'] as const)(
    '%s: a team absent from every KO round returns null',
    (kind) => {
      const t = tournament(kind, [round('R16', [tie('nation.a', 'nation.b')])]);
      expect(playerLiveTie(t, PLAYER_CLUB, kind)).toBeNull();
    },
  );

  it('domesticCup never triggers live (returns null even when present)', () => {
    const t = tournament('domesticCup', [round('F', [tie(PLAYER_CLUB, 'club.b')])]);
    expect(playerLiveTie(t, PLAYER_CLUB, 'domesticCup')).toBeNull();
  });
});
