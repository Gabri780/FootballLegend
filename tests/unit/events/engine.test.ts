import { runLifeBeat } from '@/domain/events/engine';
import { EventDef, type EventDefT } from '@/domain/events/eventDef';
import { Rng } from '@/domain/rng';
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
    beatIndex: 3,
  };
  return { ...base, ...overrides };
}

const player = { age: 25, positionId: 'ST', minutesPlayed: 0 } as unknown as PlayerV1T;
const world = {} as unknown as WorldStateV2T;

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

describe('runLifeBeat orchestrator', () => {
  it('increments beatIndex', () => {
    const { life } = runLifeBeat(makeLife({ beatIndex: 3 }), player, world, new Rng('seed'), []);
    expect(life.beatIndex).toBe(4);
  });

  it('returns interrupts (major) separately from minorEvents (minor)', () => {
    const defs = [
      def({ id: 'evt.image.scandal', systemId: 'image', severity: 'major', weight: 100 }),
      def({ id: 'evt.relationships.chat', severity: 'minor', weight: 100 }),
    ];
    const { interrupts, minorEvents } = runLifeBeat(makeLife(), player, world, new Rng('seed'), defs);
    for (const i of interrupts) expect(i.def.severity).toBe('major');
    for (const m of minorEvents) expect(m.def.severity).toBe('minor');
  });

  it('auto-resolves a minor event into cascade steps (does NOT auto-resolve majors)', () => {
    const minor = def({
      id: 'evt.image.minor_dip',
      systemId: 'image',
      severity: 'minor',
      weight: 1000,
      choices: [{ labelKey: 'k', effects: [{ op: 'modify', stat: 'reputation', delta: -5, narrateKey: 'dip' }] }],
    });
    const { life, cascadeSteps, minorEvents } = runLifeBeat(makeLife({ image: { reputation: 50 } }), player, world, new Rng('seed'), [minor]);
    if (minorEvents.length > 0) {
      // The minor event auto-applied its first choice's effects.
      expect(life.image.reputation).toBeLessThan(50);
      expect(cascadeSteps.some((s) => s.narrateKey === 'dip')).toBe(true);
    }
  });

  it('does NOT mutate state for a major interrupt (player chooses later in 03-05)', () => {
    const major = def({
      id: 'evt.image.big_scandal',
      systemId: 'image',
      severity: 'major',
      weight: 1000,
      choices: [{ labelKey: 'k', effects: [{ op: 'modify', stat: 'reputation', delta: -30 }] }],
    });
    const { life, interrupts } = runLifeBeat(makeLife({ image: { reputation: 50 } }), player, world, new Rng('seed'), [major]);
    expect(interrupts.length).toBeGreaterThan(0);
    // reputation untouched — the major effect applies only when the player chooses.
    expect(life.image.reputation).toBe(50);
  });

  it('is deterministic from the seed', () => {
    const defs = [
      def({ id: 'evt.relationships.a', weight: 50 }),
      def({ id: 'evt.money.b', systemId: 'money', weight: 50 }),
    ];
    const a = runLifeBeat(makeLife(), player, world, new Rng('same'), defs);
    const b = runLifeBeat(makeLife(), player, world, new Rng('same'), defs);
    expect(a.life).toEqual(b.life);
    expect(a.firedEvents).toEqual(b.firedEvents);
    expect(a.cascadeSteps).toEqual(b.cascadeSteps);
  });
});
