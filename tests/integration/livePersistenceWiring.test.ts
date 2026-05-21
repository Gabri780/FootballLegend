import { useCareerStore, persistCareerNow, persistCareerSoon } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { advanceMatchday } from '@/stores/commands/advanceMatchday';
import { flushCareerSave } from '@/persistence/careerSaveWriter';
import { hydrateFromSave, defaultSaveStore } from '@/persistence/hydrate';
import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import { canonicalize } from '@/persistence/checksum';
import { SaveEnvelope } from '@/persistence/schema';

// Navigation is a no-op in jest (the ref is never attached). Mock to fully
// isolate the persistence wiring under test from navigation side-effects.
jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * INFRA-01 gap-closure — END-TO-END test of the ACTUAL app persistence path.
 *
 * Unlike saveRoundTripDeterminism.test.ts (which round-tripped MmkvSaveStore
 * DIRECTLY by hand-building a payload), this test proves the wiring the running
 * app uses:
 *
 *   live write: advanceMatchday → persistCareerNow → SaveEnvelope (MmkvSaveStore,
 *               `football-legend-save`) — the SAME defaultSaveStore the boot
 *               loader reads.
 *   boot read:  hydrateFromSave() (no args → defaultSaveStore) → Zod-validate +
 *               migrate → careerStore.rehydrateFromPayload.
 *
 * The careerStore the app rehydrates into must match the careerStore the app
 * persisted from — including rngState (the deterministic-resume contract).
 *
 * A second test proves the D-16 corruption path is reachable from the live boot
 * path: a corrupt ACTIVE envelope falls back to the BACKUP that the live write's
 * D-14 rotation produced.
 */

const SEED = 'live-wiring-seed';
const CLUB_ID = 'club.eredivisie.AJX';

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
    rawName: 'Wiring Tester',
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

/**
 * The DURABLE, canonical career slice — the fields the SaveEnvelope payload
 * carries that are the source of truth on resume. `world.squads` is excluded
 * because the persisted contract validates squad members against `NpcPlayerV1`
 * (the user-player's squad copy is intentionally NPC-shaped — the canonical
 * Player record lives in `player` and is re-inserted into the live squad on the
 * next tick). The durable, deterministic surface is player/table/matchHistory/
 * calendar/date/rng, and THAT must round-trip byte-identically.
 */
function durableSlice(): string {
  const c = useCareerStore.getState();
  // 02-01 — the world is multi-league; the durable slice keys off the player's
  // own league (calendar/table) plus the world-level matchHistory.
  const clubId = c.player?.contract.clubId;
  const league =
    c.world && clubId
      ? Object.values(c.world.leagues).find((l) => l.clubs.includes(clubId))
      : undefined;
  return canonicalize({
    player: c.player,
    leagueId: league?.leagueId,
    clubs: league?.clubs,
    calendar: league?.calendar,
    table: league?.table,
    matchHistory: c.world?.matchHistory,
    currentDate: c.currentDate,
    rngSeed: c.rngSeed,
    rngState: c.rngState,
  });
}

