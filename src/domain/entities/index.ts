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

export type LeagueTable = { rows: LeagueTableRow[] };

export type { Face, Position, SubStatKey } from '../attributes/schema';
export type { Faces } from '../attributes/ovr';
export type { Specialty } from '../creation/specialty';

/**
 * Live, in-memory world state the domain ticks operate on. The `calendar` is a
 * Calendar CLASS instance (with `advance()`/`fixturesThisMatchday()`), distinct
 * from the SERIALIZED `WorldStatePersisted.calendar` plain object. 01-04b's
 * command layer is responsible for (de)serializing between the two at save/load.
 */
export interface WorldState {
  leagueId: 'NL1';
  clubs: string[];
  squads: Record<string, NpcPlayer[]>;
  calendar: import('../time/calendar').Calendar;
  table: LeagueTable;
  matchHistory: MatchResult[];
}
