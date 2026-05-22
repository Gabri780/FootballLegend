import { z } from 'zod';
import { subStatsZodObject } from '../domain/attributes/schema';

// INFRA-01 — the schema version the current build writes and migrates UP to.
// Bump alongside a new migration entry in src/persistence/migrations when the
// persisted shape changes (Phase 2+).
//
// Phase 2 (02-01) bumped this 1 -> 2: the v1 single-league world is wrapped into
// a multi-league `leagues` record (see WorldStateV2 + migration 002_world_v2).
//
// Phase 3 (03-01) bumps this 2 -> 3: the four life systems (relationships, money,
// image, health) add a net-new top-level `life` payload key (LifeStateV3). The
// v2->v3 migration stamps a complete empty life block (see migration 003_life_v3).
//
// 04-03 GOLDEN-CORPUS MAINTENANCE RULE (CD-02 / PERS-01 SC1 — MANDATORY):
// Every bump of CURRENT_SCHEMA_VERSION MUST, before merge, add a frozen OLD-version
// envelope fixture at `src/persistence/migrations/__fixtures__/v{N}-save.json` for
// the version being superseded. `tests/persistence/crossVersionGolden.test.ts`
// feeds the whole corpus through the live `hydrate()` on every PR and asserts
// coverage of every version 1..CURRENT — so a forgotten fixture FAILS CI rather
// than silently letting an old save become unloadable after the bump.
export const CURRENT_SCHEMA_VERSION = 3;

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
  // 02-02 (CAR-07) — the contract carries all five real player levers + the two
  // modeled-but-not-haggled slots (D-06/D-07). signingBonus / releaseClause /
  // performanceClauses are ADDITIVE with defaults, so every Phase-1 and 02-01
  // fixture (whose contract has only clubId/yearsRemaining/weeklyWage) STILL
  // validates with NO new schemaVersion — this stays v2.
  //   - signingBonus: one-off € paid on signing (modeled + shown, D-06).
  //   - releaseClause: the €-amount an AI club can trigger to UNBLOCK a move
  //     (D-08); null = no clause (the current club can block).
  //   - performanceClauses: goals/assists/title/Ballon-d'Or bonus slots (D-07);
  //     the 'title' trigger is fed by the season summary's league + domestic-cup
  //     champions (resolved in 02-03/02-04) — NOT a separate titles store here.
  contract: z.object({
    clubId: z.string(),
    yearsRemaining: z.number().int(),
    weeklyWage: z.number().int(),
    signingBonus: z.number().int().default(0),
    releaseClause: z.number().int().nullable().default(null),
    performanceClauses: z
      .array(
        z.object({
          trigger: z.enum(['goals', 'assists', 'title', 'ballonDor']),
          threshold: z.number().int(),
          amount: z.number().int(),
        }),
      )
      .default([]),
  }),
  // 02-02 (CAR-08 / D-09) — the player's agent quality in [0,1]. A better agent
  // raises wage/bonus terms and attracts more interested clubs, taking a
  // commission. Additive with a 0.5 default so prior fixtures validate.
  agentQuality: z.number().min(0).max(1).default(0.5),
  // 02-04 (WORLD-05 / D-32 / D-33 / CD-06) — the per-player INDIVIDUAL peak age and
  // retirement age, derived deterministically at creation from position + a small
  // seeded jitter. The EOS aging delta reads `peakAge` so a GK (peak ~32) declines
  // slower than a winger (peak ~27). Additive with sensible defaults (28 / 35) so
  // EVERY Phase-1, 02-01, 02-02 and 02-03 fixture (which carry neither field) STILL
  // validates with NO new schemaVersion — this stays v2. The player does NOT retire
  // in Phase 2 (D-34); retiresAtAge is carried for parity with NPCs/stars + Phase 6.
  peakAge: z.number().int().min(24).max(35).default(28),
  retiresAtAge: z.number().int().min(30).max(45).default(35),
  // D-19 (02-01) — the player's accrued season minutes, derived by tickSeason
  // from their squad role (computeSquadRole). Additive with a 0 default so every
  // Phase-1 fixture (which has no minutesPlayed) still validates with NO
  // migration, and the v1->v2 migration stamps it to 0 on the migrated player.
  // This is the single minutes signal loans (02-02 / D-04) and call-ups
  // (02-03 / CAR-09) consume. NOT extended into the contract object here —
  // 02-02 owns the CAR-07 contract levers.
  minutesPlayed: z.number().int().default(0),
  // 02-GAP (SC3 / WORLD-04 / CR-02) — the player's Ballon d'Or recency ledger,
  // mirroring NamedStarV2's three fields so the player is subject to the SAME
  // >3-consecutive rotation penalty as NPC stars. Before this, tickSeason built
  // the player's award candidate with hardcoded zeros, so a player could win the
  // Ballon d'Or every season with no recency penalty (SC3 violated for the player).
  // Additive with 0 defaults so every prior v2 fixture validates with NO
  // schemaVersion bump — this stays v2 (same pattern as agentQuality/peakAge).
  ballonDorWins: z.number().int().min(0).default(0),
  lastBallonDorSeason: z.number().int().min(0).default(0),
  consecutiveBallonDor: z.number().int().min(0).default(0),
});
export type PlayerV1T = z.infer<typeof PlayerV1>;

