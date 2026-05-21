import { useCareerStore } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { advanceMatchday } from '@/stores/commands/advanceMatchday';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';

// The command navigates via the platform navigationRef; in jest the ref is never
// attached, so navigateTo/resetTo no-op (isReady() === false). Mock it anyway to
// keep the test isolated from navigation entirely.
jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * SC3 — save-survival / relaunch round-trip. The load-bearing capability: a save
 * written mid-season must resume at the EXACT week with the EXACT RNG stream
 * position, so the next matchday produces a byte-identical outcome whether or not
 * the app was killed.
 *
 * Strategy: run 10 matchdays. Capture the persisted careerStore state (player +
 * world + rngState — the save-envelope payload fields). Then simulate a relaunch
 * by clearing the in-memory live worldStore (forcing advanceMatchday to rebuild
 * the live world from the persisted plain shape via toLiveWorld + the persisted
 * rngState via Rng.fromSnapshot). Assert the resumed matchday-11 outcome equals a
 * control run that never "restarted".
 */
function bootCareer(seed: string): void {
  const rng = new Rng(seed);
  const league = loadLeague('league.NL1');
  const clubId = league.clubs[0].id;
  const player = generatePlayer({
    seed,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.BR',
    clubId,
    rawName: 'Round Trip',
    rng,
  });
  let world = createWorld({ rng });
  world = insertPlayerIntoSquad(world, player, clubId);

  // Commit exactly as createCareer would: persist the plain world + the rngState
  // snapshot taken at t0 (the resume anchor).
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
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

describe('relaunch round-trip (SC3)', () => {
  it('resumes at the exact week with byte-identical persisted state', () => {
    bootCareer('relaunch-seed');

    for (let i = 0; i < 10; i++) advanceMatchday();

    const career = useCareerStore.getState();
    // After 10 matchday taps the persisted currentDate is week 11, season 1.
    expect(career.currentDate).toEqual({ season: 1, week: 11 });
    expect(career.rngState).not.toBeNull();
    // 02-01 — the player's own league calendar advanced to week 11.
    const clubId = career.player!.contract.clubId;
    const league = Object.values(career.world!.leagues).find((l) => l.clubs.includes(clubId));
    expect(league?.calendar?.week).toBe(11);

    // Snapshot the full persisted payload (the fields the save envelope carries).
    const persistedSnapshot = JSON.stringify({
      player: career.player,
      world: career.world,
      currentDate: career.currentDate,
      rngState: career.rngState,
      rngSeed: career.rngSeed,
    });

    // SIMULATE RELAUNCH: drop the in-memory live world. The careerStore keeps the
    // persisted plain state (as MMKV would after a real relaunch + rehydrate).
    useWorldStore.getState().clear();
    expect(useWorldStore.getState().live).toBeNull();

    // The persisted careerStore state is unchanged by clearing the live world.
    const afterClear = JSON.stringify({
      player: useCareerStore.getState().player,
      world: useCareerStore.getState().world,
      currentDate: useCareerStore.getState().currentDate,
      rngState: useCareerStore.getState().rngState,
      rngSeed: useCareerStore.getState().rngSeed,
    });
    expect(afterClear).toEqual(persistedSnapshot);
  });

  it('produces a byte-identical matchday-11 outcome after a simulated relaunch', () => {
    // Control run: 11 matchdays straight, no restart.
    bootCareer('determinism-seed');
    for (let i = 0; i < 10; i++) advanceMatchday();
    const controlEleventh = advanceMatchday();

    // Relaunch run: 10 matchdays, drop the live world (force rebuild from the
    // persisted shape + rngState), then the 11th.
    bootCareer('determinism-seed');
    for (let i = 0; i < 10; i++) advanceMatchday();
    useWorldStore.getState().clear(); // <-- the "kill"
    const resumedEleventh = advanceMatchday();

    expect(resumedEleventh).not.toBeNull();
    expect(JSON.stringify(resumedEleventh)).toEqual(JSON.stringify(controlEleventh));
  });

  it('restores the rngState so the resumed stream matches', () => {
    bootCareer('rng-seed');
    for (let i = 0; i < 5; i++) advanceMatchday();
    const rngBefore = useCareerStore.getState().rngState;

    // Reconstruct the live Rng from the persisted snapshot — the resume contract.
    const rng = Rng.fromSnapshot(rngBefore!);
    expect(rng.snapshot()).toEqual(rngBefore);
  });
});
