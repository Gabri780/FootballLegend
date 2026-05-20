import { createMMKV } from 'react-native-mmkv';
import { computeChecksum } from './checksum';
import { CURRENT_SCHEMA_VERSION } from './schema';
import type { SaveStore } from './saveStore';

// Dedicated MMKV instance for the durable career save (D-15 — MMKV-only in
// Phase 1; SQLite deferred). Separate id from the Zustand instance so the two
// concerns never collide.
// NOTE: react-native-mmkv v4 (Nitro) replaced `new MMKV({id})` with the
// `createMMKV({id})` factory; `MMKV` is now a type-only export. See SUMMARY.
const mmkv = createMMKV({ id: 'football-legend-save' });

export class MmkvSaveStore implements SaveStore {
  private static K_ACTIVE = 'save.active';
  private static K_BACKUP = 'save.backup';

  async read(): Promise<unknown | null> {
    const s = mmkv.getString(MmkvSaveStore.K_ACTIVE);
    return s ? JSON.parse(s) : null;
  }

  async write(payload: unknown): Promise<void> {
    const envelope = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      checksum: await computeChecksum(payload),
      payload,
    };
    mmkv.set(MmkvSaveStore.K_ACTIVE, JSON.stringify(envelope));
  }

  async readBackup(): Promise<unknown | null> {
    const s = mmkv.getString(MmkvSaveStore.K_BACKUP);
    return s ? JSON.parse(s) : null;
  }

  async writeBackup(payload: unknown): Promise<void> {
    const envelope = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      checksum: await computeChecksum(payload),
      payload,
    };
    mmkv.set(MmkvSaveStore.K_BACKUP, JSON.stringify(envelope));
  }

  // D-14 — one active + one rotating backup. Copies the raw active envelope
  // string so the backup keeps its own checksum (no re-hash needed).
  async rotateBackup(): Promise<void> {
    const active = mmkv.getString(MmkvSaveStore.K_ACTIVE);
    if (active) mmkv.set(MmkvSaveStore.K_BACKUP, active);
  }

  async clear(): Promise<void> {
    mmkv.remove(MmkvSaveStore.K_ACTIVE);
    mmkv.remove(MmkvSaveStore.K_BACKUP);
  }
}