/**
 * 02-02 (CAR-06/CAR-07) — a single transfer-window offer. Generated
 * deterministically by `generateOffers` from `rng.transfer` and stored on the
 * career store's transfer inbox (D-01). `kind:'loan'` is a first-class offer
 * type for low-minutes / young players (D-04). Fees/clauses are € integers;
 * `fee` is in raw € (display layer divides to €M), `wage` in €/week (D-37).
 * Mirrors the contract's modeled-clause slots so accepting an offer writes
 * straight into the validated contract.
 */
export const TransferOfferV2 = z.object({
  id: z.string(),
  clubId: z.string(),
  leagueId: z.string(),
  kind: z.enum(['transfer', 'loan']),
  fee: z.number().int(),
  wage: z.number().int(),
  length: z.number().int(),
  signingBonus: z.number().int(),
  releaseClause: z.number().int().nullable(),
  performanceClauses: z.array(
    z.object({
      trigger: z.enum(['goals', 'assists', 'title', 'ballonDor']),
      threshold: z.number().int(),
      amount: z.number().int(),
    }),
  ),
  /** True when this offer is unblocked by the player's release clause (D-08). */
  clauseTriggered: z.boolean().default(false),
});
export type TransferOfferV2T = z.infer<typeof TransferOfferV2>;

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

// NPC players mirror PlayerV1's 28-sub-stat shape (reuse subStatsZodObject from
// 01-03a). NPCs carry no nameKey/specialty funnel state — they exist only to feed
// the match resolver's attack/defense aggregates and the EOS aging curve.
export const NpcPlayerV1 = z.object({
  id: z.string(),
  clubId: z.string(),
  positionId: z.enum(['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']),
  age: z.number().int().min(15).max(40),
  attributes: z.object({
    pace: z.number().int().min(1).max(99),
    shooting: z.number().int().min(1).max(99),
    passing: z.number().int().min(1).max(99),
    dribbling: z.number().int().min(1).max(99),
    defending: z.number().int().min(1).max(99),
    physical: z.number().int().min(1).max(99),
    subStats: subStatsZodObject(),
  }),
  ovr: z.number().int().min(1).max(99),
  contract: z.object({
    clubId: z.string(),
    yearsRemaining: z.number().int(),
  }),
  // 02-04 (WORLD-05 / D-33 / CD-06) — per-NPC individual peak + retirement age.
  // Additive with defaults so every prior NPC fixture (Phase-1 / 02-01..02-03)
  // still validates with NO migration. `retiresAtAge` is the threshold
  // backfillNewgens reads to retire an NPC and academy-replace it (CD-02).
  peakAge: z.number().int().min(24).max(35).default(28),
  retiresAtAge: z.number().int().min(30).max(45).default(35),
});
export type NpcPlayerV1T = z.infer<typeof NpcPlayerV1>;

