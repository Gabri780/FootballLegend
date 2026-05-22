import * as SQLite from 'expo-sqlite';
import { z } from 'zod';
import {
  LifeBeatSchema,
  type HistoryStore,
  type ClosedSeasonRecord,
  type ReadSeasonResult,
  type ClosedSeasonSummary,
  type ClosedSeasonPlayerMatch,
  type ClosedSeasonTransfer,
  type ClosedSeasonLifeBeat,
} from './historyStore';
import { PlayerLineV1 } from './schema';

/**
 * The `expo-sqlite` implementation of the closed-season `HistoryStore` port
 * (CD-08 / D-35 / D-36). THIS IS THE ONLY FILE IN THE REPO THAT IMPORTS
 * `expo-sqlite` — the domain core + the balance-sim harness stay SQLite-free
 * (Pitfall 5: importing a native module into pure-Node code crashes the harness
 * and breaks CI). Everything else talks to the `HistoryStore` interface.
 *
 * Tables (append-only — no in-place mutation, T-02-16):
 *   season_summary(career_id, season, champion_per_league_json, awards_json, player_stats_json)
 *   player_match(career_id, season, week, fixture_id, line_json)   -- the player's matches ONLY (D-35)
 *   transfer_event(career_id, season, club_from, club_to, fee, kind)
 *   life_beat(career_id, season, beat, payload_json)   -- 04-03 / PERS-02 (mirrors player_match)
 * Indexed by (career_id, season).
 *
 * SECURITY (T-02-15): EVERY statement is parameterized — values are passed as
 * bind params (`?`), NEVER string-interpolated into the SQL text. Read rows are
 * Zod-validated before being returned to the app (persisted history is untrusted
 * on disk; it crosses back into the app through a validation gate).
 */

// ---------------------------------------------------------------------------
// Zod schemas for the JSON columns (validate untrusted on-disk rows on read).
// ---------------------------------------------------------------------------

const SummarySchema = z.object({
  championPerLeague: z.record(z.string(), z.string()),
  awards: z.array(z.unknown()),
  playerStats: z.object({
    appearances: z.number(),
    goals: z.number(),
    assists: z.number(),
    minutes: z.number(),
    avgRating: z.number(),
  }),
});

const DB_NAME = 'football-legend-history.db';

interface SeasonSummaryRow {
  champion_per_league_json: string;
  awards_json: string;
  player_stats_json: string;
}
interface PlayerMatchRow {
  week: number;
  fixture_id: string;
  line_json: string;
}
interface TransferRow {
  club_from: string;
  club_to: string;
  fee: number;
  kind: string;
}
interface SeasonRow {
  season: number;
}
interface LifeBeatRow {
  beat: number;
  payload_json: string;
}

export class SqliteHistoryStore implements HistoryStore {
  private dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

