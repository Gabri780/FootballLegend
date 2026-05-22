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

/**
 * 04-03 (CD-03 / PERS-01) — the save store is now parameterized by slot id so
 * multiple careers coexist (D-11/D-12). Slot selection is a CALLER concern (the
 * boot/slot-picker path constructs `new MmkvSaveStore(slotId)`); the `SaveStore`
 * interface is unchanged so the Phase-7 `CloudSyncSaveStore` decorator contract
 * is preserved. All slots share the ONE `football-legend-save` instance above and
 * key by `save.slot{N}.active`/`save.slot{N}.backup`, so each slot's save +
 * backup are fully isolated and `clear()` is slot-scoped (no cross-contamination,
 * Pitfall 3 / T-04-03-02).
 */
export class MmkvSaveStore implements SaveStore {
  constructor(private slotId: number) {}

  private kActive(): string {
    return `save.slot${this.slotId}.active`;
  }
  private kBackup(): string {
    return `save.slot${this.slotId}.backup`;
  }

  async read(): Promise<unknown | null> {
    const s = mmkv.getString(this.kActive());
    return s ? JSON.parse(s) : null;
  }

  async write(payload: unknown): Promise<void> {
    const envelope = {
      schemaVersion: versionForPayload(payload),
      checksum: await computeChecksum(payload),
      payload,
    };
    mmkv.set(this.kActive(), JSON.stringify(envelope));
  }

  async readBackup(): Promise<unknown | null> {
    const s = mmkv.getString(this.kBackup());
    return s ? JSON.parse(s) : null;
  }

  async writeBackup(payload: unknown): Promise<void> {
    const envelope = {
      schemaVersion: versionForPayload(payload),
      checksum: await computeChecksum(payload),
      payload,
    };
    mmkv.set(this.kBackup(), JSON.stringify(envelope));
  }

  // D-14 — one active + one rotating backup. Copies the raw active envelope
  // string so the backup keeps its own checksum (no re-hash needed).
  async rotateBackup(): Promise<void> {
    const active = mmkv.getString(this.kActive());
    if (active) mmkv.set(this.kBackup(), active);
  }

  async clear(): Promise<void> {
    mmkv.remove(this.kActive());
    mmkv.remove(this.kBackup());
  }
}
