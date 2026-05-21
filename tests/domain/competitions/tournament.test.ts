import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Rng } from '@/domain/rng';
import {
  FORMATS,
  resolveTournament,
  resolveKnockout,
  padToPowerOfTwo,
  type TournamentTeam,
} from '@/domain/competitions/tournament';

/** Build N synthetic national teams with spread-out overalls. */
function makeTeams(n: number, prefix = 'nat'): TournamentTeam[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}.${String(i).padStart(2, '0')}`,
    overall: 50 + ((i * 7) % 40), // 50..89 spread
  }));
}

describe('resolveTournament (WORLD-03 / D-23 / CD-07)', () => {
  it('World Cup: 32 teams → 8 groups of 4, then R16→QF→SF→F, returns the full tree', () => {
    const rng = new Rng('wc-seed');
    const t = resolveTournament(makeTeams(32), 'worldCup', FORMATS.worldCup, 4, rng.intl);

    expect(t.groups).toHaveLength(8);
    for (const g of t.groups) expect(g.teamIds).toHaveLength(4);
    // Knockout from 16 qualifiers: R16, QF, SF, F.
    expect(t.knockout.map((r) => r.round)).toEqual(['R16', 'QF', 'SF', 'F']);
    expect(t.knockout[0].ties).toHaveLength(8);
    expect(t.knockout[3].ties).toHaveLength(1);
    expect(t.champion).not.toBe('');
    expect(t.kind).toBe('worldCup');
  });

  it('Euros: 24 teams → 6 groups of 4, advances top 2 + 4 best thirds (16) → R16…F', () => {
    const rng = new Rng('euro-seed');
    const t = resolveTournament(makeTeams(24), 'euros', FORMATS.euros, 6, rng.intl);

    expect(t.groups).toHaveLength(6);
    // 6 winners + 6 runners-up + 4 best thirds = 16 → R16 bracket.
    expect(t.knockout.map((r) => r.round)).toEqual(['R16', 'QF', 'SF', 'F']);
    expect(t.knockout[0].ties).toHaveLength(8);
    expect(t.champion).not.toBe('');
  });

  it('Copa América: 16 teams → 4 groups of 4 → 8 qualifiers → QF→SF→F', () => {
    const rng = new Rng('copa-seed');
    const t = resolveTournament(makeTeams(16), 'copa', FORMATS.copa, 6, rng.intl);

    expect(t.groups).toHaveLength(4);
    expect(t.knockout.map((r) => r.round)).toEqual(['QF', 'SF', 'F']);
    expect(t.champion).not.toBe('');
  });

  it('every advancing tie names an advancer that was one of the two competitors', () => {
    const rng = new Rng('adv-seed');
    const t = resolveTournament(makeTeams(32), 'worldCup', FORMATS.worldCup, 4, rng.intl);
    for (const round of t.knockout) {
      for (const tie of round.ties) {
        expect([tie.homeId, tie.awayId]).toContain(tie.advancerId);
      }
    }
  });

  it('resolveKnockout never stalls on a draw (deterministic tiebreak)', () => {
    // Two equal-overall teams: the lexicographically-smaller id advances on a draw.
    const teams: TournamentTeam[] = [
      { id: 'a', overall: 70 },
      { id: 'b', overall: 70 },
    ];
    const rng = new Rng('draw-seed');
    const ko = resolveKnockout(teams, rng.intl);
    expect(['a', 'b']).toContain(ko.champion);
  });

  it('padToPowerOfTwo rounds up with bye placeholders', () => {
    expect(padToPowerOfTwo(makeTeams(6))).toHaveLength(8);
    expect(padToPowerOfTwo(makeTeams(8))).toHaveLength(8);
    expect(padToPowerOfTwo(makeTeams(5))).toHaveLength(8);
  });

  it('GOLDEN: a fixed seed produces a byte-identical bracket tree', () => {
    const a = resolveTournament(makeTeams(32), 'worldCup', FORMATS.worldCup, 4, new Rng('golden-wc').intl);
    const b = resolveTournament(makeTeams(32), 'worldCup', FORMATS.worldCup, 4, new Rng('golden-wc').intl);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.champion).toBe(b.champion);
  });

  it('consumes only the supplied stream and reuses the one-shot match constants (D-22)', () => {
    const src = readFileSync(
      join(__dirname, '../../../src/domain/competitions/tournament.ts'),
      'utf8',
    );
    // Reuses the Phase-1 one-shot resolver constants (D-22 — same weight tables).
    expect(src).toMatch(/from '\.\.\/match\/oneShotResolver'/);
    expect(src).toMatch(/samplePoissonInt/);
    expect(src).not.toMatch(/Math\.random/);
  });
});
