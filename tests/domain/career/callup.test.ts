import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Rng } from '@/domain/rng';
import {
  evaluateCallup,
  formFromMinutes,
  runQualifiers,
  type IntlWindow,
} from '@/domain/career/callup';
import { MINUTES_BY_ROLE } from '@/domain/career/squadRole';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import type { Player } from '@/domain/entities';
import type { TournamentTeam } from '@/domain/competitions/tournament';

function makePlayer(overrides: Partial<Player> = {}): Player {
  const rng = new Rng('callup-player');
  const base = generatePlayer({
    seed: 'callup-player',
    countryId: 'country.NL',
    position: 'ST',
    specialty: 'Finisher',
    clubId: 'club.eredivisie.AJX',
    rawName: 'Test Player',
    rng,
  });
  return { ...base, ...overrides };
}

const ACTIVE: IntlWindow = { active: true, competition: 'qualifier' };
const SHUT: IntlWindow = { active: false };

describe('formFromMinutes (D-19 chain)', () => {
  it('maps a starter season to ~+1 and a benchwarmer season to ~-1', () => {
    expect(formFromMinutes(MINUTES_BY_ROLE.starter)).toBeCloseTo(1, 1);
    expect(formFromMinutes(MINUTES_BY_ROLE.benchwarmer)).toBeCloseTo(-1, 1);
    // Rotation minutes (1530) sit between the extremes — a middling form signal.
    const rot = formFromMinutes(MINUTES_BY_ROLE.rotation);
    expect(rot).toBeLessThan(formFromMinutes(MINUTES_BY_ROLE.starter));
    expect(rot).toBeGreaterThan(formFromMinutes(MINUTES_BY_ROLE.benchwarmer));
  });
});

describe('evaluateCallup (CAR-09 / D-20 / D-21)', () => {
  it('derives the nation from player.countryId (D-21, no multi-eligibility)', () => {
    const player = makePlayer({ countryId: 'country.ESP' });
    const r = evaluateCallup(player, 1, ACTIVE, new Rng('s').callup);
    expect(r.nationId).toBe('country.ESP');
  });

  it('returns called more often for higher form than lower form', () => {
    const player = makePlayer({ ovr: 75 });
    let highCalled = 0;
    let lowCalled = 0;
    for (let i = 0; i < 80; i++) {
      const rngHi = new Rng(`hi-${i}`).callup;
      const rngLo = new Rng(`hi-${i}`).callup; // same seed → isolate the form effect
      if (evaluateCallup(player, 1, ACTIVE, rngHi).called) highCalled++;
      if (evaluateCallup(player, -1, ACTIVE, rngLo).called) lowCalled++;
    }
    expect(highCalled).toBeGreaterThan(lowCalled);
  });

  it('a low-form player is sometimes NOT called up (manager preference + form)', () => {
    const player = makePlayer({ ovr: 62 });
    let notCalled = 0;
    for (let i = 0; i < 60; i++) {
      if (!evaluateCallup(player, -1, ACTIVE, new Rng(`lo-${i}`).callup).called) notCalled++;
    }
    expect(notCalled).toBeGreaterThan(0);
  });

  it('responds to the international window — never called when the window is shut', () => {
    const player = makePlayer({ ovr: 90 });
    const r = evaluateCallup(player, 1, SHUT, new Rng('shut').callup);
    expect(r.called).toBe(false);
    expect(r.reasonKey).toMatch(/windowShut/);
  });

  it('is deterministic per seed', () => {
    const player = makePlayer();
    const a = evaluateCallup(player, 0.5, ACTIVE, new Rng('det').callup);
    const b = evaluateCallup(player, 0.5, ACTIVE, new Rng('det').callup);
    expect(a).toEqual(b);
  });
});

describe('runQualifiers (D-24)', () => {
  it('runs a group mini-league the nation plays in and yields a player stat line', () => {
    const player = makePlayer({ positionId: 'ST' });
    const nation: TournamentTeam = { id: 'country.NL', overall: 80 };
    const rivals: TournamentTeam[] = [
      { id: 'country.BE', overall: 78 },
      { id: 'country.PT', overall: 76 },
      { id: 'country.HR', overall: 74 },
    ];
    const rng = new Rng('quali');
    const result = runQualifiers(nation, rivals, player, rng.intl);

    // The group includes the nation + all rivals.
    expect(result.group.teamIds).toContain('country.NL');
    expect(result.group.standings.length).toBe(4);
    // The player featured in every qualifier (appearances == rival count).
    expect(result.playerLine.appearances).toBe(rivals.length);
    expect(result.playerLine.goals).toBeGreaterThanOrEqual(0);
  });

  it('is deterministic per seed', () => {
    const player = makePlayer();
    const nation: TournamentTeam = { id: 'country.NL', overall: 80 };
    const rivals: TournamentTeam[] = [{ id: 'country.BE', overall: 78 }];
    const a = runQualifiers(nation, rivals, player, new Rng('q').intl);
    const b = runQualifiers(nation, rivals, player, new Rng('q').intl);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe('callup.ts RNG discipline', () => {
  it('consumes only rng.callup + rng.intl — no rng.match', () => {
    const src = readFileSync(join(__dirname, '../../../src/domain/career/callup.ts'), 'utf8');
    expect(src).not.toMatch(/rng\.match/);
    expect(src).not.toMatch(/Math\.random/);
    // Reads minutes via the D-19 chain (MINUTES_BY_ROLE) — no inline fallback derivation.
    expect(src).toMatch(/MINUTES_BY_ROLE/);
  });
});
