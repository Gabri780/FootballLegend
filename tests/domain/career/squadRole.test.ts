import {
  computeSquadRole,
  minutesForRole,
  MINUTES_BY_ROLE,
  type SquadRole,
} from '@/domain/career/squadRole';

/**
 * D-19 — squad-role classifier tests. Pure: same inputs → same role, no RNG.
 * computeSquadRole compares the player's OVR to their same-position teammates.
 */
describe('computeSquadRole (D-19)', () => {
  it('classifies a clearly superior player as starter', () => {
    // Player out-rates all 4 same-position teammates → top band → starter.
    expect(computeSquadRole(85, [70, 72, 74, 68])).toBe('starter');
  });

  it('classifies a mid-pack player as rotation', () => {
    // Player (75) beats 2 of 5 (60% beaten = ... let's make it land mid-band).
    // teammates: 80,78,74,70,68 → player 75 beats 74,70,68 = 3/5 = 0.6 → starter.
    // Use a tighter set so the player lands in the rotation band (>=0.3, <0.6).
    expect(computeSquadRole(72, [80, 78, 76, 70, 68])).toBe('rotation');
  });

  it('classifies a clearly inferior player as benchwarmer', () => {
    // Player out-rates none → 0 percentile → benchwarmer.
    expect(computeSquadRole(60, [80, 78, 76, 74])).toBe('benchwarmer');
  });

  it('treats a player with no same-position teammates as a starter', () => {
    expect(computeSquadRole(50, [])).toBe('starter');
  });

  it('is deterministic — identical inputs always yield the same role', () => {
    const ovrs = [78, 75, 72, 70];
    const a = computeSquadRole(74, ovrs);
    const b = computeSquadRole(74, ovrs);
    expect(a).toBe(b);
  });

  it('never CALLS Math.random or Date.now (pure source — calls, not comments)', () => {
    // Structural check: the module must not INVOKE non-deterministic APIs. We
    // match the call syntax (`Math.random(` / `Date.now(`) so prose mentions in
    // comments (e.g. "NO Math.random") do not trip the assertion.
    // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
    const src = require('fs').readFileSync(
      require('path').join(__dirname, '../../../src/domain/career/squadRole.ts'),
      'utf8',
    ) as string;
    expect(/Math\.random\s*\(/.test(src)).toBe(false);
    expect(/Date\.now\s*\(/.test(src)).toBe(false);
  });
});

describe('minutesForRole (D-19)', () => {
  it('maps starter → high, rotation → mid, benchwarmer → low (monotone)', () => {
    expect(minutesForRole('starter')).toBeGreaterThan(minutesForRole('rotation'));
    expect(minutesForRole('rotation')).toBeGreaterThan(minutesForRole('benchwarmer'));
  });

  it('returns the configured constant for each role', () => {
    (['starter', 'rotation', 'benchwarmer'] as SquadRole[]).forEach((role) => {
      expect(minutesForRole(role)).toBe(MINUTES_BY_ROLE[role]);
    });
  });
});
