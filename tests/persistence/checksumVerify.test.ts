import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';
import { hydrate } from '@/persistence/hydrate';
import { computeChecksum } from '@/persistence/checksum';
import type { SaveStore } from '@/persistence/saveStore';
import { createMMKV } from 'react-native-mmkv';
import v1Save from '@/persistence/migrations/__fixtures__/v1-save.json';
import v2Save from '@/persistence/migrations/__fixtures__/v2-save.json';

/**
 * 04-09 Task 1 (CR-03) — checksum-on-read verification regression.
 *
 * The checksum is stamped on every durable write (MmkvSaveStore.write) but the
 * boot loader's validateAndMigrate never recomputed/compared it, so a value-level
 * corruption that preserved JSON shape (and left the now-stale checksum in place)
 * passed hydration as valid and the D-16 backup path NEVER engaged. This proves:
 *   D — a clean write hydrates back accepted (checksum matches).
 *   E — a shape-preserving value corruption of the active blob is REJECTED on read
 *       and the D-16 backup→throw path engages (RED against current HEAD).
 *   F — a v1/v2 fixture (checksum computed over the PRE-migration payload) still
 *       hydrates without spurious rejection (guards the cross-version corpus).
 *
 * The stored checksum is computed over the PRE-migration payload, so the read-side
 * recompute must compare against the pre-migration payload too — Test F is the
 * regression guard that a naive "recompute over the migrated payload" would break.
 */

const mmkv = createMMKV({ id: 'football-legend-save' });

function wipeSaveInstance(): void {
  for (const k of mmkv.getAllKeys()) mmkv.remove(k);
}

// A minimal but Zod-VALID v3 payload — derived from the v3 golden fixture so it
// passes SaveEnvelope.parse; the test corrupts a value-level field below.
const v3Payload = (
  jest.requireActual('@/persistence/migrations/__fixtures__/v3-save.json') as { payload: unknown }
).payload;

/** In-memory store returning a fixed active + optional backup (no MMKV). */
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

describe('checksum verification on read (CR-03 / T-04-09-01)', () => {
  beforeEach(() => {
    wipeSaveInstance();
  });

  it('D — a clean write hydrates back accepted (checksum matches)', async () => {
    const store = new MmkvSaveStore(0);
    await store.clear();
    await store.write(v3Payload);

    const result = await hydrate(store);
    expect(result.fresh).toBe(false);
  });

  it('E — a shape-preserving value corruption of the active blob is rejected on read', async () => {
    const store = new MmkvSaveStore(0);
    await store.clear();
    // Write a clean active, then rotate it into the backup so a recoverable
    // prior save exists (the D-16 fallback target).
    await store.write(v3Payload);
    await store.rotateBackup();

    // Mutate a VALUE-level field in the stored active envelope while preserving
    // JSON shape AND leaving the now-stale checksum untouched. The envelope still
    // Zod-parses (rngSeed is still a string) — only the checksum no longer matches.
    const raw = JSON.parse(mmkv.getString('save.slot0.active')!) as {
      checksum: string;
      payload: { rngSeed: string };
    };
    raw.payload.rngSeed = `${raw.payload.rngSeed}-TAMPERED`;
    mmkv.set('save.slot0.active', JSON.stringify(raw));

    // The corrupted active is detected (checksum mismatch) → D-16 falls back to the
    // clean backup. Before the fix, the corrupted active was silently accepted.
    const result = await hydrate(store);
    expect(result.fresh).toBe(false);
    if (!result.fresh) {
      // The recovered payload is the UNtampered backup (original rngSeed).
      expect(result.payload.rngSeed).not.toContain('TAMPERED');
    }
  });

  it('E2 — corruption with NO backup throws (routes to SaveUnreadable)', async () => {
    const stored = {
      schemaVersion: 3,
      checksum: 'this-checksum-does-not-match-the-payload',
      payload: v3Payload,
    };
    await expect(hydrate(makeStore(stored, null))).rejects.toBeDefined();
  });

  it('F — a v1 fixture (checksum over the pre-migration payload) hydrates without spurious rejection', async () => {
    const result = await hydrate(makeStore(v1Save, null));
    expect(result.fresh).toBe(false);
    if (!result.fresh) {
      expect(result.payload.life).toBeDefined();
    }
  });

  it('F2 — a v2 fixture also hydrates cleanly after forward migration', async () => {
    const result = await hydrate(makeStore(v2Save, null));
    expect(result.fresh).toBe(false);
    if (!result.fresh) {
      expect(result.payload.life).toBeDefined();
    }
  });

  it('sanity — the v3 fixture checksum equals computeChecksum(payload)', async () => {
    const expected = await computeChecksum(v3Payload);
    const stored = (
      jest.requireActual('@/persistence/migrations/__fixtures__/v3-save.json') as {
        checksum: string;
      }
    ).checksum;
    expect(stored).toBe(expected);
  });
});
