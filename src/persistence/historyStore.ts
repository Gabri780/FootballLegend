/**
 * The closed-season HISTORY persistence seam (CD-08 / D-35 / D-36).
 *
 * Mirrors `SaveStore`'s minimal-port discipline: an interface ONLY, with no
 * backend logic. The `expo-sqlite` implementation (`SqliteHistoryStore`) lives
 * behind this port; the domain core and the balance-sim harness NEVER import the
 * implementation (SQLite cannot run in pure Node — Pitfall 5). Phase-7 cloud
 * sync slots in behind this same interface as a decorator, exactly like
 * `CloudSyncSaveStore` does over `MmkvSaveStore` — keeping the shape minimal is
 * what enables the swap without touching the season-close caller.
 *
 * Split philosophy (CLAUDE.md): MMKV holds the live in-progress season + small
 * pointers/indexes; SQLite holds the append-only closed-season history. When a
 * season closes (D-36) the app flushes that season's player matches + the season
 * summary to SQLite, then drops them from the MMKV live world so the durable save
 * blob stays well under ~500 KB across decades × 6 leagues.
 */

/** A single closed season's summary row (D-35 — aggregates for ALL leagues). */
export interface ClosedSeasonSummary {
  /** The league champion club id per modeled league id. */
  championPerLeague: Record<string, string>;
  /** The season's award winners (Ballon d'Or, league MVPs, Golden Boot, ranking). */
  awards: unknown[];
  /** The user-player's aggregate stat line for the season. */
  playerStats: {
    appearances: number;
    goals: number;
    assists: number;
    minutes: number;
    avgRating: number;
  };
}

/** A single player match line stored match-by-match (D-35 — player's matches ONLY). */
export interface ClosedSeasonPlayerMatch {
  week: number;
  fixtureId: string;
  /** The serialized MatchResult line (validated by Zod on read). */
  line: unknown;
}

/** A notable transfer event recorded for the season (D-30 headlines source). */
export interface ClosedSeasonTransfer {
  clubFrom: string;
  clubTo: string;
  fee: number;
  kind: string;
}

/** Everything flushed for one closed season. */
export interface ClosedSeasonRecord {
  summary: ClosedSeasonSummary;
  /** The player's own matches for the season, match-by-match (D-35). */
  playerMatches: ClosedSeasonPlayerMatch[];
  /** Notable transfer events for the season (other leagues = aggregate only). */
  transfers: ClosedSeasonTransfer[];
}

/** A read-back closed season (summary + the player's match-by-match history). */
export interface ReadSeasonResult {
  season: number;
  summary: ClosedSeasonSummary;
  playerMatches: ClosedSeasonPlayerMatch[];
  transfers: ClosedSeasonTransfer[];
}

/**
 * The closed-season history port. Append-only: `appendClosedSeason` writes one
 * season's records; there is NO in-place mutation of a stored season (T-02-16).
 * `readSeason` returns the full record for a season, or null when absent. The
 * implementation MUST use parameterized statements only (never string-interpolated
 * SQL — T-02-15) and Zod-validate read rows before returning them.
 */
export interface HistoryStore {
  /** Append one closed season's history (player matches + summary + transfers). */
  appendClosedSeason(
    careerId: string,
    season: number,
    record: ClosedSeasonRecord,
  ): Promise<void>;
  /** Read one closed season's history, or null when that season was never stored. */
  readSeason(careerId: string, season: number): Promise<ReadSeasonResult | null>;
  /** The index read: the list of stored season numbers for a career, ascending. */
  listSeasons(careerId: string): Promise<number[]>;
}
