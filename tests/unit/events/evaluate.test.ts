import { EventDef } from '@/domain/events/eventDef';
import { buildReadModel } from '@/domain/events/readModel';
import { evalCondition, evalAll } from '@/domain/events/evaluate';
import { reputationTier } from '@/domain/life/image/reputation';
import type { LifeStateV3T, PlayerV1T, WorldStateV2T } from '@/persistence/schema';

/**
 * 03-02 Task 1 — read-model + exhaustive condition evaluator (D-05 organic
 * gating; the SC5 injection-proof allow-list end-to-end).
 */

// --- Minimal valid fixtures (only the fields the read-model/evaluator touch) ---

function makeLife(overrides: Partial<LifeStateV3T> = {}): LifeStateV3T {
  const base: LifeStateV3T = {
    relationships: { partner: null, children: [], family: {} },
    money: {
      netWorth: 1_000_000,
      weeklyWage: 50_000,
      assets: [],
      investments: [],
      sponsors: [],
    },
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

function makePlayer(): PlayerV1T {
  // Cast is acceptable in tests — the read-model reads only age/positionId off it.
  return { age: 17, positionId: 'ST', minutesPlayed: 0 } as unknown as PlayerV1T;
}

function makeWorld(): WorldStateV2T {
  return {} as unknown as WorldStateV2T;
}

const partner: NonNullable<LifeStateV3T['relationships']['partner']> = {
  nameKey: null,
  rawName: 'Test Partner',
  affection: 60,
  fame: 40,
  spend: 30,
  personality: 'homebody',
  wantsChildren: true,
  jealousy: 20,
  loyalty: 80,
};

describe('buildReadModel (pure flatten)', () => {
  it('flattens reputation/mental/netWorth into rm.stats', () => {
    const rm = buildReadModel(makeLife(), makePlayer(), makeWorld());
    expect(rm.stats.reputation).toBe(50);
    expect(rm.stats.mental).toBe(70);
    expect(rm.stats.netWorth).toBe(1_000_000);
    expect(rm.stats.age).toBe(17);
  });

  it('is pure — same input yields equal output', () => {
    const life = makeLife();
    const a = buildReadModel(life, makePlayer(), makeWorld());
    const b = buildReadModel(life, makePlayer(), makeWorld());
    expect(a).toEqual(b);
  });
});

describe('evalCondition (D-05 organic gating)', () => {
  it('has_partner is false when partner is null', () => {
    const rm = buildReadModel(makeLife(), makePlayer(), makeWorld());
    expect(evalCondition({ op: 'has_partner' }, rm)).toBe(false);
  });

  it('has_partner is true when partner is set', () => {
    const rm = buildReadModel(
      makeLife({ relationships: { partner, children: [], family: {} } }),
      makePlayer(),
      makeWorld(),
    );
    expect(evalCondition({ op: 'has_partner' }, rm)).toBe(true);
  });

  it('stat_gte compares against the flattened reputation', () => {
    const rm = buildReadModel(makeLife({ image: { reputation: 50 } }), makePlayer(), makeWorld());
    expect(evalCondition({ op: 'stat_gte', stat: 'reputation', value: 50 }, rm)).toBe(true);
    expect(evalCondition({ op: 'stat_gte', stat: 'reputation', value: 51 }, rm)).toBe(false);
  });

  it('stat_lt compares against the flattened mental', () => {
    const rm = buildReadModel(makeLife(), makePlayer(), makeWorld());
    expect(evalCondition({ op: 'stat_lt', stat: 'mental', value: 80 }, rm)).toBe(true);
    expect(evalCondition({ op: 'stat_lt', stat: 'mental', value: 70 }, rm)).toBe(false);
  });

  it('arc_active reads rm.arcs.<arc>.active', () => {
    const rm = buildReadModel(
      makeLife({ arcs: { affair: { active: true, startedBeat: 0, flags: {}, data: {} } } }),
      makePlayer(),
      makeWorld(),
    );
    expect(evalCondition({ op: 'arc_active', arc: 'affair' }, rm)).toBe(true);
    expect(evalCondition({ op: 'arc_active', arc: 'beef' }, rm)).toBe(false);
  });

  it('flag_set / flag_unset read rm.flags', () => {
    const rm = buildReadModel(makeLife({ flags: { tabloid_target: true } }), makePlayer(), makeWorld());
    expect(evalCondition({ op: 'flag_set', flag: 'tabloid_target' }, rm)).toBe(true);
    expect(evalCondition({ op: 'flag_unset', flag: 'tabloid_target' }, rm)).toBe(false);
    expect(evalCondition({ op: 'flag_unset', flag: 'never_set' }, rm)).toBe(true);
  });

  it('is_injured reflects the injury state', () => {
    const noInjury = buildReadModel(makeLife(), makePlayer(), makeWorld());
    expect(evalCondition({ op: 'is_injured' }, noInjury)).toBe(false);
    const injured = buildReadModel(
      makeLife({
        health: {
          injury: { severity: 'serious', recoveryMatchdaysRemaining: 6, lasting: false },
          mental: 70,
          lifestyle: { diet: 'normal', training: 'normal' },
          proneness: 0.1,
        },
      }),
      makePlayer(),
      makeWorld(),
    );
    expect(evalCondition({ op: 'is_injured' }, injured)).toBe(true);
  });

  it('partner_attr_gte reads a hidden attribute', () => {
    const rm = buildReadModel(
      makeLife({ relationships: { partner, children: [], family: {} } }),
      makePlayer(),
      makeWorld(),
    );
    expect(evalCondition({ op: 'partner_attr_gte', attr: 'loyalty', value: 80 }, rm)).toBe(true);
    expect(evalCondition({ op: 'partner_attr_gte', attr: 'jealousy', value: 60 }, rm)).toBe(false);
  });

  // --- CR-01: reputation_tier_gte must use the CANONICAL reputation.ts thresholds
  //     (35/55/75), NOT the old divergent local table (40/65/85). Event gating and
  //     sponsor gating must agree at every tier boundary. ---
  describe('reputation_tier_gte (CR-01 — canonical thresholds 35/55/75)', () => {
    function repAt(rep: number) {
      return buildReadModel(makeLife({ image: { reputation: rep } }), makePlayer(), makeWorld());
    }

    it('tier 2 passes at rep 35, fails at rep 34', () => {
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 2 }, repAt(35))).toBe(true);
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 2 }, repAt(34))).toBe(false);
    });

    it('tier 3 passes at rep 55/60/74, fails at rep 54', () => {
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 3 }, repAt(55))).toBe(true);
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 3 }, repAt(60))).toBe(true);
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 3 }, repAt(74))).toBe(true);
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 3 }, repAt(54))).toBe(false);
    });

    it('tier 4 passes at rep 75, fails at rep 74', () => {
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 4 }, repAt(75))).toBe(true);
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 4 }, repAt(74))).toBe(false);
    });

    it('boundary agreement: at rep 60 the event gate (tier 3) agrees with reputationTier(60)', () => {
      expect(reputationTier(60)).toBe(3);
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 3 }, repAt(60))).toBe(true);
      // And it is NOT yet tier 4 (the old local table would have said tier 2 here).
      expect(evalCondition({ op: 'reputation_tier_gte', tier: 4 }, repAt(60))).toBe(false);
    });
  });
});

