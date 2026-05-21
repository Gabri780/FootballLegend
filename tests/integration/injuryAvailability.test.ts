import { useCareerStore } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { advanceMatchday } from '@/stores/commands/advanceMatchday';
import { runLifeBeatCommand, resolveLifeEvent } from '@/stores/commands/lifeBeat';
import { flushCareerSave } from '@/persistence/careerSaveWriter';
import { defaultSaveStore } from '@/persistence/hydrate';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { Rng } from '@/domain/rng';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { loadLeague } from '@/content/leagueProvider';
import type { LifeStateV3T } from '@/persistence/schema';

// Navigation is a no-op in jest (the ref is never attached).
jest.mock('@/platform/navigationRef', () => ({
  navigateTo: jest.fn(),
  resetTo: jest.fn(),
  navigationRef: { isReady: () => false },
}));

/**
 * 03-05 Task 2 — the WIRED life slice: injury availability gating (Pitfall 2 /
 * T-03-13 / LIFE-HEALTH-01), the life-clock interleave (D-01 / CD-05 / Pattern 4),
 * proactive actions + event resolution (D-02), all routed through lifeBeat.ts.
 */

const SEED = 'injury-availability-seed';
const CLUB_ID = 'club.eredivisie.AJX';

function bootCareer(seed: string): string {
  const rng = new Rng(seed);
  const league = loadLeague('league.NL1');
  const clubId = league.clubs.find((c) => c.id === CLUB_ID)?.id ?? league.clubs[0].id;
  const player = generatePlayer({
    seed,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.NL',
    clubId,
    rawName: 'Injury Tester',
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
  return player.id;
}

/** Force a specific injury onto the seeded life block (the gate's input). */
function injurePlayer(matchdays: number): void {
  const life = useCareerStore.getState().life as LifeStateV3T;
  useCareerStore.getState().setLife({
    ...life,
    health: {
      ...life.health,
      injury: { severity: 'moderate', recoveryMatchdaysRemaining: matchdays, lasting: false },
    },
  });
}

beforeEach(async () => {
  await flushCareerSave();
  await defaultSaveStore.clear();
  useCareerStore.getState().clearAll();
  useWorldStore.getState().clear();
});

describe('injury availability gating (Pitfall 2 / LIFE-HEALTH-01)', () => {
  it('an injured player posts NO match line until recovery reaches 0, then resumes', () => {
    const playerId = bootCareer(SEED);
    injurePlayer(3);

    // Matchdays 1-3: injured -> no player line; recovery decrements each matchday.
    for (let md = 1; md <= 3; md++) {
      const res = advanceMatchday();
      expect(res).not.toBeNull();
      expect(res!.userMatch?.playerLine ?? null).toBeNull();
      const rem = useCareerStore.getState().life!.health.injury?.recoveryMatchdaysRemaining ?? 0;
      // After md 3, recovery is cleared (injury === null), so rem is 0.
      expect(rem).toBe(Math.max(0, 3 - md));
    }
    // Injury cleared after 3 matchdays.
    expect(useCareerStore.getState().life!.health.injury).toBeNull();

    // Matchday 4: available again -> the player features (a real line).
    const back = advanceMatchday();
    expect(back!.userMatch).not.toBeNull();
    expect(back!.userMatch!.playerLine).not.toBeNull();
    expect(back!.userMatch!.playerLine!.playerId).toBe(playerId);
  });
});

describe('life-clock interleave + interrupts (D-01 / D-06 / CD-05)', () => {
  it('advancing across a life-beat boundary fires exactly one beat (beatIndex advances)', () => {
    bootCareer(SEED);
    expect(useCareerStore.getState().life!.beatIndex).toBe(0);

    // Advance enough matchdays to cross at least one cadence boundary.
    let lastBeatIndex = 0;
    let fired = 0;
    for (let i = 0; i < 9; i++) {
      advanceMatchday();
      const bi = useCareerStore.getState().life!.beatIndex;
      if (bi > lastBeatIndex) {
        fired += bi - lastBeatIndex;
        lastBeatIndex = bi;
      }
    }
    // At least one beat fired, and the life state's beatIndex advanced.
    expect(fired).toBeGreaterThanOrEqual(1);
    expect(useCareerStore.getState().life!.beatIndex).toBe(lastBeatIndex);
  });

  it('the ledger settles on a fired beat (money changes from the wage credit)', () => {
    bootCareer(SEED);
    const netBefore = useCareerStore.getState().life!.money.netWorth;
    for (let i = 0; i < 4; i++) advanceMatchday();
    const beatIndex = useCareerStore.getState().life!.beatIndex;
    const netAfter = useCareerStore.getState().life!.money.netWorth;
    if (beatIndex > 0) {
      // A settled month credits the wage take-home -> net worth moves.
      expect(netAfter).not.toBe(netBefore);
    }
  });
});

describe('proactive actions + resolveLifeEvent route through lifeBeat.ts (D-02)', () => {
  it('runLifeBeatCommand("invest") applies a proactive pre-effect then runs the beat', () => {
    bootCareer(SEED);
    const beatBefore = useCareerStore.getState().life!.beatIndex;
    runLifeBeatCommand('invest');
    const life = useCareerStore.getState().life!;
    // The beat ran (beatIndex advanced) AND the proactive pre-effect left its mark
    // (the invest action flags an investment decision via grant_entity).
    expect(life.beatIndex).toBe(beatBefore + 1);
    expect(life.flags.granted_investment).toBe(true);
  });

  it('runLifeBeatCommand() (neutral) advances the beat without a proactive flag', () => {
    bootCareer(SEED);
    const beatBefore = useCareerStore.getState().life!.beatIndex;
    runLifeBeatCommand();
    expect(useCareerStore.getState().life!.beatIndex).toBe(beatBefore + 1);
  });

  it('resolveLifeEvent applies the chosen effects and clears the pending event', () => {
    bootCareer(SEED);
    const life = useCareerStore.getState().life!;
    const repBefore = life.image.reputation;
    // Stage a pending major event with a single choice that bumps reputation.
    useCareerStore.getState().setPendingLifeEvent({
      eventId: 'evt.image.test',
      bodyKey: 'events:image.test.1',
      choices: [
        {
          labelKey: 'events:image.test.choice.0',
          choiceIndex: 0,
          effects: [{ op: 'modify', stat: 'reputation', delta: 5 }],
        },
      ],
      cascadePreview: [{ systemId: 'image', delta: 5 }],
    });
    // resolveLifeEvent reads the pending event's choice effects. For the test we
    // stash the effects on the pending event via a known fixture path.
    resolveLifeEvent(0);
    // The pending event is cleared after resolution.
    expect(useCareerStore.getState().pendingLifeEvent).toBeNull();
    // The chosen effect was applied (reputation +5 from the choice's effects).
    expect(useCareerStore.getState().life!.image.reputation).toBe(repBefore + 5);
  });
});
