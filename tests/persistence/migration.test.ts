import { runMigrations, migrations } from '@/persistence/migrations';
import { SaveEnvelope, CURRENT_SCHEMA_VERSION } from '@/persistence/schema';
import goldenV1 from '../fixtures/golden-career-v1.json';

describe('Save migrations — INFRA-01', () => {
  it('at least one migration is registered', () => {
    expect(migrations.length).toBeGreaterThanOrEqual(1);
  });

  it('v1 -> current passes through Zod validation (forward-compat anchor)', () => {
    const migrated = runMigrations(
      { schemaVersion: 1, payload: goldenV1.payload },
      CURRENT_SCHEMA_VERSION,
    );
    expect(() =>
      SaveEnvelope.parse({
        schemaVersion: migrated.schemaVersion,
        checksum: goldenV1.checksum,
        payload: migrated.payload,
      }),
    ).not.toThrow();
  });

  it('rejects a save from a newer app version', () => {
    expect(() => runMigrations({ schemaVersion: 99, payload: {} }, CURRENT_SCHEMA_VERSION)).toThrow(
      /newer app version/,
    );
  });

  it('throws when no migration exists for an intermediate version', () => {
    // Pretend the current build is v5 but only the v1 migration is registered.
    expect(() => runMigrations({ schemaVersion: 2, payload: {} }, 5)).toThrow(/No migration from/);
  });
});
