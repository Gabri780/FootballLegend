import { useCareerStore } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { runLifeBeatCommand, resolveLifeEvent } from '@/stores/commands/lifeBeat';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import { SCHEDULE_ARC } from '@/domain/events/apply';
import type { LifeStateV3T } from '@/persistence/schema';

// Navigation is a no-op in jest (the ref is never attached).
jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * 03-08 Task 3 — the WIRED-runtime proof (Gap 1 + CR-02 + the affair cascade).
 *
 * Drives the LIVE store path (runLifeBeatCommand / resolveLifeEvent — NOT the
 * harness loadCorpus and NOT runLifeBeat directly) to prove on the actual app
 * runtime:
 *  (a) real authored events fire (pendingLifeEvent or lifeBadgeQueue receive an
 *      `evt.`-prefixed event),
 *  (b) a schedule_event follow-up fires EXACTLY once and is cleared from the
 *      schedule arc (CR-02 end-to-end),
 *  (c) the affair -> reputation -> sponsor cascade is observable end-to-end
 *      (reputation decreases AND sponsors shrink as a consequence).
 *
 * Deterministic: a fixed SEED, no Math.random. Where a specific RNG roll cannot be
 * relied on to surface the needed corpus event, the test constructs the precondition
 * life state directly via setLife (the assertion is about the WIRED pipeline, not a
 * specific roll) and asserts the live command resolves it as specified.
 */

const SEED = 'life-events-fire-seed';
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
    rawName: 'Events Tester',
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

/** A valid partner (the affair chain is partner-gated). */
const partner: NonNullable<LifeStateV3T['relationships']['partner']> = {
  nameKey: null,
  rawName: 'Test Partner',
  affection: 60,
  fame: 40,
  spend: 30,
  personality: 'homebody',
  wantsChildren: true,
  jealousy: 50,
  loyalty: 60,
};

/** Mutate the live life slice in place (precondition seeding for the wired path). */
function patchLife(patch: (life: LifeStateV3T) => LifeStateV3T): void {
  const life = useCareerStore.getState().life;
  if (!life) throw new Error('no life state — bootCareer first');
  useCareerStore.getState().setLife(patch(life));
}