// ---------------------------------------------------------------------------
// 02-04 (WORLD-04 / WORLD-05 / D-31 / CD-01) — the persistent named-star roster.
//
// ~120 NPC stars the player can follow across decades: they age on per-position
// peak curves (D-33), transfer, win awards (recency-penalty rotation), and retire
// (replaced by newgens). A NamedStar mirrors NpcPlayer's match-relevant shape +
// the award ledger fields the rotation needs. Additive — `namedStars` was a
// `z.array(z.unknown())` placeholder in 02-01, so a prior `[]` still validates and
// this stays schema v2.
// ---------------------------------------------------------------------------
export const NamedStarV2 = z.object({
  id: z.string(),
  clubId: z.string(),
  leagueId: z.string(),
  countryId: z.string(),
  positionId: z.enum(['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']),
  attributes: z.object({
    pace: z.number().int().min(1).max(99),
    shooting: z.number().int().min(1).max(99),
    passing: z.number().int().min(1).max(99),
    dribbling: z.number().int().min(1).max(99),
    defending: z.number().int().min(1).max(99),
    physical: z.number().int().min(1).max(99),
    subStats: subStatsZodObject(),
  }),
  ovr: z.number().int().min(1).max(99),
  age: z.number().int().min(15).max(45),
  peakAge: z.number().int().min(24).max(35),
  retiresAtAge: z.number().int().min(30).max(45),
  /** Lifetime Ballon d'Or wins (palmarès + the recency-penalty input). */
  ballonDorWins: z.number().int().min(0).default(0),
  /** The season of this star's most recent Ballon d'Or (0 = never). The rotation
   *  recency penalty is scaled by how recent + how many consecutive wins. */
  lastBallonDorSeason: z.number().int().min(0).default(0),
  /** Count of CONSECUTIVE Ballon d'Or seasons (drives the >3 rotation cap). */
  consecutiveBallonDor: z.number().int().min(0).default(0),
});
export type NamedStarV2T = z.infer<typeof NamedStarV2>;

// 02-04 (WORLD-04) — a single end-of-season award. The four WORLD-04 awards
// (D-28): Ballon d'Or (global), per-league MVP, Golden Boot (top scorer), and a
// FIFA-style national-team ranking. `leagueId` is set for leagueMvp/goldenBoot;
// `value` carries the score / goal count / ranking points for display.
export const AwardV2 = z.object({
  kind: z.enum(['ballonDor', 'leagueMvp', 'goldenBoot', 'nationalRanking']),
  season: z.number().int(),
  winnerId: z.string(),
  leagueId: z.string().optional(),
  value: z.number().optional(),
});
export type AwardV2T = z.infer<typeof AwardV2>;

// A single fixture in the double-round-robin calendar.
export const FixtureV1 = z.object({
  id: z.string(),
  season: z.number().int(),
  week: z.number().int(),
  homeId: z.string(),
  awayId: z.string(),
});
export type FixtureV1T = z.infer<typeof FixtureV1>;

// The per-player line for a single match (null when the user-player is not in
// either squad — most matches in the league).
export const PlayerLineV1 = z.object({
  playerId: z.string(),
  clubId: z.string(),
  minutes: z.number().int(),
  goals: z.number().int(),
  assists: z.number().int(),
  rating: z.number(),
});
export type PlayerLineV1T = z.infer<typeof PlayerLineV1>;

export const MatchResultV1 = z.object({
  fixtureId: z.string(),
  season: z.number().int(),
  week: z.number().int(),
  homeId: z.string(),
  awayId: z.string(),
  homeGoals: z.number().int(),
  awayGoals: z.number().int(),
  playerLine: PlayerLineV1.nullable(),
});
export type MatchResultV1T = z.infer<typeof MatchResultV1>;

export const LeagueTableRowV1 = z.object({
  clubId: z.string(),
  played: z.number().int(),
  won: z.number().int(),
  drawn: z.number().int(),
  lost: z.number().int(),
  goalsFor: z.number().int(),
  goalsAgainst: z.number().int(),
  points: z.number().int(),
});
export type LeagueTableRowV1T = z.infer<typeof LeagueTableRowV1>;

