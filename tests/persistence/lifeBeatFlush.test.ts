import { Rng } from '@/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { loadLeague } from '@/content/leagueProvider';
import { useCareerStore, setHistoryStore, flushClosedSeasonToHistory } from '@/stores/careerStore';
import { LifeBeatSchema } from '@/persistence/historyStore';
import type {
  HistoryStore,
  ClosedSeasonRecord,
  ReadSeasonResult,
  ClosedSeasonLifeBeat,
} from '@/persistence/historyStore';

/**
 * 04-03 Task 2 (PERS-02 / D-36 / T-04-03-04) — life beats flush to SQLite at
 * season close so they survive past the live-save retention window for unlimited
 * scroll-back, and the on-read gate fails CLOSED on a malformed payload.
 */

class InMemoryHistoryStore implements HistoryStore {
  seasons = new Map<string, Map<number, ClosedSeasonRecord>>();
  beats = new Map<string, Map<number, ClosedSeasonLifeBeat[]>>();
  async appendClosedSeason(careerId: string, season: number, record: ClosedSeasonRecord) {
    if (!this.seasons.has(careerId)) this.seasons.set(careerId, new Map());
    this.seasons.get(careerId)!.set(season, record);
  }
  async readSeason(careerId: string, season: number): Promise<ReadSeasonResult | null> {
    const r = this.seasons.get(careerId)?.get(season);
    return r ? { season, summary: r.summary, playerMatches: r.playerMatches, transfers: r.transfers } : null;
  }
  async listSeasons(careerId: string): Promise<number[]> {
    return [...(this.seasons.get(careerId)?.keys() ?? [])].sort((a, b) => a - b);
  }
  async appendLifeBeats(careerId: string, season: number, b: ClosedSeasonLifeBeat[]) {
    if (!this.beats.has(careerId)) this.beats.set(careerId, new Map());
    this.beats.get(careerId)!.set(season, b);
  }
  async readLifeBeats(careerId: string, season: number): Promise<ClosedSeasonLifeBeat[]> {
    return this.beats.get(careerId)?.get(season) ?? [];
  }
  async deleteCareer(careerId: string): Promise<void> {
    this.seasons.delete(careerId);
    this.beats.delete(careerId);
  }
}

describe('life-beat season-close flush (PERS-02 / D-36)', () => {
  beforeEach(() => {
    useCareerStore.getState().clearAll();
  });
  afterEach(() => {
    setHistoryStore(null);
  });

  function bootCareer(seed: string) {
    const rng = new Rng(seed);
    const clubId = loadLeague('league.NL1').clubs[0].id;
    const player = generatePlayer({
      seed,
      position: 'ST',
      specialty: 'Finisher',
      countryId: 'country.NL',
      clubId,
      rawName: 'Beat Tester',
      rng,
    });
    let world = createWorld({ rng });
    world = insertPlayerIntoSquad(world, player, clubId);
    useCareerStore.getState().commitCareer({
      seed,
      player,
      world: toPersistedWorld(world),
      rngState: rng.snapshot(),
    });
  }

  it('flushes the closing season’s buffered life beats keyed by (career_id, season)', async () => {
    const mock = new InMemoryHistoryStore();
    setHistoryStore(mock);
    bootCareer('beat-seed');

    // Accumulate beats during season 1 (the runtime buffer the store fills as beats fire).
    useCareerStore.getState().recordSeasonLifeBeat({
      eventId: 'rel.affair_hint',
      systemId: 'relationships',
      bodyKey: 'rel.affair_hint.0',
    });
    useCareerStore.getState().recordSeasonLifeBeat({
      eventId: 'money.bonus',
      systemId: 'money',
      bodyKey: 'money.bonus.1',
    });

    // The gala supplies champions/awards for the closed season.
    useCareerStore.getState().setGala({
      season: 1,
      awards: [],
      domesticCupChampions: {},
      playerWon: false,
      headlines: [],
    });

    await flushClosedSeasonToHistory(1);

    const stored = await mock.readLifeBeats('beat-seed', 1);
    expect(stored).toHaveLength(2);
    expect(stored[0].payload.eventId).toBe('rel.affair_hint');
    expect(stored[1].payload.systemId).toBe('money');
    // The buffer is cleared after the flush (next season starts empty).
    expect(useCareerStore.getState().seasonLifeBeats).toHaveLength(0);
  });

  it('LifeBeatSchema fails CLOSED on a malformed payload (Zod-on-read gate, T-04-03-04)', () => {
    // A valid life-beat payload parses.
    expect(() =>
      LifeBeatSchema.parse({ eventId: 'x', systemId: 'health', bodyKey: 'x.0' }),
    ).not.toThrow();
    // A malformed payload (bad systemId / missing fields) throws rather than
    // returning unvalidated data — the read gate fails closed.
    expect(() =>
      LifeBeatSchema.parse({ eventId: 'x', systemId: 'not-a-system', bodyKey: 'x.0' }),
    ).toThrow();
    expect(() => LifeBeatSchema.parse({ eventId: 'x' })).toThrow();
  });
});
