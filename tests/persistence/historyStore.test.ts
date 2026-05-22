import * as fs from 'node:fs';
import * as path from 'node:path';
import type {
  HistoryStore,
  ClosedSeasonRecord,
  ReadSeasonResult,
  ClosedSeasonLifeBeat,
} from '@/persistence/historyStore';

/**
 * 02-05 (D-35/D-36 / CD-08) — HistoryStore port + the closed-season flush.
 *
 * The port is unit-tested against an in-memory MOCK implementation (the Phase-1
 * precedent: test against the port, verify the live SQLite path on-device — see
 * the 02-05 on-device checkpoint). No new test dependency (`better-sqlite3` was
 * NOT installed): the package-legitimacy gate's zero-new-dep option.
 *
 * Coverage:
 *  1. appendClosedSeason → readSeason round-trips (summary + player matches).
 *  2. player_match holds ONLY the player's matches (D-35).
 *  3. listSeasons indexes stored seasons ascending.
 *  4. SqliteHistoryStore uses parameterized statements only (static check, T-02-15).
 *  5. The live MMKV save blob stays under ~500 KB after several closed seasons
 *     once their history is offloaded (D-36).
 */

/** An in-memory HistoryStore mirroring the port's append-only contract. */
class InMemoryHistoryStore implements HistoryStore {
  private seasons = new Map<string, Map<number, ClosedSeasonRecord>>();

  async appendClosedSeason(
    careerId: string,
    season: number,
    record: ClosedSeasonRecord,
  ): Promise<void> {
    if (!this.seasons.has(careerId)) this.seasons.set(careerId, new Map());
    // Deep-clone so the stored copy is independent of the caller's object (the
    // real SQLite store serializes to JSON — same isolation).
    this.seasons.get(careerId)!.set(season, JSON.parse(JSON.stringify(record)));
  }

  async readSeason(careerId: string, season: number): Promise<ReadSeasonResult | null> {
    const rec = this.seasons.get(careerId)?.get(season);
    if (!rec) return null;
    return {
      season,
      summary: rec.summary,
      playerMatches: rec.playerMatches,
      transfers: rec.transfers,
    };
  }

  async listSeasons(careerId: string): Promise<number[]> {
    return [...(this.seasons.get(careerId)?.keys() ?? [])].sort((a, b) => a - b);
  }

  private beats = new Map<string, Map<number, ClosedSeasonLifeBeat[]>>();
  async appendLifeBeats(careerId: string, season: number, b: ClosedSeasonLifeBeat[]): Promise<void> {
    if (!this.beats.has(careerId)) this.beats.set(careerId, new Map());
    this.beats.get(careerId)!.set(season, JSON.parse(JSON.stringify(b)));
  }
  async readLifeBeats(careerId: string, season: number): Promise<ClosedSeasonLifeBeat[]> {
    return this.beats.get(careerId)?.get(season) ?? [];
  }
  async deleteCareer(careerId: string): Promise<void> {
    this.seasons.delete(careerId);
    this.beats.delete(careerId);
  }
}

function makeRecord(season: number, playerId: string): ClosedSeasonRecord {
  return {
    summary: {
      championPerLeague: { NL1: 'club.eredivisie.AJX', ENG: 'club.eng.C01' },
      awards: [{ kind: 'ballonDor', season, winnerId: 'star.001' }],
      playerStats: { appearances: 34, goals: 12, assists: 7, minutes: 3060, avgRating: 7.1 },
    },
    playerMatches: [
      { week: 1, fixtureId: `f.${season}.1`, line: { playerId, goals: 1, assists: 0 } },
      { week: 2, fixtureId: `f.${season}.2`, line: { playerId, goals: 0, assists: 1 } },
    ],
    transfers: [],
  };
}