// 01-04a expands WorldStateV1 from 01-01a's `tableState: z.unknown()` stub to the
// full season state. ALL new fields are `.optional()` AND `tableState` is RETAINED
// as `z.unknown().optional()` so 01-01a's `golden-career-v1.json` fixture (whose
// world carries `tableState:{}` and none of the new fields) STILL validates against
// this expanded schema with NO migration. The change is additive + forward-only.
//
// Phase-2 migration handoff: a future Phase 2 v1->v2 migration will DEPRECATE
// `tableState` and make squads/calendar/table/matchHistory REQUIRED.
//
// Save-size note (D-15): 18 clubs x 25 NPCs x 28 sub-stats ~= 12,600 numbers
// ~= ~50 KB serialized — within MMKV comfort. If a full-season save exceeds
// ~500 KB, 01-04b's SUMMARY flags it for the Phase 2 SQLite split.
export const WorldStateV1 = z.object({
  leagueId: z.literal('NL1'),
  clubs: z.array(z.string()),
  squads: z.record(z.string(), z.array(NpcPlayerV1)).optional(),
  calendar: z
    .object({
      season: z.number().int(),
      week: z.number().int(),
      fixtures: z.array(FixtureV1),
    })
    .optional(),
  table: z.object({ rows: z.array(LeagueTableRowV1) }).optional(),
  matchHistory: z.array(MatchResultV1).optional(),
  // RETAINED through Phase 1 for backward-compat with golden-career-v1.json.
  tableState: z.unknown().optional(),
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

// ---------------------------------------------------------------------------
// Schema v2 (02-01) — multi-league world (WORLD-01 / D-10..D-14).
//
// The v1 single-league `WorldStateV1` (leagueId: z.literal('NL1')) generalizes to
// a `leagues` record. The four previously-optional fields (squads/calendar/table/
// matchHistory) become REQUIRED per-league, and `tableState` is DROPPED. A flat
// ROW pool (clubs with tier/overall only — NO calendar/table/squads, D-14) and
// placeholder competitions/namedStars/clubOveralls scaffolds round out the world.
// ---------------------------------------------------------------------------

/** A single fully-modeled league's persisted season state (squads/calendar/table required). */
export const LeagueStateV2 = z.object({
  leagueId: z.string(),
  clubs: z.array(z.string()),
  squads: z.record(z.string(), z.array(NpcPlayerV1)),
  calendar: z.object({
    season: z.number().int(),
    week: z.number().int(),
    fixtures: z.array(FixtureV1),
  }),
  table: z.object({ rows: z.array(LeagueTableRowV1) }),
});
export type LeagueStateV2T = z.infer<typeof LeagueStateV2>;

/** A rest-of-world club — tier/overall only, NO table/calendar/squads (D-14). */
export const RowClubV2 = z.object({
  id: z.string(),
  tier: z.number().int().min(1).max(5),
  overall: z.number().int().min(1).max(99),
});
export type RowClubV2T = z.infer<typeof RowClubV2>;

/** The rest-of-world pool: a flat list of tier/overall-only clubs (D-14). */
export const RowStateV2 = z.object({
  clubs: z.array(RowClubV2),
});
export type RowStateV2T = z.infer<typeof RowStateV2>;

// ---------------------------------------------------------------------------
// 02-03 (WORLD-03 / WORLD-01 / D-15 / D-23 / D-13) — competition bracket schema.
//
// The continental + national tournament brackets AND the per-league domestic
// cups store the FULL bracket tree (rounds → ties → results → advancing team)
// per RESEARCH Pattern 3, so Phase 5 can hang live KO presentation on the same
// stored structure. All additive — the prior `competitions: {}` placeholder
// still validates because every field has a default, so this stays schema v2.
// ---------------------------------------------------------------------------

/** A single resolved tie within a knockout round (one team advances). */
export const BracketTieV2 = z.object({
  homeId: z.string(),
  awayId: z.string(),
  homeGoals: z.number().int(),
  awayGoals: z.number().int(),
  advancerId: z.string(),
});
export type BracketTieV2T = z.infer<typeof BracketTieV2>;

/** One knockout round (R16 / QF / SF / F) — a labelled list of ties. */
export const BracketRoundV2 = z.object({
  /** Round label: 'R16' | 'QF' | 'SF' | 'F' (or 'KO' for a generic single-elim). */
  round: z.string(),
  ties: z.array(BracketTieV2),
});
export type BracketRoundV2T = z.infer<typeof BracketRoundV2>;

/** A group-stage group: its team ids + the resolved standings (points-ordered). */
export const TournamentGroupV2 = z.object({
  groupId: z.string(),
  teamIds: z.array(z.string()),
  standings: z.array(
    z.object({
      teamId: z.string(),
      played: z.number().int(),
      won: z.number().int(),
      drawn: z.number().int(),
      lost: z.number().int(),
      goalsFor: z.number().int(),
      goalsAgainst: z.number().int(),
      points: z.number().int(),
    }),
  ),
});
export type TournamentGroupV2T = z.infer<typeof TournamentGroupV2>;

/**
 * A fully-resolved competition: its kind, the season it belongs to, the optional
 * league id (set for a domestic cup), the group stage (empty for a straight
 * single-elimination domestic cup), the knockout rounds (the bracket TREE), and
 * the champion. Phase 5 walks `groups` + `knockout` for live presentation.
 */
export const TournamentV2 = z.object({
  kind: z.enum(['worldCup', 'euros', 'copa', 'continental', 'domesticCup']),
  season: z.number().int(),
  leagueId: z.string().optional(),
  groups: z.array(TournamentGroupV2).default([]),
  knockout: z.array(BracketRoundV2).default([]),
  champion: z.string(),
});
export type TournamentV2T = z.infer<typeof TournamentV2>;

/**
 * Competition state stored on the world. Each value is a resolved Tournament
 * (or unknown for forward-compat), keyed by a stable competition id (e.g.
 * `worldCup.s4`, `continental.s2`, `domesticCup.NL1.s3`). The prior placeholder
 * was `z.record(z.string(), z.unknown())`; this loosens to accept the typed
 * Tournament while still validating an empty `{}` from a 02-01/02-02 save.
 */
export const CompetitionStateV2 = z.record(z.string(), z.unknown());
export type CompetitionStateV2T = z.infer<typeof CompetitionStateV2>;

export const WorldStateV2 = z.object({
  leagues: z.record(z.string(), LeagueStateV2),
  row: RowStateV2,
  competitions: CompetitionStateV2,
  // 02-04 — the persistent ~120-star roster (D-31). Loosened from the 02-01
  // `z.array(z.unknown())` placeholder to the typed NamedStarV2; a prior `[]`
  // still validates (empty array), so 02-01..02-03 saves migrate forward unchanged.
  namedStars: z.array(NamedStarV2).default([]),
  clubOveralls: z.record(z.string(), z.number()),
  // 02-04 (WORLD-04) — the awards produced at each season close (the gala card
  // reads the latest season's slice). Additive with a [] default so prior saves
  // validate. Append-only; the gala filters by season.
  seasonAwards: z.array(AwardV2).default([]),
  // Player-relevant matches only (D-35) — promoted to the world level so the
  // history view (Phase 4) reads one stream rather than scanning every league.
  matchHistory: z.array(MatchResultV1),
});
export type WorldStateV2T = z.infer<typeof WorldStateV2>;

const SaveEnvelopeV2 = z.object({
  schemaVersion: z.literal(2),
  checksum: z.string(),
  payload: z.object({
    rngSeed: z.string(),
    rngState: RngStateV1,
    player: PlayerV1,
    world: WorldStateV2,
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

// ---------------------------------------------------------------------------
// Schema v3 (03-01) — the four life systems (LIFE-REL/MONEY/IMG/HEALTH + CONTENT-01).
//
// `life` is a NEW top-level payload key (LifeStateV3). Persistence is the single
// source of truth for the four-system save state — the domain layer infers from
// these Zod consts (not the reverse), mirroring the PlayerV1/NpcPlayerV1 pattern.
// The v2->v3 migration (003_life_v3) stamps a complete valid empty life block on
// an existing career; 03-03/03-04 own the real CD-04 creation-seeding baselines.
// ---------------------------------------------------------------------------

/** Relationships — a procedural partner (5 visible + 2 hidden attrs, D-31 style). */
export const PartnerV3 = z.object({
  nameKey: z.string().nullable(),
  rawName: z.string(),
  // Visible attributes (D-31): 5 surfaced on the partner profile.
  affection: z.number().min(0).max(100),
  fame: z.number().min(0).max(100),
  spend: z.number().min(0).max(100),
  personality: z.enum(['homebody', 'partyLover', 'ambitious', 'jealous']),
  wantsChildren: z.boolean(),
  // Hidden attributes — drive affair-discovery risk + divorce dynamics.
  jealousy: z.number().min(0).max(100),
  loyalty: z.number().min(0).max(100),
});
export type PartnerV3T = z.infer<typeof PartnerV3>;

/** A child — mostly flavor/legacy in v1 (D-31). */
export const ChildV3 = z.object({
  nameKey: z.string().nullable(),
  rawName: z.string(),
  bornBeat: z.number().int(),
});
export type ChildV3T = z.infer<typeof ChildV3>;

/** A purchased asset (house/car/luxury) — real-but-bounded, a risk-of-ruin path. */
export const AssetV3 = z.object({
  kind: z.enum(['house', 'car', 'luxury']),
  nameKey: z.string().nullable(),
  purchasePrice: z.number(),
  upkeepPerMonth: z.number(),
  resaleValue: z.number(),
});
export type AssetV3T = z.infer<typeof AssetV3>;

/** An investment — principal + a bounded multiplier range (variance on resolve). */
export const InvestmentV3 = z.object({
  kind: z.enum(['stocks', 'business', 'crypto', 'property']),
  principal: z.number(),
  minMultiplier: z.number(),
  maxMultiplier: z.number(),
  beatsRemaining: z.number().int(),
});
export type InvestmentV3T = z.infer<typeof InvestmentV3>;

/** A sponsorship — reputation-gated tier, pay-over-time, breaks on a collapse. */
export const SponsorshipV3 = z.object({
  nameKey: z.string().nullable(),
  tier: z.number().int().min(1).max(4),
  payPerMonth: z.number(),
  beatsRemaining: z.number().int(),
});
export type SponsorshipV3T = z.infer<typeof SponsorshipV3>;

/** Injury state — real absence + recovery (integrates D-19 minutes/form/call-ups). */
export const InjuryStateV3 = z.object({
  severity: z.enum(['minor', 'moderate', 'serious', 'careerThreatening']),
  recoveryMatchdaysRemaining: z.number().int(),
  lasting: z.boolean(),
});
export type InjuryStateV3T = z.infer<typeof InjuryStateV3>;

/** A stateful arc (affair/divorce/beef slow-burn, D-04). */
export const ArcStateV3 = z.object({
  active: z.boolean(),
  startedBeat: z.number().int(),
  flags: z.record(z.string(), z.boolean()).default({}),
  data: z.record(z.string(), z.number()).default({}),
});
export type ArcStateV3T = z.infer<typeof ArcStateV3>;

/** The complete four-system life state (the new SaveEnvelopeV3.payload.life key). */
export const LifeStateV3 = z.object({
  relationships: z.object({
    partner: PartnerV3.nullable(),
    children: z.array(ChildV3),
    family: z.record(z.string(), z.unknown()),
  }),
  money: z.object({
    netWorth: z.number(),
    weeklyWage: z.number(),
    assets: z.array(AssetV3),
    investments: z.array(InvestmentV3),
    sponsors: z.array(SponsorshipV3),
  }),
  image: z.object({
    reputation: z.number().min(0).max(100),
  }),
  health: z.object({
    injury: InjuryStateV3.nullable(),
    mental: z.number().min(0).max(100),
    lifestyle: z.object({
      diet: z.enum(['poor', 'normal', 'elite']),
      training: z.enum(['slacking', 'normal', 'intense']),
    }),
    proneness: z.number().min(0).max(1), // hidden dynamic injury-proneness
  }),
  arcs: z.record(z.string(), ArcStateV3),
  flags: z.record(z.string(), z.boolean()),
  beatIndex: z.number().int(),
});
export type LifeStateV3T = z.infer<typeof LifeStateV3>;

const SaveEnvelopeV3 = z.object({
  schemaVersion: z.literal(3),
  checksum: z.string(),
  payload: z.object({
    rngSeed: z.string(),
    rngState: RngStateV1,
    player: PlayerV1,
    world: WorldStateV2,
    // NEW in v3 — the four life systems (LIFE-REL/MONEY/IMG/HEALTH).
    life: LifeStateV3,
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
export { SaveEnvelopeV3 };
export type SaveEnvelopeV3T = z.infer<typeof SaveEnvelopeV3>;

export const SaveEnvelope = z.discriminatedUnion('schemaVersion', [
  SaveEnvelopeV1,
  SaveEnvelopeV2,
  SaveEnvelopeV3,
]);
export type SaveEnvelopeT = z.infer<typeof SaveEnvelope>;
