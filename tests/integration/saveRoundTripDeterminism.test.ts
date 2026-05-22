import { useCareerStore, mmkvZustandStorage } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { advanceMatchday } from '@/stores/commands/advanceMatchday';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import { MmkvSaveStore } from '@/persistence/mmkvSaveStore';
import { SaveEnvelope } from '@/persistence/schema';
import { canonicalize } from '@/persistence/checksum';
import { flushCareerSave } from '@/persistence/careerSaveWriter';
import { defaultSaveStore } from '@/persistence/hydrate';

// The command navigates via the platform navigationRef; in jest the ref is never
// attached, so navigateTo/resetTo no-op (isReady() === false). Mock it anyway to
// keep the test isolated from navigation entirely.
jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * SC3 ∩ SC5 — RNG resume ACROSS a real MMKV save round-trip.
 *
 * This is the load-bearing intersection: the 01-01a `snapshot()`/`fromSnapshot()`
 * resume contract + careerStore.rngState persistence (wired in 01-04b's
 * advanceMatchday) must survive a REAL serialize → MMKV write → clear → reload →
 * Rng.fromSnapshot cycle. We prove it by comparing a save-round-trip run against a
 * contiguous control run of the SAME number of matchdays from the SAME seed:
 *
 *   Path A: 5 matchdays → serialize+write SaveEnvelope → clear in-memory state →
 *           reload from MMKV → reconstruct live Rng via Rng.fromSnapshot → 5 more.
 *   Path B: 10 contiguous matchdays, no save/reload.
 *
 * Assertion: the PERSISTED determinism-relevant slice (player attributes/OVR,
 * contract, league table, matchHistory, currentDate, rngState) is byte-identical
 * between A and B. Per-season stat tallies are intentionally NOT persisted (they
 * reset on rehydrate and are reconstructible from the persisted match history),
 * so they are excluded from the slice — see determinismSlice() below.
 */

const SEED = 'phase1-resume-golden';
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
    rawName: 'Resume Tester',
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
 * The PERSISTED, determinism-relevant slice of the career state.
 *
 * NOTE: `playerSeasonStats` is deliberately EXCLUDED. By design (careerStore
 * `rehydrateFromPayload`) the per-season individual stat tally is NOT part of the
 * save-envelope payload — it is cosmetic/derivable and reset to empty on reload
 * (the Hub recomputes it as play resumes). The persisted, durable determinism
 * surface is the player's attributes/OVR, the league table, the match history,
 * the current date, and the RNG resume state — and THOSE must be byte-identical
 * across a save round-trip. (The full match history IS persisted, so season stats
 * remain fully reconstructible from it.)
 */
function determinismSlice(): string {
  const c = useCareerStore.getState();
  // 02-01 — the table is per-league; key off the player's own league table.
  const clubId = c.player?.contract.clubId;
  const league =
    c.world && clubId
      ? Object.values(c.world.leagues).find((l) => l.clubs.includes(clubId))
      : undefined;
  return canonicalize({
    playerAttributes: c.player?.attributes,
    playerOvr: c.player?.ovr,
    contract: c.player?.contract,
    table: league?.table,
    matchHistory: c.world?.matchHistory,
    currentDate: c.currentDate,
    rngState: c.rngState,
  });
}

beforeEach(async () => {
  // Drain the live durable-save writer (advanceMatchday now persists through it)
  // and clear the shared football-legend-save instance so this test's MANUAL
  // MmkvSaveStore round-trip is not clobbered by an in-flight live write.
  await flushCareerSave();
  await defaultSaveStore.clear();
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

describe('save round-trip determinism (SC3 ∩ SC5)', () => {
  it('5 matchdays → MMKV save → reload → 5 more equals a 10-matchday control run', async () => {
    // ---- Path A: round-trip through a real MMKV SaveEnvelope ----
    bootCareer(SEED);
    for (let i = 0; i < 5; i++) advanceMatchday();
    // advanceMatchday now writes the live envelope; drain it before the manual
    // round-trip below so the two do not race over football-legend-save.
    await flushCareerSave();

    // Serialize the persisted career into a SaveEnvelope and WRITE it to MMKV.
    const careerA = useCareerStore.getState();
    const payloadA = {
      rngSeed: careerA.rngSeed!,
      rngState: careerA.rngState!,
      player: careerA.player!,
      world: careerA.world!,
      careerLog: [],
      currentDate: careerA.currentDate,
    };
    const store = new MmkvSaveStore(0); // 04-03 — slot 0 default/active slot.
    await store.clear();
    await store.write(payloadA);

    // CLEAR all in-memory Zustand state (simulate process death).
    useCareerStore.getState().clearAll();
    useWorldStore.getState().clear();
    mmkvZustandStorage.flush();

    // RELOAD from MMKV: read + validate the envelope, then rehydrate the store.
    const raw = await store.read();
    const parsed = SaveEnvelope.parse(raw);
    // The written payload was the current (v2) shape — narrow the union.
    if (parsed.schemaVersion !== 2) throw new Error('expected v2 envelope');
    const env = parsed;
    const reconstructedRng = Rng.fromSnapshot(env.payload.rngState);
    // The resume snapshot must round-trip exactly through the SaveEnvelope.
    expect(reconstructedRng.snapshot()).toEqual(env.payload.rngState);
    useCareerStore.getState().rehydrateFromPayload({
      player: env.payload.player,
      world: env.payload.world,
      currentDate: env.payload.currentDate,
      rngSeed: env.payload.rngSeed,
      rngState: env.payload.rngState,
    });
    // The live world is gone; advanceMatchday rebuilds it from the persisted
    // world + reconstructs the Rng from the persisted rngState (the resume path).
    for (let i = 0; i < 5; i++) advanceMatchday();
    const sliceA = determinismSlice();

    // ---- Path B: 10 contiguous matchdays, no save/reload ----
    bootCareer(SEED);
    for (let i = 0; i < 10; i++) advanceMatchday();
    const sliceB = determinismSlice();

    expect(sliceA).toEqual(sliceB);
  });

  it('the reconstructed Rng resumes the exact stream position after the round-trip', async () => {
    bootCareer(SEED);
    for (let i = 0; i < 5; i++) advanceMatchday();
    await flushCareerSave();

    const before = useCareerStore.getState().rngState!;
    const store = new MmkvSaveStore(0); // 04-03 — slot 0 default/active slot.
    await store.clear();
    await store.write({
      rngSeed: useCareerStore.getState().rngSeed!,
      rngState: before,
      player: useCareerStore.getState().player!,
      world: useCareerStore.getState().world!,
      careerLog: [],
      currentDate: useCareerStore.getState().currentDate,
    });

    const env = SaveEnvelope.parse(await store.read());
    const rng = Rng.fromSnapshot(env.payload.rngState);
    expect(rng.snapshot()).toEqual(before);
  });
});