  /** Open (once) + create the append-only schema. Idempotent. */
  private async db(): Promise<SQLite.SQLiteDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        const database = await SQLite.openDatabaseAsync(DB_NAME);
        await database.execAsync(`
          PRAGMA journal_mode = WAL;
          CREATE TABLE IF NOT EXISTS season_summary (
            career_id TEXT NOT NULL,
            season INTEGER NOT NULL,
            champion_per_league_json TEXT NOT NULL,
            awards_json TEXT NOT NULL,
            player_stats_json TEXT NOT NULL,
            PRIMARY KEY (career_id, season)
          );
          CREATE TABLE IF NOT EXISTS player_match (
            career_id TEXT NOT NULL,
            season INTEGER NOT NULL,
            week INTEGER NOT NULL,
            fixture_id TEXT NOT NULL,
            line_json TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS idx_player_match_career_season
            ON player_match (career_id, season);
          CREATE TABLE IF NOT EXISTS transfer_event (
            career_id TEXT NOT NULL,
            season INTEGER NOT NULL,
            club_from TEXT NOT NULL,
            club_to TEXT NOT NULL,
            fee REAL NOT NULL,
            kind TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS idx_transfer_event_career_season
            ON transfer_event (career_id, season);
          CREATE TABLE IF NOT EXISTS life_beat (
            career_id TEXT NOT NULL,
            season INTEGER NOT NULL,
            beat INTEGER NOT NULL,
            payload_json TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS idx_life_beat_career_season
            ON life_beat (career_id, season);
        `);
        return database;
      })();
    }
    return this.dbPromise;
  }

  async appendClosedSeason(
    careerId: string,
    season: number,
    record: ClosedSeasonRecord,
  ): Promise<void> {
    const database = await this.db();
    // One transaction so a season's history is all-or-nothing (append-only).
    await database.withTransactionAsync(async () => {
      // Parameterized — values are bind params, never interpolated (T-02-15).
      await database.runAsync(
        `INSERT OR REPLACE INTO season_summary
           (career_id, season, champion_per_league_json, awards_json, player_stats_json)
         VALUES (?, ?, ?, ?, ?)`,
        careerId,
        season,
        JSON.stringify(record.summary.championPerLeague),
        JSON.stringify(record.summary.awards),
        JSON.stringify(record.summary.playerStats),
      );
      for (const m of record.playerMatches) {
        await database.runAsync(
          `INSERT INTO player_match (career_id, season, week, fixture_id, line_json)
           VALUES (?, ?, ?, ?, ?)`,
          careerId,
          season,
          m.week,
          m.fixtureId,
          JSON.stringify(m.line),
        );
      }
      for (const t of record.transfers) {
        await database.runAsync(
          `INSERT INTO transfer_event (career_id, season, club_from, club_to, fee, kind)
           VALUES (?, ?, ?, ?, ?, ?)`,
          careerId,
          season,
          t.clubFrom,
          t.clubTo,
          t.fee,
          t.kind,
        );
      }
    });
  }

  async readSeason(careerId: string, season: number): Promise<ReadSeasonResult | null> {
    const database = await this.db();
    const summaryRow = await database.getFirstAsync<SeasonSummaryRow>(
      `SELECT champion_per_league_json, awards_json, player_stats_json
         FROM season_summary WHERE career_id = ? AND season = ?`,
      careerId,
      season,
    );
    if (!summaryRow) return null;

    // Validate the untrusted on-disk JSON before handing it back to the app.
    const summary: ClosedSeasonSummary = SummarySchema.parse({
      championPerLeague: JSON.parse(summaryRow.champion_per_league_json),
      awards: JSON.parse(summaryRow.awards_json),
      playerStats: JSON.parse(summaryRow.player_stats_json),
    });

    const matchRows = await database.getAllAsync<PlayerMatchRow>(
      `SELECT week, fixture_id, line_json
         FROM player_match WHERE career_id = ? AND season = ?
         ORDER BY week ASC`,
      careerId,
      season,
    );
    const playerMatches: ClosedSeasonPlayerMatch[] = matchRows.map((r) => ({
      week: r.week,
      fixtureId: r.fixture_id,
      // Validate the untrusted on-disk player line on read (T-05-01) — mirrors
      // the SummarySchema.parse / LifeBeatSchema.parse gates above. A tampered
      // or shape-broken row throws here rather than flowing into the app.
      line: PlayerLineV1.parse(JSON.parse(r.line_json)),
    }));

    const transferRows = await database.getAllAsync<TransferRow>(
      `SELECT club_from, club_to, fee, kind
         FROM transfer_event WHERE career_id = ? AND season = ?`,
      careerId,
      season,
    );
    const transfers: ClosedSeasonTransfer[] = transferRows.map((r) => ({
      clubFrom: r.club_from,
      clubTo: r.club_to,
      fee: r.fee,
      kind: r.kind,
    }));

    return { season, summary, playerMatches, transfers };
  }

  async listSeasons(careerId: string): Promise<number[]> {
    const database = await this.db();
    const rows = await database.getAllAsync<SeasonRow>(
      `SELECT season FROM season_summary WHERE career_id = ? ORDER BY season ASC`,
      careerId,
    );
    return rows.map((r) => r.season);
  }

  // -------------------------------------------------------------------------
  // 04-03 (PERS-02) — life-beat persistence (mirrors player_match exactly).
  // -------------------------------------------------------------------------

  async appendLifeBeats(
    careerId: string,
    season: number,
    beats: ClosedSeasonLifeBeat[],
  ): Promise<void> {
    if (beats.length === 0) return;
    const database = await this.db();
    await database.withTransactionAsync(async () => {
      for (const b of beats) {
        // Parameterized — bind params, never interpolation (T-04-03-03).
        await database.runAsync(
          `INSERT INTO life_beat (career_id, season, beat, payload_json)
           VALUES (?, ?, ?, ?)`,
          careerId,
          season,
          b.beat,
          JSON.stringify(b.payload),
        );
      }
    });
  }

  async readLifeBeats(careerId: string, season: number): Promise<ClosedSeasonLifeBeat[]> {
    const database = await this.db();
    const rows = await database.getAllAsync<LifeBeatRow>(
      `SELECT beat, payload_json
         FROM life_beat WHERE career_id = ? AND season = ?
         ORDER BY beat ASC`,
      careerId,
      season,
    );
    // Validate each untrusted on-disk payload before returning (fail closed).
    return rows.map((r) => ({
      beat: r.beat,
      payload: LifeBeatSchema.parse(JSON.parse(r.payload_json)),
    }));
  }

  // -------------------------------------------------------------------------
  // 04-03 (CD-03) — the single sanctioned career-lifecycle method. Purges every
  // table's rows for one career_id in ONE transaction, all ?-bound (T-04-03-03).
  // -------------------------------------------------------------------------

  async deleteCareer(careerId: string): Promise<void> {
    const database = await this.db();
    await database.withTransactionAsync(async () => {
      await database.runAsync(`DELETE FROM season_summary WHERE career_id = ?`, careerId);
      await database.runAsync(`DELETE FROM player_match WHERE career_id = ?`, careerId);
      await database.runAsync(`DELETE FROM transfer_event WHERE career_id = ?`, careerId);
      await database.runAsync(`DELETE FROM life_beat WHERE career_id = ?`, careerId);
    });
  }
}
