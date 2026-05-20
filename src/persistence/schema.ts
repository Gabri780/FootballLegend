import { z } from 'zod';
import { subStatsZodObject } from '../domain/attributes/schema';

// INFRA-01 — the schema version the current build writes and migrates UP to.
// Bump alongside a new migration entry in src/persistence/migrations when the
// persisted shape changes (Phase 2+).
export const CURRENT_SCHEMA_VERSION = 1;

// Security V5 (RESEARCH.md L1434) — applied to user-typed player names at the
// character-creation Confirm screen (01-03b) BEFORE the value is committed to
// the store. Exported here so the schema file remains the single source of
// truth for persisted-name validation. Letters, numbers, spaces, apostrophes,
// hyphens and periods only; 1–40 chars; no control characters.
export const RawPlayerName = z
  .string()
  .regex(/^[\p{L}\p{N} '\-.]+$/u)
  .min(1)
  .max(40);

// Deterministic-resume state (INFRA-02). EXACTLY matches the shape returned by
// Rng.snapshot() and consumed by Rng.fromSnapshot() — see src/domain/rng.
// Persisted in the save envelope so a career saved mid-season resumes the exact
// RNG stream position.
export const RngStateV1 = z.object({
  seed: z.number(),
  baseState: z.number(),
});
export type RngStateT = z.infer<typeof RngStateV1>;

export const PlayerV1 = z.object({
  id: z.string(),
  nameKey: z.string().nullable(),
  rawName: z.string().min(1).max(40),
  age: z.literal(17), // D-04 — fixed starting age
  countryId: z.string(),
  positionId: z.enum(['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']), // CD-02
  attributes: z.object({
    pace: z.number().int().min(1).max(99),
    shooting: z.number().int().min(1).max(99),
    passing: z.number().int().min(1).max(99),
    dribbling: z.number().int().min(1).max(99),
    defending: z.number().int().min(1).max(99),
    physical: z.number().int().min(1).max(99),
    // 01-03a tightened from a permissive z.record to the strict 28-key object
    // built from the single SUB_STATS_BY_FACE constant in the domain layer.
    // Persistence depends on domain types (not the reverse).
    subStats: subStatsZodObject(),
  }),
  ovr: z.number().int().min(1).max(99),
  specialty: z.enum(['Finisher', 'Playmaker', 'Speedster', 'Wall', 'Sweeper']), // D-06
  contract: z.object({
    clubId: z.string(),
    yearsRemaining: z.number().int(),
    weeklyWage: z.number().int(),
  }),
});
export type PlayerV1T = z.infer<typeof PlayerV1>;

// Player-draft (in-funnel, pre-commit) state. Persists via Zustand+MMKV directly
// (careerStore slice), NOT through the SaveEnvelope path — it represents an
// incomplete character, so every field is optional.
export const PlayerDraftV1 = z.object({
  countryId: z.string().optional(),
  positionId: z.string().optional(),
  specialty: z.enum(['Finisher', 'Playmaker', 'Speedster', 'Wall', 'Sweeper']).optional(),
  clubId: z.string().optional(),
  rawName: z.string().optional(),
});
export type PlayerDraftV1T = z.infer<typeof PlayerDraftV1>;

// 01-04a expands this. tableState stays z.unknown() so the v1 golden fixture
// keeps validating against the expanded schema (forward-compat anchor).
export const WorldStateV1 = z.object({
  leagueId: z.literal('NL1'),
  clubs: z.array(z.string()),
  tableState: z.unknown(),
});
export type WorldStateV1T = z.infer<typeof WorldStateV1>;

const SaveEnvelopeV1 = z.object({
  schemaVersion: z.literal(1),
  checksum: z.string(),
  payload: z.object({
    rngSeed: z.string(),
    rngState: RngStateV1,
    player: PlayerV1,
    world: WorldStateV1,
    careerLog: z.array(
      z.object({
        kind: z.string(),
        ts: z.object({ season: z.number(), week: z.number() }),
        data: z.unknown(),
      }),
    ),
    currentDate: z.object({ season: z.number().int(), week: z.number().int() }),
  }),
});

export const SaveEnvelope = z.discriminatedUnion('schemaVersion', [SaveEnvelopeV1]);
export type SaveEnvelopeT = z.infer<typeof SaveEnvelope>;
