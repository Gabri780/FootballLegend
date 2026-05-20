import { SaveEnvelope, WorldStateV1 } from '@/persistence/schema';
import goldenV1 from '../fixtures/golden-career-v1.json';

// Acceptance test (T-04a-02 mitigation): 01-04a EXPANDED WorldStateV1 with
// squads/calendar/table/matchHistory (all .optional()) and RETAINED tableState.
// The 01-01a forward-compat anchor fixture — whose world carries `tableState:{}`
// and NONE of the new fields — MUST still validate against the expanded schema
// with NO migration. This proves the schema change is additive + backward-safe.
describe('WorldStateV1 expansion — backward compat with 01-01a fixture', () => {
  it('test 11: the golden-career-v1.json save validates against the expanded SaveEnvelope', () => {
    expect(() => SaveEnvelope.parse(goldenV1)).not.toThrow();
  });

  it('the fixture world (tableState:{}, no new fields) validates against expanded WorldStateV1', () => {
    expect(() => WorldStateV1.parse(goldenV1.payload.world)).not.toThrow();
  });

  it('a fully-populated world (squads/calendar/table/matchHistory) also validates', () => {
    const world = {
      leagueId: 'NL1' as const,
      clubs: ['club.eredivisie.AJX', 'club.eredivisie.PSV'],
      squads: {},
      calendar: { season: 1, week: 1, fixtures: [] },
      table: { rows: [] },
      matchHistory: [],
    };
    expect(() => WorldStateV1.parse(world)).not.toThrow();
  });
});
