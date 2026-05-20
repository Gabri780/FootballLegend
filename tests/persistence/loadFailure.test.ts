import { hydrate } from '@/persistence/hydrate';
import type { SaveStore } from '@/persistence/saveStore';
import goldenV1 from '../fixtures/golden-career-v1.json';

const validEnvelope = {
  schemaVersion: 1,
  checksum: 'whatever',
  payload: goldenV1.payload,
};

const corruptEnvelope = {
  schemaVersion: 1,
  checksum: 'whatever',
  payload: { not: 'a valid player payload' },
};

/** Minimal in-memory SaveStore double for the D-16 branch matrix. */
function makeStore(active: unknown | null, backup: unknown | null): SaveStore {
  return {
    read: async () => active,
    readBackup: async () => backup,
    write: async () => undefined,
    writeBackup: async () => undefined,
    rotateBackup: async () => undefined,
    clear: async () => undefined,
  };
}

describe('hydrate — D-16 load-failure path', () => {
  it('corrupt active falls back to a valid backup', async () => {
    const result = await hydrate(makeStore(corruptEnvelope, validEnvelope));
    expect(result.fresh).toBe(false);
    if (!result.fresh) {
      expect(result.payload.rngSeed).toBe('fixture-seed-001');
    }
  });

  it('both active and backup corrupt throws (routes to SaveUnreadable)', async () => {
    await expect(hydrate(makeStore(corruptEnvelope, corruptEnvelope))).rejects.toBeDefined();
  });

  it('neither active nor backup present returns {fresh:true}', async () => {
    const result = await hydrate(makeStore(null, null));
    expect(result.fresh).toBe(true);
  });

  it('valid active loads directly without consulting backup', async () => {
    const result = await hydrate(makeStore(validEnvelope, corruptEnvelope));
    expect(result.fresh).toBe(false);
  });
});
