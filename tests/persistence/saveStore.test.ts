import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';
import { computeChecksum } from '@/persistence/checksum';
import goldenV1 from '../fixtures/golden-career-v1.json';

const payload = goldenV1.payload;

describe('MmkvSaveStore — INFRA-01 round-trip', () => {
  let store: MmkvSaveStore;

  beforeEach(async () => {
    store = new MmkvSaveStore(0); // 04-03 — slot-keyed; slot 0 is the default/active slot.
    await store.clear();
  });

  it('write -> read returns a {schemaVersion, checksum, payload} envelope', async () => {
    await store.write(payload);
    const read = (await store.read()) as {
      schemaVersion: number;
      checksum: string;
      payload: unknown;
    };
    // 03-01 — the store stamps the version matching the PAYLOAD SHAPE, not a
    // blanket CURRENT. This life-less (v2) payload is stamped v2; on the next
    // hydrate it forward-migrates to v3 (003_life_v3) which adds the life block.
    expect(read.schemaVersion).toBe(2);
    expect(typeof read.checksum).toBe('string');
    expect(read.payload).toEqual(payload);
  });

  it('stamps schemaVersion 3 when the payload already carries a life block (03-01)', async () => {
    const v3Payload = {
      ...payload,
      life: {
        relationships: { partner: null, children: [], family: {} },
        money: { netWorth: 0, weeklyWage: 1000, assets: [], investments: [], sponsors: [] },
        image: { reputation: 50 },
        health: {
          injury: null,
          mental: 70,
          lifestyle: { diet: 'normal', training: 'normal' },
          proneness: 0.5,
        },
        arcs: {},
        flags: {},
        beatIndex: 0,
      },
    };
    await store.write(v3Payload);
    const read = (await store.read()) as { schemaVersion: number };
    expect(read.schemaVersion).toBe(3);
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
