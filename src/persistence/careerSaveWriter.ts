import { defaultSaveStore } from './hydrate';
import { MmkvSaveStore } from './mmkvSaveStore';
import type { SaveStore } from './saveStore';
import type { SaveEnvelopeT } from './schema';

/**
 * INFRA-01 — the ONE durable career-save write path for the running app.
 *
 * Gap-closure: previously the live app persisted raw JSON to the
 * `football-legend-zustand` MMKV instance via Zustand-persist, while the
 * Zod-validated/checksummed `SaveEnvelope` (MmkvSaveStore, `football-legend-save`)
 * was written ONLY by tests. The boot loader (`hydrateFromSave`) read the latter,
 * so on a real device the validation, migration, checksum and D-14 backup rotation
 * were dead code. This writer makes the validated envelope the SINGLE source of
 * truth for the durable career save.
 *
 * Contract:
 *  - D-13 — a trailing ~1s debounce coalesces a burst of setState/tick writes into
 *    ONE durable write so a matchday tap does not hitch the UI on low-end Android.
 *  - D-14 — every durable write rotates the previous active envelope into the
 *    backup slot FIRST, so a crash mid-write leaves a recoverable prior save.
 *  - The payload is the careerStore's persistable slice (built by the store layer
 *    and passed in here) — this module never imports stores/ui, preserving the
 *    eslint-plugin-boundaries layering (persistence must not depend on stores).
 *
 * `MmkvSaveStore.write()` stamps `schemaVersion` + `checksum`; the boot path
 * (`hydrate`) validates + forward-migrates that exact envelope. Routing the live
 * writes here is what makes INFRA-01 genuinely delivered end-to-end.
 *
 * 04-09 (CR-01) — the writer is NO LONGER permanently bound to slot 0. The default
 * binding is still slot 0 (`defaultSaveStore`), but the durable writer now FOLLOWS
 * the active slot: `setCareerSaveSlot(slotId)` repoints `store` to a fresh
 * slot-keyed `MmkvSaveStore`, called from `careerStore.setActiveSlot` (slot pick)
 * and the new-career funnel (first-free-slot assignment). Without this, playing
 * slot 1 or 2 silently overwrote slot 0's save and PERS-01 multi-slot isolation was
 * unmet on the write path.
 */

const DEBOUNCE_MS = 1000;

export type CareerSavePayload = SaveEnvelopeT['payload'];

let timer: ReturnType<typeof setTimeout> | null = null;
let pending: CareerSavePayload | null = null;
// Serializes durable writes so a rotate+write pair is never interleaved with a
// later flush's write (which would rotate a half-written active into the backup).
let inFlight: Promise<void> = Promise.resolve();
let store: SaveStore = defaultSaveStore;

/** Test seam: inject an in-memory SaveStore. Always reset in afterEach. */
export function __setCareerSaveStore(s: SaveStore): void {
  store = s;
}

/**
 * 04-09 (CR-01) — sanctioned PRODUCTION setter: repoint the durable writer to a
 * chosen slot. Called by `careerStore.setActiveSlot` (slot pick) and the
 * new-career funnel so the durable SaveEnvelope writes land in the active slot's
 * keys (`save.slot{N}.active`/`.backup`) instead of always slot 0. Distinct from
 * `__setCareerSaveStore` (which injects an arbitrary in-memory store for tests).
 */
export function setCareerSaveSlot(slotId: number): void {
  store = new MmkvSaveStore(slotId);
}

/** Perform one durable write: rotate the prior active to backup (D-14), then write. */
async function writeNow(payload: CareerSavePayload): Promise<void> {
  // Chain onto the previous write so rotate→write stays atomic across calls.
  inFlight = inFlight.then(async () => {
    // D-14 — preserve the previous active save as the rotating backup BEFORE the
    // new write replaces it. On the very first write there is no active yet, so
    // rotateBackup is a no-op (it only copies when an active string exists).
    await store.rotateBackup();
    await store.write(payload);
  });
  return inFlight;
}

/**
 * D-13 — schedule a debounced durable write of the current career payload. The
 * latest payload wins; a burst within the debounce window collapses to one write.
 */
export function scheduleCareerSave(payload: CareerSavePayload): void {
  pending = payload;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    void flushCareerSave();
  }, DEBOUNCE_MS);
}

/**
 * Flush any pending debounced write IMMEDIATELY and await durability. Called at
 * natural breakpoints — commitCareer / advanceMatchday / AppState background — so
 * a force-quit right after resumes at the exact state.
 */
export async function flushCareerSave(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (pending === null) {
    // Nothing scheduled; still await any in-flight write so callers that await
    // flush get a true durability guarantee.
    await inFlight;
    return;
  }
  const payload = pending;
  pending = null;
  await writeNow(payload);
}
