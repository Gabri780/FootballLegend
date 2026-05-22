import { createMMKV } from 'react-native-mmkv';
import { z } from 'zod';

/**
 * 04-03 (CD-03 / PERS-01 / D-11 / D-12) — the MMKV-resident slot directory.
 *
 * The slot picker renders up to three rich save cards (player name · club · age ·
 * season · OVR · net worth · reputation) WITHOUT hydrating each full save. This
 * lightweight index is that data source: one small key on the SAME
 * `football-legend-save` MMKV instance the per-slot `MmkvSaveStore` uses, so the
 * picker reads card metadata in one synchronous get.
 *
 * SECURITY (V5 / T-04-03-04): on-disk data is untrusted — the index is
 * Zod-validated on read and FAILS SAFE to an empty default on any parse failure
 * (corrupt blob, non-JSON, shape drift). The same Zod-on-read discipline
 * `sqliteHistoryStore.ts` applies to its rows.
 */

// Reuse the SAME instance id the save store uses (one durable MMKV file).
const mmkv = createMMKV({ id: 'football-legend-save' });

/** The one key holding the whole slot directory blob. */
export const SLOTS_INDEX_KEY = 'slots.index';

/** Per-slot rich-card metadata (D-12 — the picker's display source). */
export const SlotCardSchema = z.object({
  seed: z.string(),
  rawName: z.string(),
  clubId: z.string(),
  age: z.number().int(),
  season: z.number().int(),
  ovr: z.number().int(),
  netWorth: z.number(),
  reputation: z.number(),
});
export type SlotCardT = z.infer<typeof SlotCardSchema>;

/**
 * The slot directory. `slots` is keyed by slot number (0-based); `lastActive`
 * points at the most-recently-played slot for "Continue" affordance, or null on
 * a fresh device.
 */
export const SlotIndexSchema = z.object({
  // z.record with a coerced numeric key — JSON object keys are strings on disk.
  slots: z.record(z.coerce.number().int(), SlotCardSchema),
  lastActive: z.number().int().nullable(),
});
export type SlotIndexT = z.infer<typeof SlotIndexSchema>;

const EMPTY_INDEX: SlotIndexT = { slots: {}, lastActive: null };

/**
 * A3 decision (CD-03) — adopt a legacy single-save into slot 0 rather than orphan
 * a tester's career. Pre-04-03 builds wrote the save under the static `save.active`
 * key (no slot prefix, no index). On the FIRST index read of the new build, if a
 * legacy `save.active` blob exists and no slot index has been written yet, move it
 * (and any backup) under the slot-0 keys and seed the index from its seed. One-time:
 * once the index is written, the legacy keys are gone and this never re-runs.
 */
function adoptLegacySaveIfPresent(): SlotIndexT | null {
  // Only adopt when there is NO index yet (first boot of the new build).
  if (mmkv.contains(SLOTS_INDEX_KEY)) return null;
  const legacy = mmkv.getString('save.active');
  if (!legacy) return null;

  let seed = 'legacy';
  try {
    const env = JSON.parse(legacy) as { payload?: { rngSeed?: unknown } };
    if (typeof env.payload?.rngSeed === 'string') seed = env.payload.rngSeed;
  } catch {
    // Unparseable legacy blob — still adopt the raw string into slot 0 so the
    // D-16 hydrate path can attempt (and, if corrupt, recover via backup).
  }

  // Move the legacy active + backup under the slot-0 keys.
  mmkv.set('save.slot0.active', legacy);
  const legacyBackup = mmkv.getString('save.backup');
  if (legacyBackup) mmkv.set('save.slot0.backup', legacyBackup);
  mmkv.remove('save.active');
  mmkv.remove('save.backup');

  // Seed a minimal slot-0 card from the seed; the full card refreshes on the next
  // persistCareerNow/season boundary (writeSlotIndex from the live career slice).
  const adopted: SlotIndexT = {
    slots: {
      0: {
        seed,
        rawName: '',
        clubId: '',
        age: 0,
        season: 0,
        ovr: 0,
        netWorth: 0,
        reputation: 0,
      },
    },
    lastActive: 0,
  };
  mmkv.set(SLOTS_INDEX_KEY, JSON.stringify(adopted));
  return adopted;
}

/**
 * Read the slot directory. Returns the adopted-then-validated index, or an empty
 * default on a fresh device / any parse failure (fail safe — T-04-03-04).
 */
export function readSlotIndex(): SlotIndexT {
  const adopted = adoptLegacySaveIfPresent();
  if (adopted) return adopted;

  const raw = mmkv.getString(SLOTS_INDEX_KEY);
  if (!raw) return EMPTY_INDEX;
  try {
    const parsed = SlotIndexSchema.parse(JSON.parse(raw));
    return parsed;
  } catch {
    // Corrupt / shape-drifted index — treat as empty (never crash the picker).
    return EMPTY_INDEX;
  }
}

/** Persist the slot directory (validated before write to keep the blob honest). */
export function writeSlotIndex(index: SlotIndexT): void {
  const validated = SlotIndexSchema.parse(index);
  mmkv.set(SLOTS_INDEX_KEY, JSON.stringify(validated));
}