beforeEach(() => {
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

describe('lifeEventsFire — wired runtime (SC1/SC3 live playability)', () => {
  it('(a) real authored events fire on the live path (pendingLifeEvent or badge queue)', () => {
    bootCareer(SEED);
    // Seed conditions that make several authored majors/minors ELIGIBLE on the
    // wired path: a partner (affair_temptation) + partied_recently (scandal_nightclub).
    patchLife((life) => ({
      ...life,
      relationships: { ...life.relationships, partner },
      flags: { ...life.flags, partied_recently: true },
    }));

    let sawEvent = false;
    // Drive several life beats; resolve any interrupt so the run keeps advancing.
    for (let i = 0; i < 12 && !sawEvent; i++) {
      runLifeBeatCommand();
      const s = useCareerStore.getState();
      if (s.pendingLifeEvent && s.pendingLifeEvent.eventId.startsWith('evt.')) {
        sawEvent = true;
        resolveLifeEvent(0); // resolve to clear the interrupt and keep advancing
      } else if (s.pendingLifeEvent) {
        resolveLifeEvent(0);
      }
      if (s.lifeBadgeQueue.some((b) => b.eventId.startsWith('evt.'))) {
        sawEvent = true;
      }
    }

    expect(sawEvent).toBe(true);
  });

  it('(b) a scheduled follow-up fires EXACTLY once and is cleared from the schedule arc (CR-02)', () => {
    bootCareer(SEED);
    const beat = useCareerStore.getState().life!.beatIndex;
    // Arrange: an ACTIVE affair arc + a scheduled MAJOR follow-up (exposure_check)
    // due THIS beat. The follow-up is gated on arc_active:affair; resolving it with
    // choice 0 ENDS the affair arc, so after it fires once it can neither re-fire
    // organically (gate now fails) nor via the schedule (cleared) — a clean
    // fire-once proof. We suppress the competing image major (beef_start, gated on
    // flag_unset:beef_active) by setting beef_active so exposure_check wins the
    // single major slot deterministically.
    const followUpId = 'evt.relationships.affair_exposure_check';
    patchLife((life) => ({
      ...life,
      relationships: { ...life.relationships, partner },
      arcs: {
        ...life.arcs,
        affair: { active: true, startedBeat: beat, flags: {}, data: {} },
        [SCHEDULE_ARC]: {
          active: true,
          startedBeat: beat,
          flags: {},
          data: { [followUpId]: beat },
        },
      },
      flags: { ...life.flags, affair_active: true, beef_active: true },
    }));

    let appearances = 0;
    for (let i = 0; i < 6; i++) {
      runLifeBeatCommand();
      const s = useCareerStore.getState();
      if (s.pendingLifeEvent?.eventId === followUpId) {
        appearances += 1;
        resolveLifeEvent(0); // choice 0 ends the affair arc (no re-fire possible)
      } else if (s.pendingLifeEvent) {
        resolveLifeEvent(0);
      }
    }

    expect(appearances).toBe(1);
    // The follow-up id is gone from the schedule arc after firing (fire-once).
    const finalSchedule = useCareerStore.getState().life!.arcs[SCHEDULE_ARC]?.data ?? {};
    expect(finalSchedule[followUpId]).toBeUndefined();
  });

  it('(c) affair -> reputation -> sponsor cascade is observable end-to-end', () => {
    // A dedicated seed (chosen deterministically) under which the scheduled MAJOR
    // exposure_check wins the single major slot on the FIRST beat while the sponsor
    // deal is still active — so terminate_sponsors (not deal expiry, not a different
    // event) is what removes it. The precondition state is constructed directly per
    // the plan's guidance (the assertion is about the WIRED cascade, not a roll).
    const cascadeSeed = 'cascade-1';
    bootCareer(cascadeSeed);
    const beat = useCareerStore.getState().life!.beatIndex;
    // Arrange a state with an ACTIVE affair arc, a scheduled exposure_check due now
    // (a MAJOR event surfaced as an interrupt), an active sponsor deal, and a known
    // reputation. The discovery choice (index 1) applies modify reputation -25 +
    // terminate_sponsors — the cross-system cascade we assert flows through the
    // LIVE store. reputation=30 (tier 1) suppresses the rep-tier-2 image/sponsor
    // majors; netWorth below 1M suppresses the investment/asset majors; beef_active
    // suppresses beef_start — so exposure_check is the dominant eligible major.
    patchLife((life) => ({
      ...life,
      relationships: { ...life.relationships, partner },
      money: {
        // A long-lived sponsor deal: beatsRemaining is high enough that the deal
        // can ONLY disappear via the affair-discovery terminate_sponsors cascade
        // (not via tickSponsors expiry over the run) — so a sponsors==0 assertion
        // genuinely proves the cascade terminated it. netWorth < 1M gates out the
        // investment/asset majors.
        ...life.money,
        netWorth: 500_000,
        sponsors: [{ nameKey: null, tier: 3, payPerMonth: 50_000, beatsRemaining: 9_999 }],
      },
      image: { ...life.image, reputation: 30 },
      arcs: {
        ...life.arcs,
        affair: { active: true, startedBeat: beat, flags: {}, data: {} },
        [SCHEDULE_ARC]: {
          active: true,
          startedBeat: beat,
          flags: {},
          data: { 'evt.relationships.affair_exposure_check': beat },
        },
      },
      flags: { ...life.flags, affair_active: true, beef_active: true },
    }));

    const repBefore = useCareerStore.getState().life!.image.reputation;
    const sponsorsBefore = useCareerStore.getState().life!.money.sponsors.length;
    expect(sponsorsBefore).toBe(1);

    // Drive beats until the scheduled exposure_check interrupt surfaces, then
    // resolve it with the DISCOVERY choice (index 1) that triggers the cascade.
    let resolved = false;
    let sponsorsAtFire = sponsorsBefore;
    for (let i = 0; i < 12 && !resolved; i++) {
      runLifeBeatCommand();
      const s = useCareerStore.getState();
      if (s.pendingLifeEvent?.eventId === 'evt.relationships.affair_exposure_check') {
        // The sponsor must still be active WHEN the cascade fires, so terminate is
        // demonstrably the cause of its removal.
        sponsorsAtFire = s.life!.money.sponsors.length;
        resolveLifeEvent(1); // the discovery branch: rep -25 + terminate_sponsors
        resolved = true;
      } else if (s.pendingLifeEvent) {
        // Some other interrupt fired first — resolve it (choice 0) and keep going.
        resolveLifeEvent(0);
      }
    }

    expect(resolved).toBe(true);
    expect(sponsorsAtFire).toBe(1); // the deal was still active when the cascade fired
    const after = useCareerStore.getState().life!;
    // Net effect of the cascade through the live store:
    expect(after.image.reputation).toBeLessThan(repBefore); // reputation decreased
    expect(after.money.sponsors.length).toBeLessThan(sponsorsBefore); // a deal terminated
    expect(after.money.sponsors.length).toBe(0);
    // The affair arc was ended by the discovery resolver (resolve_affair_discovery).
    expect(after.flags.affair_discovered).toBe(true);
  });
});
