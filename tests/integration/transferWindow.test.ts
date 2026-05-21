import { useCareerStore } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import {
  openTransferWindow,
  acceptOffer,
  rejectOffer,
  requestTransfer,
} from '@/stores/commands/transferWindow';
import { flushCareerSave } from '@/persistence/careerSaveWriter';
import { hydrateFromSave, defaultSaveStore } from '@/persistence/hydrate';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { deriveClubOveralls } from '@/domain/world/clubStrength';
import { leagueOfClub } from '@/domain/world/leagues';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import { canonicalize } from '@/persistence/checksum';

// Navigation is a no-op in jest (the ref is never attached).
jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * CAR-06 wired-path integration. Proves the ACTUAL command path the app drives:
 * openTransferWindow (rng.transfer) → inbox → acceptOffer moves the player across
 * leagues, persists through the SaveEnvelope, and resumes byte-identically after
 * a save round-trip (the SC5 + INFRA-01 discipline applied to transfers).
 */

const SEED = 'transfer-window-seed';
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
    rawName: 'Transfer Tester',
    rng,
  });
  // Elite player so clubs actually bid; starter minutes so no loans.
  player.ovr = 88;
  player.minutesPlayed = 3060;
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
  // Seat the live world so the window command finds populated squads.
  useWorldStore.getState().setWorld(world);
}

beforeEach(async () => {
  await defaultSaveStore.clear();
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

describe('transfer window wired path (CAR-06)', () => {
  it('openTransferWindow generates a deterministic offer batch into the inbox', () => {
    bootCareer(SEED);
    useCareerStore.getState().setRequestedTransfer(true);
    const count = openTransferWindow('summer');
    const inbox = useCareerStore.getState().transferInbox;
    expect(inbox.length).toBe(count);
    expect(count).toBeGreaterThan(0);
    // Every offer is from a real modeled club, never the player's own club.
    for (const o of inbox) {
      expect(o.clubId).not.toBe(CLUB_ID);
    }
  });

  it('acceptOffer changes contract.clubId and moves the player into the new league squad', () => {
    bootCareer(SEED);
    useCareerStore.getState().setRequestedTransfer(true);
    openTransferWindow('summer');
    const offer = useCareerStore.getState().transferInbox[0];
    expect(offer).toBeDefined();

    const destLeagueId = acceptOffer(offer);
    const player = useCareerStore.getState().player!;

    // Contract moved to the destination club with the offer's terms.
    expect(player.contract.clubId).toBe(offer.clubId);
    expect(player.contract.weeklyWage).toBe(offer.wage);
    expect(player.contract.yearsRemaining).toBe(offer.length);

    // The live world re-seated the player into the destination league's squad.
    const live = useWorldStore.getState().live!;
    const destLeague = leagueOfClub(live, offer.clubId);
    expect(destLeague?.leagueId).toBe(destLeagueId);
    const destSquad = destLeague!.squads[offer.clubId];
    expect(destSquad.some((m) => m.id === player.id)).toBe(true);

    // The player no longer sits in their OLD club's squad.
    const oldLeague = leagueOfClub(live, CLUB_ID);
    const oldSquad = oldLeague?.squads[CLUB_ID] ?? [];
    expect(oldSquad.some((m) => m.id === player.id)).toBe(false);

    // The inbox cleared on accept.
    expect(useCareerStore.getState().transferInbox).toHaveLength(0);
  });

  it('persists and resumes byte-identically after a save round-trip', async () => {
    bootCareer(SEED);
    useCareerStore.getState().setRequestedTransfer(true);
    openTransferWindow('summer');
    const offer = useCareerStore.getState().transferInbox[0];
    acceptOffer(offer);
    await flushCareerSave();

    const playerBefore = useCareerStore.getState().player;
    // The durable, deterministic surface excludes per-league squads: the
    // user-player's squad copy is intentionally NpcPlayer-shaped (the canonical
    // Player lives in `player` and is re-inserted into the live squad on the next
    // tick) — established in livePersistenceWiring.test.ts. Compare the calendar/
    // table/matchHistory/contract surface that MUST round-trip byte-identically.
    const durableWorld = () => {
      const w = useCareerStore.getState().world!;
      return canonicalize(
        Object.fromEntries(
          Object.entries(w.leagues).map(([id, l]) => [
            id,
            { leagueId: l.leagueId, clubs: l.clubs, calendar: l.calendar, table: l.table },
          ]),
        ),
      );
    };
    const worldBefore = durableWorld();

    // Simulate process death + boot.
    useCareerStore.getState().clearAll();
    useWorldStore.getState().clear();
    const result = await hydrateFromSave();
    expect(result.fresh).toBe(false);
    if (!result.fresh) {
      useCareerStore.getState().rehydrateFromPayload(result.payload);
    }

    expect(useCareerStore.getState().player).toEqual(playerBefore);
    expect(durableWorld()).toEqual(worldBefore);
    // The moved contract survived the round-trip.
    expect(useCareerStore.getState().player!.contract.clubId).toBe(offer.clubId);
  });

  it('rejectOffer drops a single offer from the inbox', () => {
    bootCareer(SEED);
    useCareerStore.getState().setRequestedTransfer(true);
    openTransferWindow('summer');
    const inbox = useCareerStore.getState().transferInbox;
    const target = inbox[0];
    rejectOffer(target.id);
    const after = useCareerStore.getState().transferInbox;
    expect(after.some((o) => o.id === target.id)).toBe(false);
    expect(after.length).toBe(inbox.length - 1);
  });

  it('requestTransfer sets the flag the next window consumes', () => {
    bootCareer(SEED);
    expect(useCareerStore.getState().requestedTransfer).toBe(false);
    requestTransfer();
    expect(useCareerStore.getState().requestedTransfer).toBe(true);
  });

  it('deriveClubOveralls fills club tiers from squad means (D-16 fallback)', () => {
    bootCareer(SEED);
    const live = useWorldStore.getState().live!;
    const overalls = deriveClubOveralls(live);
    // Every modeled club with a squad has a derived overall in [1,99].
    for (const league of Object.values(live.leagues)) {
      for (const clubId of Object.keys(league.squads)) {
        if (league.squads[clubId].length === 0) continue;
        expect(overalls[clubId]).toBeGreaterThanOrEqual(1);
        expect(overalls[clubId]).toBeLessThanOrEqual(99);
      }
    }
  });
});