beforeEach(async () => {
  await defaultSaveStore.clear();
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

describe('live persistence wiring (INFRA-01) — careerStore <-> SaveEnvelope', () => {
  it('writes the validated envelope on the live path and rehydrates identical state', async () => {
    bootCareer(SEED);
    // Live writes through persistCareerNow → SaveEnvelope (the app path).
    for (let i = 0; i < 6; i++) advanceMatchday();
    await flushCareerSave(); // ensure the last debounced write is durable

    // The durable save is a real, checksummed, schema-stamped SaveEnvelope.
    const rawEnvelope = (await defaultSaveStore.read()) as {
      schemaVersion: number;
      checksum: string;
      payload: unknown;
    } | null;
    expect(rawEnvelope).not.toBeNull();
    // 03-05 — the live careerStore now seeds + persists the four-life-systems
    // block, so buildSavePayload carries `life` and MmkvSaveStore stamps v3.
    expect(rawEnvelope!.schemaVersion).toBe(3);
    expect(typeof rawEnvelope!.checksum).toBe('string');
    // The durable envelope is a real, schema-valid SaveEnvelope (Zod-parseable).
    expect(() => SaveEnvelope.parse(rawEnvelope)).not.toThrow();

    const beforeSlice = durableSlice();
    const rngBefore = useCareerStore.getState().rngState;
    const playerBefore = useCareerStore.getState().player;

    // Simulate process death: drop ALL in-memory state.
    useCareerStore.getState().clearAll();
    useWorldStore.getState().clear();
    expect(useCareerStore.getState().player).toBeNull();

    // BOOT: the exact App.tsx path — hydrateFromSave() (defaultSaveStore) then
    // rehydrateFromPayload on {fresh:false}.
    const result = await hydrateFromSave();
    expect(result.fresh).toBe(false);
    if (!result.fresh) {
      useCareerStore.getState().rehydrateFromPayload(result.payload);
    }

    // The rehydrated durable slice (including rngState) is byte-identical to what
    // the live path persisted — this is the careerStore <-> SaveEnvelope wiring.
    expect(durableSlice()).toEqual(beforeSlice);
    expect(useCareerStore.getState().player).toEqual(playerBefore);
    expect(useCareerStore.getState().rngState).toEqual(rngBefore);

    // And the resume contract holds: Rng.fromSnapshot(rngState) reproduces the
    // exact stream position the live save persisted.
    const resumed = Rng.fromSnapshot(useCareerStore.getState().rngState!);
    expect(resumed.snapshot()).toEqual(rngBefore);
  });

  it('a corrupt active envelope falls back to the live-rotated backup (D-16)', async () => {
    bootCareer(SEED);
    // First durable write — no prior active, so rotateBackup is a no-op.
    await persistCareerNow();
    // Advance + a second durable write — now D-14 rotates the FIRST envelope into
    // the backup slot before writing the new active.
    advanceMatchday();
    await flushCareerSave();

    // Sanity: both an active and a backup now exist (D-14 rotation happened).
    expect(await defaultSaveStore.read()).not.toBeNull();
    expect(await defaultSaveStore.readBackup()).not.toBeNull();

    // Capture the backup payload's currentDate so we can prove the fallback used
    // it (not the active).
    const backupEnv = (await defaultSaveStore.readBackup()) as {
      payload: { currentDate: { season: number; week: number } };
    };
    const backupDate = backupEnv.payload.currentDate;

    // CORRUPT the active envelope in place (e.g. a half-written / damaged save).
    await defaultSaveStore.write({ not: 'a valid SaveEnvelope payload' });

    // BOOT through the live path: active fails Zod-validation → backup is used.
    const result = await hydrateFromSave();
    expect(result.fresh).toBe(false);
    if (!result.fresh) {
      expect(result.payload.currentDate).toEqual(backupDate);
      useCareerStore.getState().rehydrateFromPayload(result.payload);
    }
    // Resume is intact from the recovered backup.
    expect(useCareerStore.getState().rngState).not.toBeNull();
  });

  it('persistCareerSoon debounces and the writer flushes a durable envelope', async () => {
    bootCareer(SEED);
    // No durable write yet (commitCareer in bootCareer does not auto-persist).
    expect(await defaultSaveStore.read()).toBeNull();

    // Schedule several debounced writes in a burst (the D-13 hot path).
    persistCareerSoon();
    persistCareerSoon();
    persistCareerSoon();
    // Still nothing durable until the debounce fires or we flush.
    await flushCareerSave();

    const env = (await defaultSaveStore.read()) as { payload: { rngSeed: string } } | null;
    expect(env).not.toBeNull();
    expect(env!.payload.rngSeed).toBe(SEED);
  });
});
