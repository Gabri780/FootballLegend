import { createMMKV } from 'react-native-mmkv';
import {
  useCareerStore,
  persistCareerNow,
  setActiveSlot,
  getActiveSlot,
} from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { __setCareerSaveStore } from '@/persistence/careerSaveWriter';
import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';
import { writeSlotIndex } from '@/persistence/slotIndex';
import { createCareer } from '@/stores/commands/createCareer';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';

// Navigation no-ops in jest; mock to isolate the write-path wiring under test.
jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * 04-09 Task 1 (CR-01) — WRITE-PATH slot routing regression.
 *
 * slotIsolation.test.ts proves MmkvSaveStore keys are slot-isolated. THIS test
 * drives the live write path the running app uses (setActiveSlot →
 * persistCareerNow → the durable SaveEnvelope writer) and proves the writer
 * follows the picked slot rather than being pinned to slot 0:
 *   A — setActiveSlot(1) + persistCareerNow writes to save.slot1.active.
 *   B — slot 0's pre-seeded save is untouched by a slot-1 persist.
 *   C — a new career started while slot 0 is occupied lands in the first FREE slot.
 *
 * Against current HEAD A/B/C FAIL: setActiveSlot only moves the slot-index card
 * variable and never repoints the durable writer, so every persist hits slot 0.
 */

const mmkv = createMMKV({ id: 'football-legend-save' });

function wipeSaveInstance(): void {
  for (const k of mmkv.getAllKeys()) mmkv.remove(k);
}

const CLUB_ID = 'club.eredivisie.AJX';

/** Commit a minimal career into the live store (mirrors createCareer's commit). */
function bootCareer(seed: string): void {
  const rng = new Rng(seed);
  const league = loadLeague('league.NL1');
  const clubId = league.clubs.find((c) => c.id === CLUB_ID)?.id ?? league.clubs[0].id;
  const player = generatePlayer({
    seed,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.NL',
    clubId,
    rawName: 'Slot Tester',
    rng,
  });
  let world = createWorld({ rng });
  world = insertPlayerIntoSquad(world, player, clubId);

  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
  useCareerStore.getState().commitCareer({
    seed,
    player,
    world: toPersistedWorld(world),
    rngState: rng.snapshot(),
  });
}

beforeEach(() => {
  wipeSaveInstance();
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
  setActiveSlot(0);
});

afterEach(() => {
  // Reset the durable writer seam + active slot so no test leaks the slot pointer.
  __setCareerSaveStore(new MmkvSaveStore(0));
  setActiveSlot(0);
});

describe('slot write isolation — live write path (CR-01)', () => {
  it('A — setActiveSlot(1) + persistCareerNow writes the envelope to save.slot1.active', async () => {
    bootCareer('slot1-seed');
    setActiveSlot(1);
    await persistCareerNow();

    const slot1 = mmkv.getString('save.slot1.active');
    expect(slot1).toBeTruthy();
    const env = JSON.parse(slot1!) as { payload: { rngSeed: string } };
    expect(env.payload.rngSeed).toBe('slot1-seed');
    // Slot 0 must NOT have received the write.
    expect(mmkv.getString('save.slot0.active')).toBeUndefined();
  });

  it('B — a slot-1 persist leaves a pre-seeded slot-0 save byte-for-byte untouched', async () => {
    // Pre-seed slot 0 with a known envelope.
    const slot0Before = JSON.stringify({
      schemaVersion: 3,
      checksum: 'preexisting',
      payload: { rngSeed: 'slot0-original' },
    });
    mmkv.set('save.slot0.active', slot0Before);

    bootCareer('slot1-seed');
    setActiveSlot(1);
    await persistCareerNow();

    // Slot 0 unchanged byte-for-byte; slot 1 now holds the new career.
    expect(mmkv.getString('save.slot0.active')).toBe(slot0Before);
    expect(mmkv.getString('save.slot1.active')).toBeTruthy();
  });

  it('C — a new career started with slot 0 occupied lands in the first free slot (slot 1)', async () => {
    // Slot 0 is occupied: an existing career save + an index entry.
    mmkv.set(
      'save.slot0.active',
      JSON.stringify({ schemaVersion: 3, checksum: 'x', payload: { rngSeed: 'slot0-existing' } }),
    );
    writeSlotIndex({
      slots: {
        0: {
          seed: 'slot0-existing',
          rawName: 'Existing Career',
          clubId: CLUB_ID,
          age: 19,
          season: 3,
          ovr: 78,
          netWorth: 1_000_000,
          reputation: 60,
        },
      },
      lastActive: 0,
    });

    // Drive the new-career funnel: populate the draft, then commit via createCareer.
    const s = useCareerStore.getState();
    s.setDraftCountry('country.NL');
    s.setDraftPosition('ST');
    s.setDraftSpecialty('Finisher');
    s.setDraftClub(CLUB_ID);
    createCareer({ rawName: 'Fresh Career' });
    // createCareer fires persistCareerNow (fire-and-forget); await durability.
    await persistCareerNow();

    // The new career must occupy slot 1, not clobber slot 0.
    expect(getActiveSlot()).toBe(1);
    const slot1 = mmkv.getString('save.slot1.active');
    expect(slot1).toBeTruthy();
    // Slot 0's existing save is intact.
    const slot0 = JSON.parse(mmkv.getString('save.slot0.active')!) as {
      payload: { rngSeed: string };
    };
    expect(slot0.payload.rngSeed).toBe('slot0-existing');
  });
});
