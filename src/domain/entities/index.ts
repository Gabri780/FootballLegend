import type { z } from 'zod';
import type {
  PlayerV1,
  PlayerDraftV1,
  WorldStateV1,
  RngStateV1,
} from '../../persistence/schema';

/**
 * Domain entity types. Per PATTERNS.md L300, these are inferred FROM the
 * persistence Zod schema (single source of truth) — the domain layer imports
 * types from persistence, never the reverse.
 */
export type Player = z.infer<typeof PlayerV1>;
export type PlayerDraft = z.infer<typeof PlayerDraftV1>;
export type WorldState = z.infer<typeof WorldStateV1>;
export type RngState = z.infer<typeof RngStateV1>;

export type { Face, Position, SubStatKey } from '../attributes/schema';
export type { Faces } from '../attributes/ovr';
export type { Specialty } from '../creation/specialty';
