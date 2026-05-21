import { runMigrations } from './migrations';
import { MmkvSaveStore } from './mmkvSaveStore';
import { CURRENT_SCHEMA_VERSION, SaveEnvelope, type SaveEnvelopeT } from './schema';
import type { SaveStore } from './saveStore';

// After migration the payload is ALWAYS the current (v3) shape — narrow the
// discriminated union to the v3 variant so callers get a concrete world type
// (02-01: WorldStateV2 with the multi-league `leagues` record) PLUS the new v3
// `life` block (03-01). A v2-shaped live save forward-migrates through
// 003_life_v3 before this returns, so the payload always carries `life`.
type CurrentPayload = Extract<SaveEnvelopeT, { schemaVersion: 3 }>['payload'];

export type HydrateResult = { fresh: true } | { fresh: false; payload: CurrentPayload };

/**
 * Validate one raw envelope candidate: Zod-parse → forward-migrate → re-validate.
 * Throws on any failure so the caller can fall through to backup / failure UI.
 */
function validateAndMigrate(raw: unknown): CurrentPayload {
  // Migrate first using only the discriminant + payload, then validate the
  // final shape against the current schema (catches bad migration logic too).
  const candidate = raw as { schemaVersion: number; payload: unknown };
  const migrated = runMigrations(
    { schemaVersion: candidate.schemaVersion, payload: candidate.payload },
    CURRENT_SCHEMA_VERSION,
  );
  const validated = SaveEnvelope.parse({
    schemaVersion: migrated.schemaVersion,
    checksum: (raw as { checksum?: unknown }).checksum,
    payload: migrated.payload,
  });
  // runMigrations walked the version up to CURRENT_SCHEMA_VERSION (3), so the
  // parsed envelope is always the v3 variant.
  if (validated.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    throw new Error(`hydrate: expected v${CURRENT_SCHEMA_VERSION}, got v${validated.schemaVersion}`);
  }
  return validated.payload as CurrentPayload;
}

/**
 * Boot-time save loader (D-16 backup-then-error path). Order:
 *   1. read active → validate+migrate → return state
 *   2. on ANY failure → read backup → validate+migrate → return state
 *   3. backup also fails → throw (caller in 01-01b routes to SaveUnreadable)
 *   4. neither active nor backup exists → { fresh: true }
 *
 * Never silently overwrites or strips a broken save (PITFALLS #5).
 */
export async function hydrate(store: SaveStore): Promise<HydrateResult> {
  let active: unknown | null = null;
  try {
    active = await store.read();
    if (active === null) {
      // No active save — check backup before declaring fresh, in case a crash
      // happened between rotateBackup and write.
      const backup = await store.readBackup();
      if (backup === null) return { fresh: true };
      return { fresh: false, payload: validateAndMigrate(backup) };
    }
    return { fresh: false, payload: validateAndMigrate(active) };
  } catch {
    // Active was present but unreadable/invalid — try the backup.
    const backup = await store.readBackup();
    if (backup === null) throw new Error('Save unreadable and no backup available');
    // Let a backup failure propagate to the caller (SaveUnreadable screen).
    return { fresh: false, payload: validateAndMigrate(backup) };
  }
}

// Module-level singleton so every boot/retry path shares one MMKV instance.
const defaultSaveStore: SaveStore = new MmkvSaveStore();

/**
 * Boot-path convenience wrapper (01-01b App.tsx + SaveUnreadable retry).
 * Resolves with a HydrateResult on success; REJECTS when both the active save
 * and its backup are unreadable so App.tsx's `.catch` can route to the
 * SaveUnreadable screen (D-16). The default MmkvSaveStore is used unless a
 * store is injected (tests). Phase 7's CloudSyncSaveStore decorator slots in
 * here without touching callers.
 */
export async function hydrateFromSave(store: SaveStore = defaultSaveStore): Promise<HydrateResult> {
  return hydrate(store);
}

/** The shared boot save store (also used by SaveUnreadable's "Start new career" wipe). */
export { defaultSaveStore };
