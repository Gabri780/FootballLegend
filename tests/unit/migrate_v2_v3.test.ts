import { runMigrations } from '@/persistence/migrations';
import { SaveEnvelope, SaveEnvelopeV3, CURRENT_SCHEMA_VERSION } from '@/persistence/schema';
import v2Fixture from '../fixtures/save-v2-for-migration.json';

/**
 * 03-01 Task 2 (Tampering — T-03-02) — the v2->v3 save migration must round-trip
 * a real schemaVersion:2 save into the v3 envelope, stamping a COMPLETE valid
 * empty life block. The result MUST validate against SaveEnvelopeV3, and the
 * migrated life.money.weeklyWage MUST equal the source player's contract wage
 * (no data loss, no corruption of an existing career).
 *
 * The migration is forward-only; runMigrations refuses a save from a newer app
 * version than this build understands.
 */
describe('v2 -> v3 life migration — 03-01 / T-03-02', () => {
  it('bumps CURRENT_SCHEMA_VERSION to 3', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(3);
  });

  it('migrates a real v2 save forward to a valid SaveEnvelopeV3 with a complete life block', () => {
    const migrated = runMigrations(
      { schemaVersion: v2Fixture.schemaVersion, payload: v2Fixture.payload },
      3,
    );
    expect(migrated.schemaVersion).toBe(3);

    const parsed = SaveEnvelopeV3.parse({
      schemaVersion: migrated.schemaVersion,
      checksum: v2Fixture.checksum,
      payload: migrated.payload,
    });

    const life = parsed.payload.life;
    // A complete, valid empty life block.
    expect(life.relationships.partner).toBeNull();
    expect(life.relationships.children).toEqual([]);
    expect(life.money.netWorth).toBe(0);
    expect(life.money.assets).toEqual([]);
    expect(life.money.investments).toEqual([]);
    expect(life.money.sponsors).toEqual([]);
    expect(life.image.reputation).toBe(50);
    expect(life.health.injury).toBeNull();
    expect(life.health.mental).toBe(70);
    expect(life.arcs).toEqual({});
    expect(life.flags).toEqual({});
    expect(life.beatIndex).toBe(0);
  });

  it('carries the source player weeklyWage into life.money.weeklyWage', () => {
    const sourceWage = (v2Fixture.payload as { player: { contract: { weeklyWage: number } } })
      .player.contract.weeklyWage;
    const migrated = runMigrations(
      { schemaVersion: v2Fixture.schemaVersion, payload: v2Fixture.payload },
      3,
    );
    const payload = migrated.payload as { life: { money: { weeklyWage: number } } };
    expect(payload.life.money.weeklyWage).toBe(sourceWage);
  });

  it('the migrated v3 envelope validates through the SaveEnvelope discriminated union', () => {
    const migrated = runMigrations(
      { schemaVersion: v2Fixture.schemaVersion, payload: v2Fixture.payload },
      3,
    );
    expect(() =>
      SaveEnvelope.parse({
        schemaVersion: migrated.schemaVersion,
        checksum: v2Fixture.checksum,
        payload: migrated.payload,
      }),
    ).not.toThrow();
  });

  it('refuses a save from a newer app version (forward-only)', () => {
    expect(() => runMigrations({ schemaVersion: 4, payload: {} }, CURRENT_SCHEMA_VERSION)).toThrow(
      /newer app version/,
    );
  });
});