describe('evalAll (D-05 — ALL conditions must pass)', () => {
  it('true only when every condition passes', () => {
    const rm = buildReadModel(
      makeLife({
        relationships: { partner, children: [], family: {} },
        image: { reputation: 60 },
      }),
      makePlayer(),
      makeWorld(),
    );
    expect(evalAll([{ op: 'has_partner' }, { op: 'stat_gte', stat: 'reputation', value: 50 }], rm)).toBe(
      true,
    );
    expect(evalAll([{ op: 'has_partner' }, { op: 'stat_gte', stat: 'reputation', value: 90 }], rm)).toBe(
      false,
    );
  });

  it('an empty when array passes (no gating)', () => {
    const rm = buildReadModel(makeLife(), makePlayer(), makeWorld());
    expect(evalAll([], rm)).toBe(true);
  });
});

describe('EventDef schema (data, validated)', () => {
  const valid = {
    id: 'evt.relationships.affair_discovered',
    systemId: 'relationships',
    severity: 'major',
    when: [{ op: 'has_active_affair' }],
    bodyKey: 'events:affair.discovered',
    choices: [{ labelKey: 'events:affair.confess', effects: [{ op: 'modify', stat: 'reputation', delta: -15 }] }],
  };

  it('parses a valid event and applies weight/variantCount defaults', () => {
    const parsed = EventDef.parse(valid);
    expect(parsed.weight).toBe(1);
    expect(parsed.variantCount).toBe(1);
  });

  it('rejects a bad id regex', () => {
    expect(() => EventDef.parse({ ...valid, id: 'BAD_ID' })).toThrow();
  });

  it('rejects an empty choices array', () => {
    expect(() => EventDef.parse({ ...valid, choices: [] })).toThrow();
  });

  it('rejects more than 4 choices', () => {
    const five = Array.from({ length: 5 }, () => ({ labelKey: 'k', effects: [] }));
    expect(() => EventDef.parse({ ...valid, choices: five })).toThrow();
  });
});
