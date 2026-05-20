import { Rng } from '@/domain/rng';
import { SUB_STATS_BY_FACE, type Position } from '@/domain/attributes/schema';
import { applySpecialty, SPECIALTY_BOOSTS, type Specialty } from '@/domain/creation/specialty';
import { generatePlayer } from '@/domain/creation/generatePlayer';

const ALL_POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
const ALL_SPECIALTIES: Specialty[] = ['Finisher', 'Playmaker', 'Speedster', 'Wall', 'Sweeper'];
const ALL_SUB_STAT_KEYS = Object.values(SUB_STATS_BY_FACE).flat();

describe('generatePlayer — CAR-01', () => {
  it('returns a PlayerV1-shaped object with exactly 28 sub-stats, all in [1,99]', () => {
    const rng = new Rng('test');
    const player = generatePlayer({
      seed: 'test',
      position: 'ST',
      specialty: 'Finisher',
      countryId: 'country.NL',
      clubId: 'club.eredivisie.AJX',
      rawName: 'Test',
      rng,
    });
    const keys = Object.keys(player.attributes.subStats);
    expect(keys.length).toBe(28);
    expect(new Set(keys)).toEqual(new Set(ALL_SUB_STAT_KEYS));
    for (const v of Object.values(player.attributes.subStats)) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(99);
    }
    expect(player.age).toBe(17);
    expect(player.positionId).toBe('ST');
    expect(player.specialty).toBe('Finisher');
    expect(player.countryId).toBe('country.NL');
    expect(player.contract.clubId).toBe('club.eredivisie.AJX');
  });

  it('OVR is in [60,75] at age 17 for all 50 position×specialty combos across 50 seeds (RESEARCH L1364)', () => {
    for (const position of ALL_POSITIONS) {
      for (const specialty of ALL_SPECIALTIES) {
        for (let s = 0; s < 50; s++) {
          const seed = `seed-${position}-${specialty}-${s}`;
          const rng = new Rng(seed);
          const player = generatePlayer({
            seed,
            position,
            specialty,
            countryId: 'country.NL',
            clubId: 'club.eredivisie.AJX',
            rawName: 'Test',
            rng,
          });
          expect(player.ovr).toBeGreaterThanOrEqual(60);
          expect(player.ovr).toBeLessThanOrEqual(75);
        }
      }
    }
  });

  it('is deterministic — same seed + same draft produces byte-identical PlayerV1', () => {
    const draft = {
      seed: 'determinism-seed',
      position: 'CAM' as Position,
      specialty: 'Playmaker' as Specialty,
      countryId: 'country.BR',
      clubId: 'club.eredivisie.PSV',
      rawName: 'Determinism',
    };
    const a = generatePlayer({ ...draft, rng: new Rng(draft.seed) });
    const b = generatePlayer({ ...draft, rng: new Rng(draft.seed) });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe('applySpecialty — D-06', () => {
  it('Finisher increments finishing/positioning/composure by 3 without touching other keys', () => {
    const base: Record<string, number> = {};
    for (const key of ALL_SUB_STAT_KEYS) base[key] = 50;
    const out = applySpecialty(base, 'Finisher');
    for (const key of ALL_SUB_STAT_KEYS) {
      const boosted = key in SPECIALTY_BOOSTS.Finisher ? 53 : 50;
      expect(out[key]).toBe(boosted);
    }
    // does not mutate input
    expect(base.finishing).toBe(50);
  });

  it('caps boosted sub-stats at 99', () => {
    const base: Record<string, number> = {};
    for (const key of ALL_SUB_STAT_KEYS) base[key] = 98;
    const out = applySpecialty(base, 'Speedster');
    expect(out.acceleration).toBe(99);
    expect(out.sprintSpeed).toBe(99);
    expect(out.agility).toBe(99);
  });

  it('every specialty boosts exactly its 3 target keys, all of which are valid sub-stat keys', () => {
    for (const specialty of ALL_SPECIALTIES) {
      const boosts = SPECIALTY_BOOSTS[specialty];
      const keys = Object.keys(boosts);
      expect(keys.length).toBe(3);
      for (const k of keys) {
        expect(ALL_SUB_STAT_KEYS).toContain(k);
        expect((boosts as Record<string, number>)[k]).toBe(3);
      }
    }
  });
});
