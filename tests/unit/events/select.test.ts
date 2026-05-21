import Prando from 'prando';
import { selectEvents } from '@/domain/events/select';
import { buildReadModel } from '@/domain/events/readModel';
import { EventDef, type EventDefT } from '@/domain/events/eventDef';
import { SCHEDULE_ARC } from '@/domain/events/apply';
import type { LifeStateV3T, PlayerV1T, WorldStateV2T } from '@/persistence/schema';

function makeLife(overrides: Partial<LifeStateV3T> = {}): LifeStateV3T {
  const base: LifeStateV3T = {
    relationships: { partner: null, children: [], family: {} },
    money: { netWorth: 1_000_000, weeklyWage: 50_000, assets: [], investments: [], sponsors: [] },
    image: { reputation: 50 },
    health: {
      injury: null,
      mental: 70,
      lifestyle: { diet: 'normal', training: 'normal' },
      proneness: 0.1,
    },
    arcs: {},
    flags: {},
    beatIndex: 0,
  };
  return { ...base, ...overrides };
}

const player = { age: 25, positionId: 'ST', minutesPlayed: 0 } as unknown as PlayerV1T;
const world = {} as unknown as WorldStateV2T;

const partner = {
  nameKey: null,
  rawName: 'P',
  affection: 50,
  fame: 50,
  spend: 50,
  personality: 'homebody' as const,
  wantsChildren: false,
  jealousy: 50,
  loyalty: 50,
};

function def(over: Partial<EventDefT> & { id: string }): EventDefT {
  return EventDef.parse({
    systemId: 'relationships',
    severity: 'minor',
    when: [],
    bodyKey: 'events:test.body',
    choices: [{ labelKey: 'k', effects: [] }],
    ...over,
  });
}

describe('selectEvents — organic gating (D-05)', () => {
  it('only returns events whose when ALL pass', () => {
    const gated = def({ id: 'evt.relationships.needs_partner', when: [{ op: 'has_partner' }] });
    const ungated = def({ id: 'evt.relationships.always' });

    const rmNoPartner = buildReadModel(makeLife(), player, world);
    const picked1 = selectEvents([gated, ungated], rmNoPartner, new Prando(1)).selected;
    expect(picked1.map((p) => p.def.id)).not.toContain('evt.relationships.needs_partner');

    const rmPartner = buildReadModel(
      makeLife({ relationships: { partner, children: [], family: {} } }),
      player,
      world,
    );
    const picked2 = selectEvents([gated, ungated], rmPartner, new Prando(1)).selected;
    // With a partner the gated event is at least eligible (may or may not be picked
    // by weight, but the ungated-only result must change when it becomes eligible).
    expect(picked2.length).toBeGreaterThanOrEqual(picked1.length);
  });
});

describe('selectEvents — determinism + variant pick (D-06b)', () => {
  it('same defs + rm + seed yields identical picked ids AND variant indices', () => {
    const defs = [
      def({ id: 'evt.relationships.a', variantCount: 4 }),
      def({ id: 'evt.money.b', systemId: 'money', variantCount: 3 }),
      def({ id: 'evt.image.c', systemId: 'image' }),
    ];
    const rm = buildReadModel(makeLife(), player, world);
    const a = selectEvents(defs, rm, new Prando(42)).selected;
    const b = selectEvents(defs, rm, new Prando(42)).selected;
    expect(a.map((p) => [p.def.id, p.variantIndex])).toEqual(b.map((p) => [p.def.id, p.variantIndex]));
  });

  it('variant index is within [1, variantCount]', () => {
    const defs = [def({ id: 'evt.relationships.a', variantCount: 4, weight: 100 })];
    const rm = buildReadModel(makeLife(), player, world);
    for (let seed = 0; seed < 20; seed++) {
      const picked = selectEvents(defs, rm, new Prando(seed)).selected;
      for (const p of picked) {
        expect(p.variantIndex).toBeGreaterThanOrEqual(1);
        expect(p.variantIndex).toBeLessThanOrEqual(4);
      }
    }
  });
});

describe('selectEvents — CD-03 caps', () => {
  it('selects at most 1 major event per beat', () => {
    const majors = Array.from({ length: 6 }, (_, i) =>
      def({ id: `evt.image.major_${i}`, systemId: 'image', severity: 'major', weight: 100 }),
    );
    const rm = buildReadModel(makeLife(), player, world);
    for (let seed = 0; seed < 30; seed++) {
      const picked = selectEvents(majors, rm, new Prando(seed)).selected;
      const majorCount = picked.filter((p) => p.def.severity === 'major').length;
      expect(majorCount).toBeLessThanOrEqual(1);
    }
  });
});

