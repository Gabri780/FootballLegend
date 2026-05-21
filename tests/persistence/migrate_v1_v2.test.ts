import { runMigrations } from '@/persistence/migrations';
import { SaveEnvelope, CURRENT_SCHEMA_VERSION } from '@/persistence/schema';
import goldenV1 from '../fixtures/golden-career-v1.json';

/**
 * T-02-01 (Tampering) — the v1->v2 save migration must round-trip a Phase-1
 * single-league save into the multi-league v2 envelope with NO field loss and
 * the result MUST validate against SaveEnvelopeV2 (Zod parse).
 *
 * The migration is forward-only; runMigrations refuses a save from a newer app
 * version than this build understands.
 */
describe('v1 -> v2 world migration — INFRA-01 / T-02-01', () => {
  it('CURRENT_SCHEMA_VERSION is at least 2 (the v1->v2 migration target floor)', () => {
    // 03-01 bumped the global constant to 3 (life systems); this v1->v2 suite
    // pins the migration's own target (2) explicitly below, so it stays valid
    // regardless of later schema bumps.
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(2);
  });

  it('wraps a single-league v1 world into the multi-league v2 leagues record', () => {
    // A v1 world carrying full season state (squads/calendar/table/matchHistory)
    // — the realistic mid-career save shape the migration must preserve.
    const v1World = {
      leagueId: 'NL1' as const,
      clubs: ['club.eredivisie.AJX', 'club.eredivisie.PSV'],
      squads: {
        'club.eredivisie.AJX': [],
        'club.eredivisie.PSV': [],
      },
      calendar: { season: 3, week: 12, fixtures: [] },
      table: { rows: [] },
      matchHistory: [
        {
          fixtureId: 's3.w1.club.eredivisie.AJX-club.eredivisie.PSV',
          season: 3,
          week: 1,
          homeId: 'club.eredivisie.AJX',
          awayId: 'club.eredivisie.PSV',
          homeGoals: 2,
          awayGoals: 1,
          playerLine: null,
        },
      ],
      tableState: {},
    };

    const v1Payload = {
      ...goldenV1.payload,
      world: v1World,
    };

    const migrated = runMigrations({ schemaVersion: 1, payload: v1Payload }, 2);
    expect(migrated.schemaVersion).toBe(2);

    const payload = migrated.payload as {
      world: {
        leagues: Record<
          string,
          {
            leagueId: string;
            clubs: string[];
            squads: Record<string, unknown[]>;
            calendar: { season: number; week: number; fixtures: unknown[] };
            table: { rows: unknown[] };
          }
        >;
        row: { clubs: unknown[] };
        competitions: Record<string, unknown>;
        namedStars: unknown[];
        clubOveralls: Record<string, number>;
        matchHistory: unknown[];
      };
      player: { minutesPlayed?: number };
    };

    // NL1 league preserved under leagues['NL1'] with its season state intact.
    expect(payload.world.leagues.NL1).toBeDefined();
    expect(payload.world.leagues.NL1.leagueId).toBe('NL1');
    expect(payload.world.leagues.NL1.clubs).toEqual(v1World.clubs);
    expect(payload.world.leagues.NL1.calendar.season).toBe(3);
    expect(payload.world.leagues.NL1.calendar.week).toBe(12);
    expect(payload.world.leagues.NL1.squads).toEqual(v1World.squads);
    expect(payload.world.leagues.NL1.table).toEqual(v1World.table);

    // Player-relevant match history carried up to the world level (D-35).
    expect(payload.world.matchHistory).toEqual(v1World.matchHistory);

    // New v2 scaffolding present + empty.
    expect(payload.world.row).toEqual({ clubs: [] });
    expect(payload.world.competitions).toEqual({});
    expect(payload.world.namedStars).toEqual([]);
    expect(payload.world.clubOveralls).toEqual({});

    // tableState dropped.
    expect((payload.world as Record<string, unknown>).tableState).toBeUndefined();

    // minutesPlayed defaulted on the migrated player.
    expect(payload.player.minutesPlayed).toBe(0);
  });

  it('migrated v2 envelope validates against SaveEnvelopeV2', () => {
    const v1Payload = {
      ...goldenV1.payload,
      world: {
        leagueId: 'NL1' as const,
        clubs: ['club.eredivisie.AJX', 'club.eredivisie.PSV'],
        squads: { 'club.eredivisie.AJX': [], 'club.eredivisie.PSV': [] },
        calendar: { season: 1, week: 1, fixtures: [] },
        table: { rows: [] },
        matchHistory: [],
        tableState: {},
      },
    };
    const migrated = runMigrations({ schemaVersion: 1, payload: v1Payload }, 2);
    expect(() =>
      SaveEnvelope.parse({
        schemaVersion: migrated.schemaVersion,
        checksum: goldenV1.checksum,
        payload: migrated.payload,
      }),
    ).not.toThrow();
  });

  it('refuses a save from a newer app version (existing runner behavior unchanged)', () => {
    // Use a version strictly greater than CURRENT_SCHEMA_VERSION so this assertion
    // survives schema bumps (03-01 raised CURRENT to 3; v3 is no longer "newer").
    expect(() =>
      runMigrations({ schemaVersion: CURRENT_SCHEMA_VERSION + 1, payload: {} }, CURRENT_SCHEMA_VERSION),
    ).toThrow(/newer app version/);
  });
});
