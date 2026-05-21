import { useCareerStore, persistCareerNow } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { advanceMatchday } from '@/stores/commands/advanceMatchday';
import { flushCareerSave } from '@/persistence/careerSaveWriter';
import { hydrateFromSave, defaultSaveStore } from '@/persistence/hydrate';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import { SaveEnvelope, LifeStateV3 } from '@/persistence/schema';

// Navigation is a no-op in jest (the ref is never attached). Mock to fully
// isolate the persistence wiring under test from navigation side-effects.
jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * 03-05 Task 1 + Task 3 — the WIRED life path (Pitfall 6, the goal-backward
 * must-have). Proves the four-life-systems slice is OBSERVABLE on the LIVE
 * runtime path the app uses (not just in unit tests):
 *
 *   commitCareer seeds a CD-04 life block →
 *   advanceMatchday crosses ≥1 life-beat boundary → life CHANGES (beatIndex++,
 *   ledger settled) → persistCareerNow writes a v3 SaveEnvelope (life included) →
 *   hydrateFromSave round-trips the life block byte-identically.
 */

const SEED = 'life-wiring-seed';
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
    rawName: 'Life Tester',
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

beforeEach(async () => {
  await flushCareerSave();
  await defaultSaveStore.clear();
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

describe('life slice — careerStore wiring (03-05 Task 1)', () => {
  it('commitCareer seeds a complete valid CD-04 life block (not the migration placeholder)', () => {
    bootCareer(SEED);
    const life = useCareerStore.getState().life;
    expect(life).not.toBeNull();
    // The block validates against the schema.
    expect(() => LifeStateV3.parse(life)).not.toThrow();
    // CD-04 creation baselines — NOT the migration placeholders (50 / 70 / 0.5).
    expect(life!.image.reputation).not.toBe(50);
    expect(life!.beatIndex).toBe(0);
    // Ledger seeded from the player's contract wage.
    const wage = useCareerStore.getState().player!.contract.weeklyWage;
    expect(life!.money.weeklyWage).toBe(wage);
    // No partner / no injury at creation.
    expect(life!.relationships.partner).toBeNull();
    expect(life!.health.injury).toBeNull();
  });

  it('life-slice mutators set/clear the pending event and badge queue', () => {
    bootCareer(SEED);
    const s = useCareerStore.getState();

    s.setPendingLifeEvent({
      eventId: 'evt.money.windfall',
      bodyKey: 'events:money.windfall.1',
      choices: [
        { labelKey: 'events:money.windfall.choice.accept', choiceIndex: 0, effects: [] },
      ],
    });
    expect(useCareerStore.getState().pendingLifeEvent?.eventId).toBe('evt.money.windfall');
    s.clearPendingLifeEvent();
    expect(useCareerStore.getState().pendingLifeEvent).toBeNull();

    s.enqueueLifeBadge({ eventId: 'evt.image.minor', systemId: 'image', bodyKey: 'events:image.minor.1' });
    expect(useCareerStore.getState().lifeBadgeQueue).toHaveLength(1);
    s.dequeueLifeBadge();
    expect(useCareerStore.getState().lifeBadgeQueue).toHaveLength(0);
    s.enqueueLifeBadge({ eventId: 'evt.image.minor', systemId: 'image', bodyKey: 'events:image.minor.1' });
    s.clearLifeBadges();
    expect(useCareerStore.getState().lifeBadgeQueue).toHaveLength(0);
  });

  it('clearAll resets the life slice', () => {
    bootCareer(SEED);
    useCareerStore.getState().setPendingLifeEvent({
      eventId: 'evt.x.y',
      bodyKey: 'events:x.y.1',
      choices: [],
    });
    useCareerStore.getState().clearAll();
    expect(useCareerStore.getState().life).toBeNull();
    expect(useCareerStore.getState().pendingLifeEvent).toBeNull();
    expect(useCareerStore.getState().lifeBadgeQueue).toHaveLength(0);
  });
});

describe('life slice — wired persistence (03-05 Task 3, Pitfall 6)', () => {
  it('writes a v3 envelope (life included) on the live path and rehydrates the life block identically', async () => {
    bootCareer(SEED);
    // Advance enough matchdays to cross at least one life-beat cadence boundary.
    for (let i = 0; i < 8; i++) advanceMatchday();
    await flushCareerSave();

    // The durable save is a real, checksummed, schema-v3 SaveEnvelope carrying life.
    const rawEnvelope = (await defaultSaveStore.read()) as {
      schemaVersion: number;
      payload: { life?: unknown };
    } | null;
    expect(rawEnvelope).not.toBeNull();
    expect(rawEnvelope!.schemaVersion).toBe(3);
    expect(rawEnvelope!.payload.life).toBeDefined();
    expect(() => SaveEnvelope.parse(rawEnvelope)).not.toThrow();

    // Life CHANGED on the wired path (the beat fired, the ledger settled).
    const lifeBefore = useCareerStore.getState().life;
    expect(lifeBefore!.beatIndex).toBeGreaterThan(0);

    // Process death.
    useCareerStore.getState().clearAll();
    useWorldStore.getState().clear();
    expect(useCareerStore.getState().life).toBeNull();

    // Boot: the exact App.tsx path — hydrate then rehydrate.
    const result = await hydrateFromSave();
    expect(result.fresh).toBe(false);
    if (!result.fresh) {
      useCareerStore.getState().rehydrateFromPayload(result.payload);
    }

    // The life block round-trips byte-identically.
    expect(useCareerStore.getState().life).toEqual(lifeBefore);
  });

  it('persistCareerNow writes a v3 envelope whose life block validates', async () => {
    bootCareer(SEED);
    await persistCareerNow();
    const raw = (await defaultSaveStore.read()) as {
      schemaVersion: number;
      payload: { life: unknown };
    } | null;
    expect(raw!.schemaVersion).toBe(3);
    expect(() => LifeStateV3.parse(raw!.payload.life)).not.toThrow();
  });
});
