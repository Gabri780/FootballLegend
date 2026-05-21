import { createMMKV } from 'react-native-mmkv';
import { computeChecksum } from './checksum';
import type { SaveStore } from './saveStore';

/**
 * Stamp the schemaVersion that matches the payload SHAPE actually being written,
 * not a blanket CURRENT_SCHEMA_VERSION. 03-01 bumped CURRENT to 3 (the four life
 * systems) and defined SaveEnvelopeV3 with a REQUIRED `life` key, but the live
 * careerStore does not yet build a `life` block (03-05 owns that wiring). Stamping
 * v3 onto a v2-shaped payload would fail SaveEnvelopeV3.parse on the very next
 * hydrate. So: stamp v3 only once the payload carries `life`; otherwise stamp v2.
 * A v2 save read back by this v3 build forward-migrates through 003_life_v3, which
 * stamps the complete empty life block — the additive, forward-only contract.
 */
function versionForPayload(payload: unknown): number {
  return payload !== null && typeof payload === 'object' && 'life' in payload ? 3 : 2;
}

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
      schemaVersion: versionForPayload(payload),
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
      schemaVersion: versionForPayload(payload),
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
