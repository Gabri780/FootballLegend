import type { z } from 'zod';
import type {
  PlayerV1,
  PlayerDraftV1,
  WorldStateV1,
  RngStateV1,
  NpcPlayerV1,
  FixtureV1,
  PlayerLineV1,
  MatchResultV1,
  LeagueTableRowV1,
  RowClubV2,
  TransferOfferV2,
  NamedStarV2,
  AwardV2,
} from '../../persistence/schema';

/**
 * Domain entity types. Per PATTERNS.md L300, these are inferred FROM the
 * persistence Zod schema (single source of truth) — the domain layer imports
 * types from persistence, never the reverse.
 */
export type Player = z.infer<typeof PlayerV1>;
export type PlayerDraft = z.infer<typeof PlayerDraftV1>;
export type WorldStatePersisted = z.infer<typeof WorldStateV1>;
export type RngState = z.infer<typeof RngStateV1>;

export type NpcPlayer = z.infer<typeof NpcPlayerV1>;
export type Fixture = z.infer<typeof FixtureV1>;
export type PlayerLine = z.infer<typeof PlayerLineV1>;
export type MatchResult = z.infer<typeof MatchResultV1>;
export type LeagueTableRow = z.infer<typeof LeagueTableRowV1>;
export type RowClub = z.infer<typeof RowClubV2>;
export type TransferOffer = z.infer<typeof TransferOfferV2>;
export type NamedStar = z.infer<typeof NamedStarV2>;
export type Award = z.infer<typeof AwardV2>;

export type LeagueTable = { rows: LeagueTableRow[] };

export type { Face, Position, SubStatKey } from '../attributes/schema';
export type { Faces } from '../attributes/ovr';
export type { Specialty } from '../creation/specialty';

/**
 * A single fully-modeled league's LIVE state (one of the 6 in WorldState.leagues).
 * The `calendar` is a Calendar CLASS instance (with `advance()`/
 * `fixturesThisMatchday()`), distinct from the SERIALIZED plain object the save
 * envelope holds. The store layer (de)serializes between the two.
 *
 * `clubs` is the per-league club pool the 02-03 domestic cup draws its knockout
 * entrants from (D-13/WORLD-01 precondition).
 */
export interface LeagueState {
  leagueId: string;
  clubs: string[];
  squads: Record<string, NpcPlayer[]>;
  calendar: import('../time/calendar').Calendar;
  table: LeagueTable;
}

/**
 * Live, in-memory MULTI-LEAGUE world state the domain ticks operate on (02-01,
 * WORLD-01 / RESEARCH Pattern 1). Generalized from the Phase-1 single-league
 * shape: 6 modeled leagues keyed by id, a rest-of-world pool (tier/overall only,
 * D-14), and the placeholder world scaffolds (competitions/namedStars/
 * clubOveralls) the later Phase-2 slices populate. `matchHistory` holds only
 * player-relevant matches (D-35).
 */
export interface WorldState {
  leagues: Record<string, LeagueState>;
  row: { clubs: RowClub[] };
  competitions: Record<string, unknown>;
  /** 02-04 — the persistent ~120 named-star roster (D-31). */
  namedStars: NamedStar[];
  clubOveralls: Record<string, number>;
  /** 02-04 — append-only award log; the gala filters by season. */
  seasonAwards: Award[];
  matchHistory: MatchResult[];
}
