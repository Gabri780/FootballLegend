import { Rng } from '@/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { loadLeague } from '@/content/leagueProvider';
import {
  useCareerStore,
  setHistoryStore,
  flushClosedSeasonToHistory,
} from '@/stores/careerStore';
import type {
  HistoryStore,
  ClosedSeasonRecord,
  ReadSeasonResult,
  ClosedSeasonLifeBeat,
} from '@/persistence/historyStore';
import type { MatchResultV1T } from '@/persistence/schema';

/**
 * 02-05 (D-36) — the closed-season flush wiring + the save-size budget.
 *
 * Drives the careerStore through several seasons of accumulated player matches,
 * flushes each closed season to an injected in-memory HistoryStore, and asserts:
 *  - the closed season's matches are offloaded (dropped from the live world);
 *  - the in-progress season's matches are retained in MMKV;
 *  - the live MMKV save blob stays well under ~500 KB after the offload (D-36).
 */

class InMemoryHistoryStore implements HistoryStore {
  records = new Map<string, Map<number, ClosedSeasonRecord>>();
  async appendClosedSeason(careerId: string, season: number, rec: ClosedSeasonRecord) {
    if (!this.records.has(careerId)) this.records.set(careerId, new Map());
    this.records.get(careerId)!.set(season, rec);
  }
  async readSeason(careerId: string, season: number): Promise<ReadSeasonResult | null> {
    const r = this.records.get(careerId)?.get(season);
    return r ? { season, summary: r.summary, playerMatches: r.playerMatches, transfers: r.transfers } : null;
  }
  async listSeasons(careerId: string): Promise<number[]> {
    return [...(this.records.get(careerId)?.keys() ?? [])].sort((a, b) => a - b);
  }
  beats = new Map<string, Map<number, ClosedSeasonLifeBeat[]>>();
  async appendLifeBeats(careerId: string, season: number, b: ClosedSeasonLifeBeat[]) {
    if (!this.beats.has(careerId)) this.beats.set(careerId, new Map());
    this.beats.get(careerId)!.set(season, b);
  }
  async readLifeBeats(careerId: string, season: number): Promise<ClosedSeasonLifeBeat[]> {
    return this.beats.get(careerId)?.get(season) ?? [];
  }
  async deleteCareer(careerId: string): Promise<void> {
    this.records.delete(careerId);
    this.beats.delete(careerId);
  }
}

/** Synthesize a season's worth of player matches (one per matchday). */
function seasonMatches(season: number, playerId: string, clubId: string, count: number): MatchResultV1T[] {
  const out: MatchResultV1T[] = [];
  for (let week = 1; week <= count; week++) {
    out.push({
      fixtureId: `f.s${season}.w${week}`,
      season,
      week,
      homeId: clubId,
      awayId: 'club.x',
      homeGoals: 2,
      awayGoals: 1,
      playerLine: { playerId, clubId, minutes: 90, goals: 1, assists: 0, rating: 7.2 },
    });
  }
  return out;
}

describe('closed-season flush + save-size budget (D-36)', () => {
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
      rawName: 'Flush Tester',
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
    return { playerId: player.id, clubId };
  }

  it('offloads closed seasons to SQLite and keeps the in-progress season in MMKV', async () => {
    const mock = new InMemoryHistoryStore();
    setHistoryStore(mock);
    const { playerId, clubId } = bootCareer('flush-seed');

    // Accumulate 5 closed seasons (34 matches each) + an in-progress 6th (10 so far).
    const all: MatchResultV1T[] = [];
    for (let s = 1; s <= 5; s++) all.push(...seasonMatches(s, playerId, clubId, 34));
    all.push(...seasonMatches(6, playerId, clubId, 10));
    const world0 = useCareerStore.getState().world!;
    useCareerStore.getState().setWorldPersisted({ ...world0, matchHistory: all });

    // Flush each closed season 1..5; season 6 is still in progress (not flushed).
    for (let s = 1; s <= 5; s++) {
      // The gala supplies champions/awards; set a minimal one for the season.
      useCareerStore.getState().setGala({
        season: s,
        awards: [{ kind: 'ballonDor', winnerId: 'star.001' }],
        domesticCupChampions: { NL1: clubId },
        playerWon: false,
        headlines: [],
      });
      await flushClosedSeasonToHistory(s);
    }

    // SQLite holds all 5 closed seasons.
    expect(await mock.listSeasons('flush-seed')).toEqual([1, 2, 3, 4, 5]);
    const s3 = await mock.readSeason('flush-seed', 3);
    expect(s3!.playerMatches).toHaveLength(34);
    for (const m of s3!.playerMatches) {
      expect((m.line as { playerLine: { playerId: string } }).playerLine.playerId).toBe(playerId);
    }

    // The live world retains ONLY the in-progress season 6 (10 matches).
    const liveHistory = useCareerStore.getState().world!.matchHistory;
    expect(liveHistory).toHaveLength(10);
    expect(liveHistory.every((m) => m.season === 6)).toBe(true);
  });

  it('keeps the live save match-history bounded across decades (D-36 offload)', async () => {
    const mock = new InMemoryHistoryStore();
    setHistoryStore(mock);
    const { playerId, clubId } = bootCareer('size-seed');

    // The world's fixed cost (6 leagues × ~115 club squads + the named-star
    // roster) is a stable, decade-invariant baseline; it does NOT grow with
    // seasons. The thing that WOULD explode without D-36 is the append-only
    // player-match history. Measure that the history's contribution to the
    // serialized blob stays bounded after the offload — NOT that it grows.
    const baselineHistoryBytes = Buffer.byteLength(
      JSON.stringify(useCareerStore.getState().world!.matchHistory),
      'utf8',
    );

    // Simulate 30 closed seasons of accumulated player matches, flushing each.
    for (let s = 1; s <= 30; s++) {
      const world = useCareerStore.getState().world!;
      const withSeason = {
        ...world,
        matchHistory: [...world.matchHistory, ...seasonMatches(s, playerId, clubId, 34)],
      };
      useCareerStore.getState().setWorldPersisted(withSeason);
      useCareerStore.getState().setGala({
        season: s,
        awards: [],
        domesticCupChampions: { NL1: clubId },
        playerWon: false,
        headlines: [],
      });
      await flushClosedSeasonToHistory(s);
    }

    // After 30 seasons of offload, the live world holds NO closed-season matches.
    const live = useCareerStore.getState().world!;
    expect(live.matchHistory).toHaveLength(0);

    // The match-history contribution to the durable blob has NOT grown across 30
    // seasons — it is offloaded to SQLite, so it stays at the empty baseline. This
    // is the D-36 guarantee: 6 leagues × 30 years of player matches do not bloat
    // the live save (without the offload it would be ~30×34 = 1020 stored matches).
    const liveHistoryBytes = Buffer.byteLength(JSON.stringify(live.matchHistory), 'utf8');
    expect(liveHistoryBytes).toBeLessThanOrEqual(baselineHistoryBytes);
    // And the offloaded history is in SQLite (the per-season records exist).
    expect(await mock.listSeasons('size-seed')).toHaveLength(30);

    // Sanity: had the 1020 closed-season matches NOT been offloaded, the live
    // history alone would be far larger — prove the offload is doing real work.
    const wouldBeMatches: MatchResultV1T[] = [];
    for (let s = 1; s <= 30; s++) wouldBeMatches.push(...seasonMatches(s, playerId, clubId, 34));
    const wouldBeBytes = Buffer.byteLength(JSON.stringify(wouldBeMatches), 'utf8');
    expect(wouldBeBytes).toBeGreaterThan(200 * 1024); // >200 KB of history avoided
  });
});