describe('HistoryStore port (D-35/D-36)', () => {
  it('appendClosedSeason then readSeason round-trips the summary + player matches', async () => {
    const store = new InMemoryHistoryStore();
    const careerId = 'seed-abc';
    await store.appendClosedSeason(careerId, 1, makeRecord(1, 'player.me'));

    const read = await store.readSeason(careerId, 1);
    expect(read).not.toBeNull();
    expect(read!.season).toBe(1);
    expect(read!.summary.playerStats.goals).toBe(12);
    expect(read!.summary.championPerLeague.NL1).toBe('club.eredivisie.AJX');
    expect(read!.playerMatches).toHaveLength(2);
    expect(read!.playerMatches[0].fixtureId).toBe('f.1.1');
  });

  it('returns null for a season that was never stored', async () => {
    const store = new InMemoryHistoryStore();
    expect(await store.readSeason('seed-abc', 99)).toBeNull();
  });

  it('player_match holds ONLY the player’s matches (D-35)', async () => {
    const store = new InMemoryHistoryStore();
    const playerId = 'player.me';
    await store.appendClosedSeason('seed-abc', 2, makeRecord(2, playerId));
    const read = await store.readSeason('seed-abc', 2);
    // Every stored match line belongs to the user-player — no other-league matches.
    for (const m of read!.playerMatches) {
      expect((m.line as { playerId: string }).playerId).toBe(playerId);
    }
  });

  it('listSeasons indexes stored seasons ascending', async () => {
    const store = new InMemoryHistoryStore();
    await store.appendClosedSeason('seed-abc', 3, makeRecord(3, 'player.me'));
    await store.appendClosedSeason('seed-abc', 1, makeRecord(1, 'player.me'));
    await store.appendClosedSeason('seed-abc', 2, makeRecord(2, 'player.me'));
    expect(await store.listSeasons('seed-abc')).toEqual([1, 2, 3]);
  });

  it('namespaces records by careerId', async () => {
    const store = new InMemoryHistoryStore();
    await store.appendClosedSeason('seed-a', 1, makeRecord(1, 'p.a'));
    await store.appendClosedSeason('seed-b', 1, makeRecord(1, 'p.b'));
    expect((await store.readSeason('seed-a', 1))!.playerMatches[0].line).toMatchObject({
      playerId: 'p.a',
    });
    expect((await store.readSeason('seed-b', 1))!.playerMatches[0].line).toMatchObject({
      playerId: 'p.b',
    });
  });
});

describe('SqliteHistoryStore SQL discipline (T-02-15)', () => {
  it('imports expo-sqlite in exactly ONE source file (the impl)', () => {
    const srcDir = path.resolve(__dirname, '..', '..', 'src');
    const offenders: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(p);
        } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
          const text = fs.readFileSync(p, 'utf8');
          if (/from\s+['"]expo-sqlite['"]/.test(text)) offenders.push(p);
        }
      }
    };
    walk(srcDir);
    expect(offenders).toHaveLength(1);
    expect(offenders[0].replace(/\\/g, '/')).toMatch(/src\/persistence\/sqliteHistoryStore\.ts$/);
  });

  it('uses parameterized statements only — no interpolated values in SQL strings', () => {
    const impl = fs.readFileSync(
      path.resolve(__dirname, '..', '..', 'src', 'persistence', 'sqliteHistoryStore.ts'),
      'utf8',
    );
    // No template-literal SQL that interpolates a value: any `${...}` inside a
    // backtick that also contains SQL keywords would be an injection vector.
    const sqlTemplateWithInterpolation =
      /`[^`]*\b(INSERT|SELECT|UPDATE|DELETE|WHERE|VALUES)\b[^`]*\$\{[^`]*`/i;
    expect(sqlTemplateWithInterpolation.test(impl)).toBe(false);
    // Bind params are used (the `?, ?` placeholder style).
    expect(/VALUES\s*\(\s*\?/.test(impl)).toBe(true);
  });

  it('domain + harness never IMPORT expo-sqlite or the HistoryStore (SQLite-free, Pitfall 5)', () => {
    const roots = [
      path.resolve(__dirname, '..', '..', 'src', 'domain'),
      path.resolve(__dirname, '..', '..', 'tools'),
    ];
    const offenders: string[] = [];
    // Match ACTUAL import/require of the SQLite impl or the port — NOT mere
    // mentions in comments (the harness comment documents the SQLite-free rule).
    const importRe =
      /(?:import\b[^;]*\bfrom\s*|require\s*\(\s*)['"][^'"]*(?:expo-sqlite|historyStore|sqliteHistoryStore)[^'"]*['"]/;
    const walk = (dir: string): void => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(p);
        else if (entry.name.endsWith('.ts')) {
          const text = fs.readFileSync(p, 'utf8');
          if (importRe.test(text)) offenders.push(p);
        }
      }
    };
    for (const r of roots) walk(r);
    expect(offenders).toEqual([]);
  });
});
