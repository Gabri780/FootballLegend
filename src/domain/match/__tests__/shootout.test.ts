import { resolveShootout, type ShootoutContext } from '../shootout';
import { hashSeed } from '../../rng';

/**
 * 05-03 Task 2 (CAR-05 / D-14 / D-15 / D-16) — the pure kick-by-kick shootout.
 *
 * Standard 5-kick alternating order, then sudden death; the player kicks ONLY if
 * their slot comes up before the shootout is decided; deterministic given the
 * numeric seed (and, when the player kicks, the recorded choice). CR-01: the
 * shootout now resolves from a NUMERIC seed (not a Prando) so the UI can reproduce
 * it after the player records their choice.
 */

/** A numeric seed from a stable label (mirrors the name-derived sub-stream seeding). */
function seedOf(label: string): number {
  return hashSeed(label);
}

function ctx(over: Partial<ShootoutContext> = {}): ShootoutContext {
  return {
    playerSlot: 4,
    playerSide: 'home',
    takerStats: { penalties: 75, composure: 75 },
    keeperRating: 68,
    ...over,
  };
}

describe('resolveShootout (CAR-05)', () => {
  it('produces a result with a winner over 500 seeds', () => {
    for (let i = 0; i < 500; i++) {
      const r = resolveShootout(ctx(), seedOf(`w-${i}`));
      expect(['home', 'away']).toContain(r.winner);
      expect(r.kicks.length).toBeGreaterThan(0);
    }
  });

  it('the winner has the higher final tally', () => {
    for (let i = 0; i < 200; i++) {
      const r = resolveShootout(ctx(), seedOf(`tally-${i}`));
      const last = r.kicks[r.kicks.length - 1];
      const winnerScore = r.winner === 'home' ? last.homeScore : last.awayScore;
      const loserScore = r.winner === 'home' ? last.awayScore : last.homeScore;
      expect(winnerScore).toBeGreaterThan(loserScore);
    }
  });

  it('alternates home/away in the kick order', () => {
    const r = resolveShootout(ctx(), seedOf('order'));
    for (let i = 0; i < r.kicks.length; i++) {
      expect(r.kicks[i].takerSide).toBe(i % 2 === 0 ? 'home' : 'away');
    }
  });

  it('the kick index is 1-based and contiguous', () => {
    const r = resolveShootout(ctx(), seedOf('idx'));
    r.kicks.forEach((k, i) => expect(k.index).toBe(i + 1));
  });

  it('D-15: a shootout decided before the player slot yields playerKicked === false', () => {
    // Search for a seed where the shootout is decided before the player's slot-4
    // home kick (the 7th kick overall). Such seeds exist (a 3-0 lead after 3 each).
    let found = false;
    for (let i = 0; i < 2000 && !found; i++) {
      const r = resolveShootout(ctx({ playerSlot: 4, playerSide: 'home' }), seedOf(`d15-${i}`));
      // The player's slot-4 home kick is kick index 7 (home kicks are odd indices).
      const reachedPlayerSlot = r.kicks.some((k) => k.isPlayer);
      if (!reachedPlayerSlot) {
        found = true;
        expect(r.playerKicked).toBe(false);
        // No kick is flagged as the player's.
        expect(r.kicks.every((k) => !k.isPlayer)).toBe(true);
      }
    }
    expect(found).toBe(true);
  });

  it('when the player slot comes up, exactly one kick is flagged isPlayer', () => {
    // Slot 1 home always comes up (it is the very first kick).
    const r = resolveShootout(ctx({ playerSlot: 1, playerSide: 'home' }), seedOf('p1'));
    const playerKicks = r.kicks.filter((k) => k.isPlayer);
    expect(playerKicks.length).toBe(1);
    expect(playerKicks[0].takerSide).toBe('home');
    expect(r.playerKicked).toBe(true);
  });

  it('determinism: same seed + same choice -> identical sequence', () => {
    const choice = { corner: 'TR' as const, power: 'firm' as const };
    const a = resolveShootout(ctx({ playerSlot: 1, playerChoice: choice }), seedOf('det'));
    const b = resolveShootout(ctx({ playerSlot: 1, playerChoice: choice }), seedOf('det'));
    expect(a).toEqual(b);
  });

  it('a different recorded choice can change the player kick outcome', () => {
    // Over many seeds, two different choices produce different scored-fractions for
    // the player's kick (the choice matters, D-16).
    function playerScoredFraction(choice: {
      corner: 'TL' | 'TR';
      power: 'placed' | 'firm' | 'power';
    }): number {
      let scored = 0;
      const trials = 400;
      for (let i = 0; i < trials; i++) {
        const r = resolveShootout(
          ctx({ playerSlot: 1, playerSide: 'home', playerChoice: choice }),
          seedOf(`choice-${i}`),
        );
        const pk = r.kicks.find((k) => k.isPlayer);
        if (pk?.scored) scored++;
      }
      return scored / trials;
    }
    // Both choices land in a sane band (sanity that the wiring resolves the choice).
    const tl = playerScoredFraction({ corner: 'TL', power: 'firm' });
    const tr = playerScoredFraction({ corner: 'TR', power: 'firm' });
    expect(tl).toBeGreaterThan(0.4);
    expect(tr).toBeGreaterThan(0.4);
    // The choice is NOT inert: a 'placed' vs a 'power' kick over the SAME seeds
    // yields a measurably different player scored-fraction (CR-01 — the input drives
    // the outcome). 'power' carries an independent mishit risk, so it converts less.
    const placed = playerScoredFraction({ corner: 'TR', power: 'placed' });
    const power = playerScoredFraction({ corner: 'TR', power: 'power' });
    expect(placed).not.toBeCloseTo(power, 2);
  });

  it('CR-01: the player-kick outcome is sensitive to the recorded choice on a fixed seed', () => {
    // On a single fixed seed, sweep every corner×power and confirm the player kick is
    // not constant — at least one choice scores and at least one does not. This pins
    // that the choice is genuinely threaded into resolvePenalty (not discarded).
    const corners = ['TL', 'TC', 'TR', 'BL', 'BC', 'BR'] as const;
    const powers = ['placed', 'firm', 'power'] as const;
    const seed = seedOf('cr01-sensitivity');
    const outcomes = new Set<boolean>();
    for (const corner of corners) {
      for (const power of powers) {
        const r = resolveShootout(
          ctx({ playerSlot: 1, playerSide: 'home', playerChoice: { corner, power } }),
          seed,
        );
        const pk = r.kicks.find((k) => k.isPlayer);
        if (pk) outcomes.add(pk.scored);
      }
    }
    // Both a make AND a miss appear across the choice grid on this one seed → the
    // recorded choice changes the kick outcome (the input is no longer inert).
    expect(outcomes.has(true)).toBe(true);
    expect(outcomes.has(false)).toBe(true);
  });
});
