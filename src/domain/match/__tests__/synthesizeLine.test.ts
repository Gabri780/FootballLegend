import Prando from 'prando';
import { synthesizeLine, type SynthesizeAttrs } from '../synthesizeLine';
import { PlayerLineV1 } from '../../../persistence/schema';
import type { BracketTieV2T } from '../../../persistence/schema';

/**
 * 05-01 Task 1 (CD-02 / D-09) — the synthesized continental/national player line.
 */

function tie(homeGoals: number, awayGoals: number, playerIsHome = true): BracketTieV2T {
  const homeId = playerIsHome ? 'club.player' : 'club.opp';
  const awayId = playerIsHome ? 'club.opp' : 'club.player';
  const advancerId = homeGoals >= awayGoals ? homeId : awayId;
  return { homeId, awayId, homeGoals, awayGoals, advancerId };
}

const STRIKER: SynthesizeAttrs = { finishing: 90, vision: 80, positionId: 'ST', defending: 30 };
const KEEPER: SynthesizeAttrs = { finishing: 10, vision: 20, positionId: 'GK', defending: 85 };
const CB: SynthesizeAttrs = { finishing: 20, vision: 40, positionId: 'CB', defending: 88 };

describe('synthesizeLine (CD-02 / D-09)', () => {
  it('output validates against PlayerLineV1', () => {
    const line = synthesizeLine(tie(2, 1), 'club.player', STRIKER, 'p1', new Prando('s'));
    expect(() => PlayerLineV1.parse(line)).not.toThrow();
    expect(line.playerId).toBe('p1');
    expect(line.clubId).toBe('club.player');
    expect(line.minutes).toBe(90);
  });

  it('goals never exceed the player-side team goals across 1000 iterations', () => {
    for (let i = 0; i < 1000; i++) {
      const teamGoals = i % 6; // 0..5
      const t = tie(teamGoals, 1);
      const line = synthesizeLine(t, 'club.player', STRIKER, 'p1', new Prando(`seed-${i}`));
      expect(line.goals).toBeLessThanOrEqual(teamGoals);
      expect(line.goals + line.assists).toBeLessThanOrEqual(teamGoals);
    }
  });

  it('rating is always in [1,10] with one decimal', () => {
    for (let i = 0; i < 500; i++) {
      const line = synthesizeLine(tie(i % 5, i % 3), 'club.player', STRIKER, 'p1', new Prando(`r-${i}`));
      expect(line.rating).toBeGreaterThanOrEqual(1);
      expect(line.rating).toBeLessThanOrEqual(10);
      expect(Math.round(line.rating * 10)).toBe(line.rating * 10);
    }
  });

  it('a GK with a clean sheet moves rating OFF 6.0 (position-weighted, D-09)', () => {
    // 0-0 win-ish: keeper, clean sheet, no goals/assists. A striker would sit ~6.0.
    const gkLine = synthesizeLine(tie(1, 0), 'club.player', KEEPER, 'p1', new Prando('clean'));
    expect(gkLine.goals).toBe(0);
    // The defensive clean-sheet term lifts the keeper meaningfully above 6.0.
    expect(gkLine.rating).toBeGreaterThan(6.3);
  });

  it('a CB with a clean sheet rates higher than the same CB conceding two', () => {
    const clean = synthesizeLine(tie(0, 0), 'club.player', CB, 'p1', new Prando('cb-clean'));
    const conceded = synthesizeLine(tie(0, 2), 'club.player', CB, 'p1', new Prando('cb-clean'));
    expect(clean.rating).toBeGreaterThan(conceded.rating);
  });

  it('identical seed + inputs → identical line (deterministic)', () => {
    const a = synthesizeLine(tie(3, 1), 'club.player', STRIKER, 'p1', new Prando('det'));
    const b = synthesizeLine(tie(3, 1), 'club.player', STRIKER, 'p1', new Prando('det'));
    expect(a).toEqual(b);
  });

  it('sources teamGoals from the away side when the player is away', () => {
    // away player, scoreline home 0 - away 4 → up to 4 player goals possible.
    const t = tie(0, 4, false);
    const line = synthesizeLine(t, 'club.player', STRIKER, 'p1', new Prando('away'));
    expect(line.goals).toBeLessThanOrEqual(4);
    expect(line.clubId).toBe('club.player');
  });
});
