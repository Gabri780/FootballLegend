import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';
import { computeChecksum } from '@/persistence/checksum';
import { CURRENT_SCHEMA_VERSION } from '@/persistence/schema';
import goldenV1 from '../fixtures/golden-career-v1.json';

const payload = goldenV1.payload;

describe('MmkvSaveStore — INFRA-01 round-trip', () => {
  let store: MmkvSaveStore;

  beforeEach(async () => {
    store = new MmkvSaveStore();
    await store.clear();
  });

  it('write -> read returns a {schemaVersion, checksum, payload} envelope', async () => {
    await store.write(payload);
    const read = (await store.read()) as {
      schemaVersion: number;
      checksum: string;
      payload: unknown;
    };
    // The store stamps the CURRENT schema version on write (02-01 bumped to 2).
    expect(read.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(typeof read.checksum).toBe('string');
    expect(read.payload).toEqual(payload);
  });

  it('stamps a checksum that matches computeChecksum(payload)', async () => {
    await store.write(payload);
    const read = (await store.read()) as { checksum: string };
    const expected = await computeChecksum(payload);
    expect(read.checksum).toBe(expected);
  });

  it('a second write overwrites K_ACTIVE but not K_BACKUP', async () => {
    await store.write(payload);
    await store.rotateBackup();
    const altered = { ...payload, rngSeed: 'changed-seed' };
    await store.write(altered);

    const active = (await store.read()) as { payload: { rngSeed: string } };
    const backup = (await store.readBackup()) as { payload: { rngSeed: string } };
    expect(active.payload.rngSeed).toBe('changed-seed');
    expect(backup.payload.rngSeed).toBe('fixture-seed-001');
  });

  it('rotateBackup copies active -> backup', async () => {
    await store.write(payload);
    await store.rotateBackup();
    const backup = (await store.readBackup()) as { payload: unknown };
    expect(backup.payload).toEqual(payload);
  });

  it('clear removes both active and backup', async () => {
    await store.write(payload);
    await store.rotateBackup();
    await store.clear();
    expect(await store.read()).toBeNull();
    expect(await store.readBackup()).toBeNull();
  });
});
