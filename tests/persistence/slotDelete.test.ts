import * as fs from 'node:fs';
import * as path from 'node:path';
import type {
  HistoryStore,
  ClosedSeasonRecord,
  ReadSeasonResult,
  ClosedSeasonLifeBeat,
} from '@/persistence/historyStore';

/**
 * 04-03 Task 2 (CD-03 / PERS-02 / T-04-03-01 / T-04-03-03) — the single sanctioned
 * `deleteCareer(careerId)` port method purges EVERY table for one career_id only,
 * leaving other careers (slots) intact.
 *
 * As with `historyStore.test.ts`, the port is exercised against an in-memory mock
 * that mirrors the four-table model (the real SQLite path is verified on-device).
 * Two static-source assertions prove the REAL `SqliteHistoryStore.deleteCareer`
 * deletes from all four tables with parameterized SQL only (T-04-03-03).
 */

/** An in-memory HistoryStore mirroring the four-table career_id partitioning. */
class InMemoryHistoryStore implements HistoryStore {
  seasons = new Map<string, Map<number, ClosedSeasonRecord>>();
  lifeBeats = new Map<string, Map<number, ClosedSeasonLifeBeat[]>>();

  async appendClosedSeason(careerId: string, season: number, record: ClosedSeasonRecord) {
    if (!this.seasons.has(careerId)) this.seasons.set(careerId, new Map());
    this.seasons.get(careerId)!.set(season, JSON.parse(JSON.stringify(record)));
  }
  async readSeason(careerId: string, season: number): Promise<ReadSeasonResult | null> {
    const r = this.seasons.get(careerId)?.get(season);
    return r ? { season, summary: r.summary, playerMatches: r.playerMatches, transfers: r.transfers } : null;
  }
  async listSeasons(careerId: string): Promise<number[]> {
    return [...(this.seasons.get(careerId)?.keys() ?? [])].sort((a, b) => a - b);
  }
  async appendLifeBeats(careerId: string, season: number, beats: ClosedSeasonLifeBeat[]) {
    if (!this.lifeBeats.has(careerId)) this.lifeBeats.set(careerId, new Map());
    this.lifeBeats.get(careerId)!.set(season, JSON.parse(JSON.stringify(beats)));
  }
  async readLifeBeats(careerId: string, season: number): Promise<ClosedSeasonLifeBeat[]> {
    return this.lifeBeats.get(careerId)?.get(season) ?? [];
  }
  async deleteCareer(careerId: string): Promise<void> {
    this.seasons.delete(careerId);
    this.lifeBeats.delete(careerId);
  }
}

function makeRecord(season: number, playerId: string): ClosedSeasonRecord {
  return {
    summary: {
      championPerLeague: { NL1: 'club.eredivisie.AJX' },
      awards: [],
      playerStats: { appearances: 34, goals: 12, assists: 7, minutes: 3060, avgRating: 7.1 },
    },
    playerMatches: [{ week: 1, fixtureId: `f.${season}.1`, line: { playerId } }],
    transfers: [{ clubFrom: 'club.a', clubTo: 'club.b', fee: 1000, kind: 'transfer' }],
  };
}

function makeBeats(season: number): ClosedSeasonLifeBeat[] {
  return [
    { beat: season * 10 + 1, payload: { eventId: 'rel.x', systemId: 'relationships', bodyKey: 'rel.x.0' } },
    { beat: season * 10 + 2, payload: { eventId: 'money.y', systemId: 'money', bodyKey: 'money.y.1' } },
  ];
}

describe('deleteCareer purges one career_id only (CD-03 / T-04-03-01)', () => {
  it('removes every table’s rows for the deleted career, leaving the other career intact', async () => {
    const store = new InMemoryHistoryStore();
    await store.appendClosedSeason('seed-A', 1, makeRecord(1, 'p.a'));
    await store.appendLifeBeats('seed-A', 1, makeBeats(1));
    await store.appendClosedSeason('seed-B', 1, makeRecord(1, 'p.b'));
    await store.appendLifeBeats('seed-B', 1, makeBeats(1));

    await store.deleteCareer('seed-A');

    // seed-A purged across season + life-beat tables.
    expect(await store.listSeasons('seed-A')).toEqual([]);
    expect(await store.readSeason('seed-A', 1)).toBeNull();
    expect(await store.readLifeBeats('seed-A', 1)).toEqual([]);

    // seed-B fully intact.
    expect(await store.listSeasons('seed-B')).toEqual([1]);
    expect((await store.readSeason('seed-B', 1))!.playerMatches[0].line).toMatchObject({ playerId: 'p.b' });
    expect(await store.readLifeBeats('seed-B', 1)).toHaveLength(2);
  });
});

describe('SqliteHistoryStore deleteCareer SQL discipline (T-04-03-03)', () => {
  const impl = fs.readFileSync(
    path.resolve(__dirname, '..', '..', 'src', 'persistence', 'sqliteHistoryStore.ts'),
    'utf8',
  );

  it('deletes from ALL FOUR tables, each parameterized by ?-bound career_id', () => {
    for (const table of ['season_summary', 'player_match', 'transfer_event', 'life_beat']) {
      const re = new RegExp(`DELETE FROM ${table}\\s+WHERE career_id = \\?`, 'i');
      expect(re.test(impl)).toBe(true);
    }
    // No interpolated value anywhere in a DELETE statement (injection vector).
    const interpolatedDelete = /`[^`]*\bDELETE\b[^`]*\$\{[^`]*`/i;
    expect(interpolatedDelete.test(impl)).toBe(false);
  });

  it('declares the life_beat table + a (career_id, season) index', () => {
    expect(/CREATE TABLE IF NOT EXISTS life_beat/i.test(impl)).toBe(true);
    expect(/ON life_beat \(career_id, season\)/i.test(impl)).toBe(true);
  });
});
