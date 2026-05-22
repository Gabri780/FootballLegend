import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';
import { hydrate, hydrateSlot } from '@/persistence/hydrate';
import { readSlotIndex, writeSlotIndex, SLOTS_INDEX_KEY } from '@/persistence/slotIndex';
import { createMMKV } from 'react-native-mmkv';

/**
 * 04-03 Task 1 (CD-03 / PERS-01 / Pitfall 3) — slot isolation on the MMKV side.
 *
 * The save store is parameterized by slot id; all slots share ONE MMKV instance
 * (`football-legend-save`) but key by `save.slot{N}.active`/`.backup`, so booting
 * slot A, writing, then booting slot B shows no save bleed (T-04-03-02). clear()
 * is slot-scoped. The slot index is the picker's rich-card source, Zod-validated
 * on read and fail-safe to empty (T-04-03-04). hydrateSlot wires the per-slot
 * store through the existing D-16 hydrate path.
 */

const mmkv = createMMKV({ id: 'football-legend-save' });

/** Wipe every slot key + the index so each test starts clean (shared instance). */
function wipeSaveInstance(): void {
  for (const k of mmkv.getAllKeys()) mmkv.remove(k);
}

const PAYLOAD_A = { tag: 'slot-A-payload', n: 1 };
const PAYLOAD_B = { tag: 'slot-B-payload', n: 2 };

describe('slot-keyed MmkvSaveStore isolation (CD-03 / Pitfall 3)', () => {
  beforeEach(() => {
    wipeSaveInstance();
  });

  it('booting slot 1 reads null after slot 0 was written (no bleed)', async () => {
    await new MmkvSaveStore(0).write(PAYLOAD_A);
    const slot1 = await new MmkvSaveStore(1).read();
    expect(slot1).toBeNull();
  });

  it('each slot reads back ITS OWN payload (no cross-contamination)', async () => {
    await new MmkvSaveStore(0).write(PAYLOAD_A);
    await new MmkvSaveStore(1).write(PAYLOAD_B);

    const a = (await new MmkvSaveStore(0).read()) as { payload: typeof PAYLOAD_A };
    const b = (await new MmkvSaveStore(1).read()) as { payload: typeof PAYLOAD_B };
    expect(a.payload).toEqual(PAYLOAD_A);
    expect(b.payload).toEqual(PAYLOAD_B);
  });

  it('clear() removes ONLY this slot’s active+backup keys', async () => {
    const s0 = new MmkvSaveStore(0);
    const s1 = new MmkvSaveStore(1);
    await s0.write(PAYLOAD_A);
    await s0.rotateBackup();
    await s1.write(PAYLOAD_B);

    await s0.clear();

    expect(await s0.read()).toBeNull();
    expect(await s0.readBackup()).toBeNull();
    // Slot 1 untouched.
    expect((await s1.read()) as { payload: unknown }).toMatchObject({ payload: PAYLOAD_B });
    // The raw key set proves slot-scoped removal: only slot1 keys remain.
    expect(mmkv.contains('save.slot0.active')).toBe(false);
    expect(mmkv.contains('save.slot0.backup')).toBe(false);
    expect(mmkv.contains('save.slot1.active')).toBe(true);
  });

  it('readSlotIndex returns an empty default on a fresh device', () => {
    const idx = readSlotIndex();
    expect(idx.slots).toEqual({});
    expect(idx.lastActive).toBeNull();
  });

  it('readSlotIndex returns the rich-card metadata after a write', () => {
    writeSlotIndex({
      slots: {
        0: {
          seed: 'seed-0',
          rawName: 'Alex Striker',
          clubId: 'club.eredivisie.AJX',
          age: 19,
          season: 3,
          ovr: 78,
          netWorth: 1_200_000,
          reputation: 64,
        },
      },
      lastActive: 0,
    });
    const idx = readSlotIndex();
    expect(idx.lastActive).toBe(0);
    expect(idx.slots[0].rawName).toBe('Alex Striker');
    expect(idx.slots[0].ovr).toBe(78);
  });

  it('a corrupt index value fails the Zod gate and is treated as empty (fail safe)', () => {
    mmkv.set(SLOTS_INDEX_KEY, JSON.stringify({ slots: 'not-an-object', lastActive: 'nope' }));
    const idx = readSlotIndex();
    expect(idx.slots).toEqual({});
    expect(idx.lastActive).toBeNull();
  });

  it('a non-JSON index value also fails safe to empty', () => {
    mmkv.set(SLOTS_INDEX_KEY, '{not valid json');
    const idx = readSlotIndex();
    expect(idx.slots).toEqual({});
    expect(idx.lastActive).toBeNull();
  });

  it('hydrateSlot(n) constructs a slot store and runs the D-16 hydrate path', async () => {
    // No save in slot 2 → fresh.
    const fresh = await hydrateSlot(2);
    expect(fresh).toEqual({ fresh: true });
    // hydrateSlot is just hydrate(new MmkvSaveStore(n)) — a fresh empty store is fresh.
    const direct = await hydrate(new MmkvSaveStore(2));
    expect(direct).toEqual({ fresh: true });
  });

  it('A3: a legacy single-save `save.active` blob is adopted into slot 0 on first index read', () => {
    // Simulate a pre-04-03 build's save under the old static key, with no index yet.
    const legacyEnvelope = {
      schemaVersion: 2,
      checksum: 'x',
      payload: { rngSeed: 'legacy-seed', tag: 'legacy' },
    };
    mmkv.set('save.active', JSON.stringify(legacyEnvelope));
    mmkv.set('save.backup', JSON.stringify(legacyEnvelope));

    const idx = readSlotIndex();
    // The legacy career is adopted into slot 0 (not orphaned).
    expect(idx.slots[0]).toBeDefined();
    expect(idx.slots[0].seed).toBe('legacy-seed');
    expect(idx.lastActive).toBe(0);
    // It now lives under the slot-0 keys so hydrateSlot(0) can read it.
    expect(mmkv.contains('save.slot0.active')).toBe(true);
    // The index is now persisted (a second read does not re-adopt).
    expect(readSlotIndex().slots[0].seed).toBe('legacy-seed');
  });
});
