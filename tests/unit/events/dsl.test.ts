import { Condition, Effect } from '@/domain/events/dsl';

/**
 * 03-01 Task 3 (Tampering — T-03-01 / SC5) — the condition/effect DSL is a typed
 * allow-list (D-08). A JSON event referencing an unknown `op` MUST fail Zod parse
 * at validate-time and load-time (the SC5 injection-proof guarantee). There is NO
 * free-expression escape hatch (no `eval` op) — a brand-new verb is an engineer
 * task, not an authoring one (D-09b).
 */
describe('Condition allow-list (D-08 / SC5)', () => {
  it('parses a known op', () => {
    expect(() => Condition.parse({ op: 'has_partner' })).not.toThrow();
  });

  it('THROWS on an unknown op (SC5 injection-proof)', () => {
    expect(() => Condition.parse({ op: 'not_a_real_op' })).toThrow();
  });

  it('parses a stat_gte condition with a closed stat enum', () => {
    expect(() => Condition.parse({ op: 'stat_gte', stat: 'reputation', value: 50 })).not.toThrow();
  });

  it('rejects a stat_gte with an unknown stat enum value', () => {
    expect(() => Condition.parse({ op: 'stat_gte', stat: 'not_a_stat', value: 50 })).toThrow();
  });

  it('covers a condition verb for every SC mechanic', () => {
    // affair, divorce/marriage, scandal/image, beef, injury, sponsor, arc, season-phase.
    const reps = [
      { op: 'has_active_affair' },
      { op: 'is_married' },
      { op: 'stat_lt', stat: 'reputation', value: 20 },
      { op: 'has_beef' },
      { op: 'is_injured' },
      { op: 'injury_severity', severity: 'serious' },
      { op: 'has_sponsor_tier', tier: 3 },
      { op: 'reputation_tier_gte', tier: 2 },
      { op: 'arc_active', arc: 'affair' },
      { op: 'partner_attr_gte', attr: 'jealousy', value: 60 },
      { op: 'partner_personality', personality: 'jealous' },
      { op: 'has_children' },
      { op: 'flag_set', flag: 'tabloid_target' },
      { op: 'flag_unset', flag: 'tabloid_target' },
      { op: 'age_between', min: 18, max: 30 },
      { op: 'season_phase', phase: 'summer' },
    ];
    for (const r of reps) expect(() => Condition.parse(r)).not.toThrow();
  });
});

describe('Effect allow-list (D-08 / SC5)', () => {
  it('parses a modify effect', () => {
    expect(() => Effect.parse({ op: 'modify', stat: 'reputation', delta: -15 })).not.toThrow();
  });

  it('THROWS on a free-expression eval op (no escape hatch — D-08)', () => {
    expect(() => Effect.parse({ op: 'eval', js: 'whatever' })).toThrow();
  });

  it('THROWS on an unknown op', () => {
    expect(() => Effect.parse({ op: 'not_a_real_effect' })).toThrow();
  });

  it('rejects a modify with an unknown stat enum value', () => {
    expect(() => Effect.parse({ op: 'modify', stat: 'not_a_stat', delta: 1 })).toThrow();
  });

  it('covers an effect verb for every SC mechanic', () => {
    // affair discovery, divorce settlement, scandal (sponsor termination), beef,
    // injury, ruin (modify netWorth), investment, surgery (proneness), arcs.
    const reps = [
      { op: 'modify', stat: 'netWorth', delta: -1_000_000 },
      { op: 'set_flag', flag: 'caught' },
      { op: 'clear_flag', flag: 'caught' },
      { op: 'schedule_event', eventId: 'evt.relationships.divorce_filed', inBeats: 3 },
      { op: 'start_arc', arc: 'divorce' },
      { op: 'end_arc', arc: 'affair' },
      { op: 'set_arc_data', arc: 'affair', key: 'exposure', value: 10 },
      { op: 'grant_entity', kind: 'beef' },
      { op: 'terminate_sponsors' },
      { op: 'apply_injury', severity: 'serious' },
      { op: 'resolve_affair_discovery' },
      { op: 'apply_divorce_settlement' },
      { op: 'adjust_proneness', delta: 0.05 },
    ];
    for (const r of reps) expect(() => Effect.parse(r)).not.toThrow();
  });
});