describe('selectEvents — scheduled follow-ups (D-04)', () => {
  it('surfaces a scheduled event whose fireAtBeat has arrived', () => {
    const followUp = def({
      id: 'evt.relationships.divorce_filed',
      // Gated so it would NOT be eligible normally, but the schedule overrides.
      when: [{ op: 'flag_set', flag: 'never' }],
      weight: 1000,
    });
    const life = makeLife({
      beatIndex: 8,
      arcs: {
        [SCHEDULE_ARC]: {
          active: true,
          startedBeat: 5,
          flags: {},
          data: { 'evt.relationships.divorce_filed': 8 },
        },
      },
    });
    const rm = buildReadModel(life, player, world);
    const picked = selectEvents([followUp], rm, new Prando(7), { beatIndex: 8 }).selected;
    expect(picked.map((p) => p.def.id)).toContain('evt.relationships.divorce_filed');
  });

  it('does NOT surface a scheduled event whose fireAtBeat is in the future', () => {
    const followUp = def({ id: 'evt.relationships.divorce_filed', when: [{ op: 'flag_set', flag: 'never' }] });
    const life = makeLife({
      beatIndex: 6,
      arcs: {
        [SCHEDULE_ARC]: {
          active: true,
          startedBeat: 5,
          flags: {},
          data: { 'evt.relationships.divorce_filed': 8 },
        },
      },
    });
    const rm = buildReadModel(life, player, world);
    const picked = selectEvents([followUp], rm, new Prando(7), { beatIndex: 6 }).selected;
    expect(picked.map((p) => p.def.id)).not.toContain('evt.relationships.divorce_filed');
  });
});

// --- CR-02: a scheduled follow-up must fire EXACTLY once. selectEvents reports
//     the scheduled ids it consumed this beat via clearedScheduleIds; the consumer
//     drops them from arcs[SCHEDULE_ARC].data so a later beat no longer surfaces them. ---
describe('selectEvents — scheduled follow-up fires exactly once (CR-02)', () => {
  function scheduledLife(beatIndex: number, schedule: Record<string, number>): LifeStateV3T {
    return makeLife({
      beatIndex,
      arcs: {
        [SCHEDULE_ARC]: { active: true, startedBeat: 0, flags: {}, data: { ...schedule } },
      },
    });
  }

  it('reports the fired scheduled id in clearedScheduleIds', () => {
    const followUp = def({
      id: 'evt.relationships.divorce_filed',
      when: [{ op: 'flag_set', flag: 'never' }],
      weight: 1000,
    });
    const life = scheduledLife(8, { 'evt.relationships.divorce_filed': 8 });
    const rm = buildReadModel(life, player, world);
    const res = selectEvents([followUp], rm, new Prando(7), { beatIndex: 8 });
    expect(res.selected.map((p) => p.def.id)).toContain('evt.relationships.divorce_filed');
    expect(res.clearedScheduleIds).toContain('evt.relationships.divorce_filed');
  });

  it('does NOT re-select the follow-up on the next beat once consumed', () => {
    const followUp = def({
      id: 'evt.relationships.divorce_filed',
      when: [{ op: 'flag_set', flag: 'never' }],
      weight: 1000,
    });

    // Beat N=8: due, fires, reported as cleared.
    const lifeN = scheduledLife(8, { 'evt.relationships.divorce_filed': 8 });
    const rmN = buildReadModel(lifeN, player, world);
    const resN = selectEvents([followUp], rmN, new Prando(7), { beatIndex: 8 });
    expect(resN.selected.map((p) => p.def.id)).toContain('evt.relationships.divorce_filed');

    // The consumer removes the cleared ids from the schedule data for the next beat.
    const nextSchedule = { ...lifeN.arcs[SCHEDULE_ARC].data };
    for (const id of resN.clearedScheduleIds) delete nextSchedule[id];

    // Beat N+1=9: the id is gone from the schedule, so it must NOT re-fire (its
    // `when` gate still fails, so organic eligibility cannot resurrect it).
    const lifeNext = scheduledLife(9, nextSchedule);
    const rmNext = buildReadModel(lifeNext, player, world);
    const resNext = selectEvents([followUp], rmNext, new Prando(7), { beatIndex: 9 });
    expect(resNext.selected.map((p) => p.def.id)).not.toContain('evt.relationships.divorce_filed');
    expect(resNext.clearedScheduleIds).not.toContain('evt.relationships.divorce_filed');
  });

  it('clearing a fired entry does not affect other still-pending scheduled entries', () => {
    const dueDef = def({ id: 'evt.relationships.due_now', when: [{ op: 'flag_set', flag: 'never' }], weight: 1000 });
    const laterDef = def({ id: 'evt.money.later', systemId: 'money', when: [{ op: 'flag_set', flag: 'never' }] });
    const life = scheduledLife(8, { 'evt.relationships.due_now': 8, 'evt.money.later': 12 });
    const rm = buildReadModel(life, player, world);
    const res = selectEvents([dueDef, laterDef], rm, new Prando(7), { beatIndex: 8 });
    expect(res.clearedScheduleIds).toContain('evt.relationships.due_now');
    expect(res.clearedScheduleIds).not.toContain('evt.money.later');
  });
});
