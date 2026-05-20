# Phase 2: Living Football World & Career Backbone - Pattern Map

**Mapped:** 2026-05-20
**Files analyzed:** 31 (new/modified/extended)
**Analogs found:** 28 / 31 (3 genuinely novel — see "No Analog Found")

> Phase 2 is overwhelmingly a *generalization-and-extension* phase, not greenfield. Phase 1 already built — and golden-tested — every primitive Phase 2 needs. The dominant task is to make Phase-1 primitives league-parameterized, run them across 6 leagues + ROW + competitions, layer thin deterministic decision logic on top, and tighten the harness. **Almost every new file has a strong existing analog.** The single source of truth is the Zod schema in `src/persistence/schema.ts`; domain types are inferred FROM it (`src/domain/entities/index.ts` proves the direction).

## File Classification

### Persistence / schema (foundational — Wave 0)

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/persistence/schema.ts` (EXTEND + v2) | model | transform | itself (additive v1 entities + L142-170 v2 handoff note) | exact (self-extension) |
| `src/persistence/migrations/002_world_v2.ts` (NEW) | migration | transform | `src/persistence/migrations/001_initial_noop.ts` + `index.ts` runner | exact |
| `src/persistence/migrations/index.ts` (EXTEND) | config | transform | itself (register entry + bump) | exact (self-extension) |
| `src/persistence/historyStore.ts` (NEW — SQLite port) | service | file-I/O | `src/persistence/saveStore.ts` interface + `mmkvSaveStore.ts` impl | role-match (port mirror) |
| `src/domain/entities/index.ts` (EXTEND — multi-league `WorldState`) | model | transform | itself (L42-49 single-league interface) | exact (self-extension) |

### Multi-league world generalization (WORLD-01)

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/domain/world/init.ts` (EXTEND — N leagues + ROW + competitions) | service | transform | itself (`createWorld` single-league loop) | exact (self-extension) |
| `src/domain/world/clubOverall.ts` (NEW — CD-05) | service | transform | `src/domain/progression/endOfSeasonDelta.ts` (per-entity evolve + clamp + named RNG) | role-match |
| `src/domain/world/namedStars.ts` (NEW — CD-01) | service | transform | `src/domain/npcs/generateClubSquad.ts` (tier-banded gen) | role-match |
| `src/domain/world/newgen.ts` (NEW — CD-02) | service | transform | `src/domain/npcs/generateClubSquad.ts` + `creation/generatePlayer.ts` | role-match |
| `src/domain/world/awards.ts` (NEW — WORLD-04) | service | transform | `src/domain/time/tickSeason.ts` (season-boundary scoring + summary) | role-match |
| `src/domain/time/tickSeason.ts` (EXTEND — loop N leagues, per-league matchdays) | service | event-driven | itself | exact (self-extension) |
| `src/domain/time/calendar.ts` (EXTEND — per-league matchday count) | utility | transform | itself (`MATCHDAYS_PER_SEASON` constant, even-N guard) | exact (self-extension) |
| `src/content/leagueProvider.ts` (EXTEND — 6 league IDs, relax `z.literal`) | config | request-response | itself (single `league.NL1` map + dual-name) | exact (self-extension) |
| `src/content/internal/leagues/{eng,esp,ita,ger,fra}.real.json` (NEW ×5) | config | file-I/O | `src/content/internal/leagues/eredivisie.real.json` | exact (clone) |
| `src/content/public/leagues/{eng,esp,ita,ger,fra}.public.json` (NEW ×5) | config | file-I/O | `src/content/public/leagues/eredivisie.public.json` | exact (clone) |
| `src/content/internal/rowClubs.real.json` + `.public.json` (NEW — ROW, D-14) | config | file-I/O | `eredivisie.public.json` (subset: tier/overall only) | role-match |

### Career layer — transfers / contracts / agents / call-ups (CAR-06..09)

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/domain/career/offerGeneration.ts` (NEW — CD-03) | service | transform | `src/domain/match/oneShotResolver.ts` (named-RNG deterministic math, starter constants) | role-match |
| `src/domain/career/marketValue.ts` (NEW — CD-04) | utility | transform | `src/domain/match/oneShotResolver.ts` (clamped weighted formula) + `endOfSeasonDelta.ageCurve` | role-match |
| `src/domain/career/negotiation.ts` (NEW — D-05) | service | request-response | `src/domain/match/oneShotResolver.ts` (pure `(state,input,rng)→result`) | role-match |
| `src/domain/career/agent.ts` (NEW — D-09) | utility | transform | `src/domain/creation/specialty.ts` (pure scalar/modifier applied to a stat object) | role-match |
| `src/domain/career/releaseClause.ts` (NEW — D-08) | utility | transform | `src/domain/match/oneShotResolver.ts` (pure guard/derive) | partial |
| `src/domain/career/callup.ts` (NEW — CAR-09) | service | event-driven | `src/domain/match/playerLine.ts` (form/attribute-weighted selection from a stream) | role-match |

### Competitions — tournaments / continental / world clock (WORLD-03, D-15)

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/domain/competitions/tournament.ts` (NEW — group + KO) | service | transform | `src/domain/time/{calendar,tickSeason}.ts` + reuse `oneShotResolver` for match math | role-match |
| `src/domain/competitions/continental.ts` (NEW — D-15) | service | transform | `tournament.ts` (sibling) + `oneShotResolver` | role-match |
| `src/domain/competitions/worldClock.ts` (NEW — D-25) | utility | transform | `src/domain/time/calendar.ts` (pure deterministic date math, no RNG) | role-match |

### Player aging (CD-06 / D-33)

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/domain/progression/endOfSeasonDelta.ts` (EXTEND — `ageCurve(age, peakAge, posGroup)`) | utility | transform | itself (`ageCurve(age)` L31-35 hard-coded bands) | exact (self-extension) |

### RNG sub-streams (Pattern 2 — the #1 determinism decision)

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/domain/rng/index.ts` (EXTEND — 8 name-derived sub-streams) | utility | transform | itself (`hashSeed` + 3 base-derived sub-streams) | exact (self-extension) |

### Tooling — INFRA-05 harness

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `tools/balance-sim/invariants.ts` (EXTEND — 3 → 7 invariants) | test | transform | itself (`assertInvariants` + `checkPlayerAttributes`) | exact (self-extension) |
| `tools/balance-sim/run.ts` (EXTEND — N-league world, default 30y) | test | event-driven | itself (`buildInitialState` + season loop + CSV) | exact (self-extension) |
| `tools/realname-sweep/sweep.ts` (NO CODE CHANGE — gains teeth via new sidecars) | test | file-I/O | itself | exact (no change) |

---

## Pattern Assignments

### `src/persistence/schema.ts` (model, transform) — EXTEND + v2

**Analog:** itself. Phase 1 already authored every entity here and left an explicit v2 handoff note. **Every new Phase-2 entity (extended Contract, Agent, TransferOffer, NationalTeam, Tournament, Award, NpcStar, ClubOverall, multi-league WorldState) is a new Zod object defined HERE; the domain infers types FROM these via `z.infer`, never the reverse.**

**The v2 handoff is pre-written (L142-170):**
```typescript
// Phase-2 migration handoff: a future Phase 2 v1->v2 migration will DEPRECATE
// `tableState` and make squads/calendar/table/matchHistory REQUIRED.
export const WorldStateV1 = z.object({
  leagueId: z.literal('NL1'),          // <-- relax to z.string() in V2
  clubs: z.array(z.string()),
  squads: z.record(z.string(), z.array(NpcPlayerV1)).optional(),  // <-- required in V2
  // ...
  tableState: z.unknown().optional(),  // <-- deprecate in V2
});
```

**Entity pattern to copy (L30-56 PlayerV1 / L51-55 contract block — the contract EXTENDS here per D-06/D-07):**
```typescript
contract: z.object({
  clubId: z.string(),
  yearsRemaining: z.number().int(),
  weeklyWage: z.number().int(),
  // Phase-2 additive: length already implied by yearsRemaining; ADD:
  // signingBonus, releaseClause, performanceClauses[] (modeled+shown, not haggled)
}),
```

**Discriminated-union envelope pattern (L172-191) — add `SaveEnvelopeV2`:**
```typescript
export const SaveEnvelope = z.discriminatedUnion('schemaVersion', [SaveEnvelopeV1]);
// V2: add SaveEnvelopeV2 with schemaVersion: z.literal(2) to the union.
```

**CRITICAL:** Bump `CURRENT_SCHEMA_VERSION = 1` → `2` (L7). The RESEARCH §"Code Examples" L427-446 gives the exact `LeagueStateV2`/`WorldStateV2` shapes to follow.

---

### `src/persistence/migrations/002_world_v2.ts` (migration, transform) — NEW

**Analog:** `src/persistence/migrations/001_initial_noop.ts` (the `Migration<From,To>` shape) + the runner in `index.ts`.

**Shape to copy (001_initial_noop.ts, full file):**
```typescript
import type { Migration } from './index';

export const migration001NoOp: Migration<unknown, unknown> = {
  from: 1,
  to: 1,
  run: (payload) => payload,
};
```

**For 002:** `from: 1, to: 2`, and `run` wraps a v1 single-league payload into the multi-league record: `leagues: { 'NL1': {...} }` + empty `row`/`competitions`/`namedStars`/`clubOveralls`, makes the four fields required, drops `tableState`. Register in `migrations/index.ts` L9:
```typescript
export const migrations: Migration<unknown, unknown>[] = [migration001NoOp, migration002WorldV2];
```
The runner (`runMigrations`, index.ts L17-29) already walks versions forward and refuses newer-than-current saves — no runner change needed beyond the registration.

---

### `src/persistence/historyStore.ts` (service, file-I/O) — NEW (SQLite port)

**Analog:** `src/persistence/saveStore.ts` (the port interface) + `src/persistence/mmkvSaveStore.ts` (the concrete impl + the decorator-seam doctrine).

**Port pattern to mirror (saveStore.ts, full file) — minimal interface, no backend logic inside:**
```typescript
/**
 * The persistence seam (CD-07). Phase 7's CloudSyncSaveStore is a *decorator*
 * over MmkvSaveStore implementing this same interface — do NOT add cloud logic here.
 */
export interface SaveStore {
  read(): Promise<unknown | null>;
  write(payload: unknown): Promise<void>;
  // ...
}
```
**Apply:** define a `HistoryStore` interface with the SAME minimal-port discipline (e.g. `appendClosedSeason(...)`, `readSeason(...)`), then an `expo-sqlite` impl mirroring how `MmkvSaveStore implements SaveStore`.

**CRITICAL constraint (RESEARCH Pitfall 5):** `expo-sqlite` is a native module that **cannot run in pure Node**. The harness (`tools/balance-sim`) and `src/domain/` MUST NEVER import this file. Keep SQLite strictly behind the port; the domain stays SQLite-free so the harness keeps running. Test with `better-sqlite3` (dev-only, gated) or a mock, or verify on-device (Phase-1 precedent).

---

### `src/domain/entities/index.ts` (model, transform) — EXTEND to multi-league

**Analog:** itself (L42-49). The current single-league `WorldState` interface expands to a `Record<leagueId, LeagueState>`.

**Current shape to generalize (L42-49):**
```typescript
export interface WorldState {
  leagueId: 'NL1';                              // <-- becomes multi-league
  clubs: string[];
  squads: Record<string, NpcPlayer[]>;
  calendar: import('../time/calendar').Calendar;
  table: LeagueTable;
  matchHistory: MatchResult[];
}
```
**Target (RESEARCH Pattern 1 L274-288):** a `WorldState { leagues: Record<string, LeagueState>; row; competitions; namedStars; clubOveralls }` where each `LeagueState` carries the per-league `clubs/squads/calendar/table`. **Types still inferred from schema** (L19-28 establishes this direction — `export type WorldStatePersisted = z.infer<typeof WorldStateV1>`).

---

### `src/domain/world/init.ts` (service, transform) — EXTEND to N leagues

**Analog:** itself. The current `createWorld` already loops over one league's clubs building squads; Phase 2 wraps that in a loop over 6 leagues + ROW + competitions.

**Current single-league core to loop (L26-43):**
```typescript
export function createWorld({ leagueId, rng }: CreateWorldInput): WorldState {
  const league = loadLeague(`league.${leagueId}`);
  const clubIds = league.clubs.map((c) => c.id);
  const squads: Record<string, NpcPlayer[]> = {};
  for (const club of league.clubs) {
    squads[club.id] = generateClubSquad({ clubId: club.id, tier: club.tier, rng: rng.world });
  }
  return { leagueId, clubs: clubIds, squads, calendar: new Calendar(clubIds), table: emptyTable(clubIds), matchHistory: [] };
}
```
**Apply:** wrap the body in `for (const leagueId of SIX_LEAGUE_IDS)`, building a `LeagueState` per league. `insertPlayerIntoSquad` (L50-79) is reused unchanged — it already takes a `clubId` and is club-keyed, so it works for any league once the world holds multiple `squads` records. **`generateClubSquad` is reused as-is** (it has no NL1 reference).

---

### `src/domain/world/clubOverall.ts` (service, transform) — NEW (CD-05)

**Analog:** `src/domain/progression/endOfSeasonDelta.ts` — the canonical "per-entity, per-season, clamped, named-RNG evolve" pattern.

**Pattern to copy (endOfSeasonDelta.ts L50-70 structure + clamp helper L21-23):**
```typescript
function clamp(min: number, max: number, v: number): number {
  return Math.max(min, Math.min(max, v));
}
// raw = <weighted inputs> * (1 + rng.next() * 0.5); delta = Math.round(raw);
// const clamped = clamp(MIN, MAX, current + delta);
```
**Apply (RESEARCH CD-05):** `overall' = overall + α·(squadStrength − overall) + β·resultsSignal + γ·financeSignal`, clamped [40,90], consuming the NEW `rng.clubeval` sub-stream. Starter coefficients (α=0.15, β=0.05, γ=0.02) are tunable constants in the `oneShotResolver` tradition — **tune the constants, never the algorithm** (oneShotResolver.ts L6-8 comment).

---

### `src/domain/world/namedStars.ts` (service, transform) — NEW (CD-01)
### `src/domain/world/newgen.ts` (service, transform) — NEW (CD-02)

**Analog (both):** `src/domain/npcs/generateClubSquad.ts` — tier-banded deterministic generation; and `src/domain/creation/generatePlayer.ts` for the per-position delta table.

**Tier-banded generation pattern to copy (generateClubSquad.ts L16-19, L51-57, L68-101):**
```typescript
const TIER_MEAN_OVR: Record<number, number> = { 1: 78, 2: 73, 3: 68, 4: 64, 5: 60 };
const TIER_MEAN_AGE: Record<number, number> = { 1: 26, 2: 25, 3: 24, 4: 23, 5: 22 };
// Box-Muller normal sample from a uniform Prando stream:
function sampleNormal(rng: Prando, mean: number, stddev: number): number {
  const u1 = Math.max(1e-9, rng.next());
  const u2 = rng.next();
  return mean + Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * stddev;
}
// deterministic id scheme: `npc.${clubId}.${i.padStart(2,'0')}`
```
**Apply:** `namedStars` generates ~120 stars (CD-01) from `rng.regen`-adjacent stream with a persisted individual `peakAge` (CD-06) + `retiresAtAge`. `newgen` backfills retirees via the SAME tier-banded sampling at age 16-19 from the NEW `rng.regen` sub-stream. **Both reuse `generateClubSquad`'s sampling rather than re-implementing** (RESEARCH "Don't Hand-Roll").

---

### `src/domain/world/awards.ts` (service, transform) — NEW (WORLD-04)

**Analog:** `src/domain/time/tickSeason.ts` — the season-boundary scoring + summary-assembly pattern (L82-122).

**Summary-assembly pattern to copy (tickSeason.ts L16-23 interface + L82-122):**
```typescript
export interface SeasonSummary {
  topScorerGoals: number;
  tableWinnerId: string;
  playerSeasonStats: PlayerSeasonStats;
  deltaCallouts: string[];
  avgAgeTopLeague: number;   // <-- awards/winners block appends here (D-27 gala card)
}
// const tableWinnerId = state.table.rows[0]?.clubId ?? '';
```
**Apply (RESEARCH CD-01):** deterministic score over season stats + a **recency penalty** so no NPC wins Ballon d'Or >3 consecutive seasons (the SC3/INFRA-05 invariant). Consumes the NEW `rng.award` sub-stream for tie-breaks only. Outputs feed the `SeasonSummary` gala card (D-27) and the headlines block (D-30).

---

### `src/domain/time/tickSeason.ts` (service, event-driven) — EXTEND
### `src/domain/time/calendar.ts` (utility, transform) — EXTEND

**Analog (both):** themselves. tickSeason loops a fixed `MATCHDAYS_PER_SEASON` (L68); Phase 2 loops per-league with a per-league matchday count.

**The hard-coded constants to generalize:**
- `calendar.ts` L8: `export const MATCHDAYS_PER_SEASON = 34;` → derive `(N-1)*2` from `clubs.length`.
- `calendar.ts` L66-68: the even-N guard `throw new Error('Calendar requires an even club count')` — Pitfall 3: normalize each league to an even roster (18/20).
- `tickSeason.ts` L33-46 `computeAvgAgeTopLeague` hard-codes `loadLeague('league.NL1')` → iterate each modeled league's tier-1 clubs.
- `tickSeason.ts` L68 `for (let md = 0; md < MATCHDAYS_PER_SEASON; md++)` → per-league matchday count.
- `tickSeason.ts` L90 EOS delta call → pass the per-player `peakAge` (CD-06).

**`Calendar` itself needs NO structural change** — its constructor already takes `clubs: string[]` and the Berger circle method works for any even N (L64-109). Only the `34` constant and the season-loop bound move to per-league.

---

### `src/content/leagueProvider.ts` (config, request-response) — EXTEND to 6 leagues

**Analog:** itself. The single-league dual-name map relaxes to 6 IDs.

**Current single-entry map + literal to relax (L11-39):**
```typescript
import realEredivisie from './internal/leagues/eredivisie.real.json';
import publicEredivisie from './public/leagues/eredivisie.public.json';
const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';
const LeagueMeta = z.object({
  id: z.literal('league.NL1'),   // <-- relax to z.string()
  // ...
  clubs: z.array(LeagueClub).length(18),  // <-- relax .length() per-league or .min/max
});
const LEAGUES: Record<string, unknown> = {
  'league.NL1': USE_REAL ? realEredivisie : publicEredivisie,
  // <-- add 5 more: 'league.ENG', 'league.ESP', 'league.ITA', 'league.GER', 'league.FRA'
};
```
**Apply:** add 5 static `import` pairs (real stub + public) per the dual-name pattern, relax `id` to `z.string()`, relax `.length(18)`. **CRITICAL (Phase-1 LEARNINGS):** each new internal-league import needs its redirect in Metro `resolver.resolveRequest` AND jest `moduleNameMapper` — static imports bundle regardless of the runtime flag.

---

### `src/content/internal/leagues/*.real.json` + `public/leagues/*.public.json` (config, file-I/O) — NEW ×5 each

**Analog:** `eredivisie.public.json` (full file shown below) + `eredivisie.real.json` (tracked ID-only stub) + `.real.private.json` (gitignored real-name sidecar).

**Exact JSON shape to clone (eredivisie.public.json):**
```json
{
  "id": "league.NL1",
  "name": "Eredivisie",
  "country": "country.NL",
  "tier": 1,
  "calendar": { "type": "double-round-robin", "matchdays": 34 },
  "clubs": [
    { "id": "club.eredivisie.AJX", "tier": 1 },
    ...
  ]
}
```
**Apply (the 3-file-per-league pattern, contentProvider.ts L1-17 doctrine):**
1. `internal/leagues/<lg>.real.json` — **TRACKED ID-only stub** (`name` = the ID, no real strings) so a clean checkout resolves.
2. `internal/leagues/<lg>.real.private.json` — **gitignored** real-name sidecar (Metro/jest redirect target when `EXPO_PUBLIC_USE_REAL_NAMES==='true'`).
3. `public/leagues/<lg>.public.json` — public fictional names + tiers (ships in every bundle).

Use each league's REAL even club count (Pitfall 3 — normalize odd counts to 18/20). New club display names also land in `realNames.private.json` / `fictionalNames.json` (contentProvider seam). New club/league name strings automatically join the `realname-sweep` hunt set.

---

### `src/domain/career/offerGeneration.ts` (service, transform) — NEW (CD-03)
### `src/domain/career/marketValue.ts` (utility, transform) — NEW (CD-04)
### `src/domain/career/negotiation.ts` (service, request-response) — NEW (D-05)
### `src/domain/career/releaseClause.ts` (utility, transform) — NEW (D-08)

**Analog (all four):** `src/domain/match/oneShotResolver.ts` — the canonical pure deterministic `(state, ctx, rng) → result` decision module with starter constants and a load-bearing draw order.

**The signature + named-RNG + starter-constant doctrine to copy (oneShotResolver.ts L6-11, L33-48):**
```typescript
// CD-04 one-shot match math. These are STARTER constants ... Tune the CONSTANTS, never the algorithm.
export const HOME_ADVANTAGE_GOALS = 0.3;
export const BASELINE_XG = 1.3;
export const DIFF_SCALE = 30;
function clamp(min, max, v) { return Math.max(min, Math.min(max, v)); }

export function resolveMatch(f: Fixture, ctx: ResolveMatchContext, rng: Prando): MatchResult {
  // ... weighted formula, clamped ...
  // Order is load-bearing for determinism: home then away then player line.
  const homeGoals = samplePoissonInt(rng, hxG);
}
```
**Apply:**
- `offerGeneration` — `bidProbability = sigmoid(w_form·formZ + w_value·valueFit + w_contract·contractPressure + w_clause·clauseState + w_request·requestedTransfer − threshold)`. Starter weights (form 0.35, value-fit 0.25, contract 0.20, clause 0.15, request +0.20). Consumes the NEW `rng.transfer` sub-stream. Loans (D-04) for low-minutes/young players.
- `marketValue` — `value€ = base(tier)·ovrMult·ageMult(age, peakAge)·formMult·contractMult`. The `ageMult` mirrors the `endOfSeasonDelta.ageCurve` peak shape (CD-06). No RNG (pure derivation).
- `negotiation` — single counter `(offer, counter, rng.negotiate) → yes|no`. Pure resolution; the player's *choice* arrives as a command (like Phase-1's `advanceMatchday`).
- `releaseClause` — pure guard: clause triggerable → unblock transfer; player still negotiates + can reject (D-08). Likely no RNG.

---

### `src/domain/career/agent.ts` (utility, transform) — NEW (D-09)

**Analog:** `src/domain/creation/specialty.ts` — a pure additive modifier applied to a stat object (`applySpecialty(subStats, specialty)`, used in generatePlayer.ts L70).

**Pattern:** a pure scalar/modifier (`applyAgentQuality`) that raises wage/bonus terms and the offer count, then takes a commission — applied INSIDE `offerGeneration`/`negotiation`, persisted on the Player. No RNG of its own.

---

### `src/domain/career/callup.ts` (service, event-driven) — NEW (CAR-09)

**Analog:** `src/domain/match/playerLine.ts` — form/attribute-weighted selection from a stream (`resolvePlayerLine`, L51-97).

**Pattern to copy (playerLine.ts L72-83 — weighted roll from a clamped chance):**
```typescript
const goalChance = clamp(0, 0.6, finishing / 200);
for (let g = 0; g < teamGoals; g++) {
  if (rng.next() < goalChance) goals++;
}
```
**Apply:** call-up = form/window-driven selection from the NEW `rng.callup` sub-stream; emits a decision event ("You've been called up!") the command layer turns into an accept/decline interrupt (D-20). Qualifiers = a group mini-league the nation plays (D-24).

---

### `src/domain/competitions/tournament.ts` (service, transform) — NEW (WORLD-03)
### `src/domain/competitions/continental.ts` (service, transform) — NEW (D-15)

**Analog:** `src/domain/time/tickSeason.ts` (season-loop composition) + REUSE `src/domain/match/oneShotResolver.ts` for the actual match math (D-22 mandates the same attribute-weight tables as the league).

**Apply (RESEARCH Pattern 3 + CD-07):** build **aggregate-fidelity** group-stage + KO brackets. **Store the full bracket tree** (rounds, ties, leg results, advancing team) — Phase 5 hangs live KO presentation on this exact structure (D-15/D-23). Consume the NEW `rng.intl` (national) / `rng.cont` (continental) sub-streams. Team counts: WC 32 (8×4), Euros 24 (6×4), Copa 16 (4×4), continental 32 (8×4).

---

### `src/domain/competitions/worldClock.ts` (utility, transform) — NEW (D-25)

**Analog:** `src/domain/time/calendar.ts` — pure deterministic date math, NO RNG (the calendar is "a pure function of the club-ID order. No RNG, no I/O").

**Apply:** fixed base year + real tournament cycle (WC every 4y, Euros offset +2y, Copa on its cycle). Pure function of the season counter — predictable for the 30-year harness. Likely uses `date-fns` (already installed) for any calendar arithmetic.

---

### `src/domain/progression/endOfSeasonDelta.ts` (utility, transform) — EXTEND (CD-06 / D-33)

**Analog:** itself. The age hook is the explicit seam Phase-2 aging plugs into.

**The exact function to generalize (L31-35):**
```typescript
export function ageCurve(age: number): number {
  if (age < 28) return 1;
  if (age <= 30) return 0;
  return -1 - (age - 30) * 0.2;
}
```
**Apply (CD-06):** `ageCurve(age, peakAge, positionGroup)` — per-position peak (GK ~32, CB/MID ~29, FB/CAM ~28, W/ST ~27) + jitter, decline rate per position group. `peakAge` is derived once at creation (`namedStars`/`newgen`/`generatePlayer`) and persisted as an additive schema field. The `endOfSeasonDelta` body (L50-88) is otherwise unchanged — it already consumes `rng.world` and clamps to [1,99]. The SC4 "avg age ∈ [24,30]" invariant becomes EMERGENT from the peak distribution.

---

### `src/domain/rng/index.ts` (utility, transform) — EXTEND (Pattern 2, #1 determinism decision)

**Analog:** itself. The class already derives 3 sub-streams; Phase 2 adds 8 MORE.

**The locked constructor + the constraint (L57-101):**
```typescript
constructor(seed: string | number) {
  this.numericSeed = hashSeed(seed);
  this.base = new Prando(this.numericSeed);
  this.match = new Prando(this.drawBase());   // 3 base draws — COUNTED for fromSnapshot
  this.world = new Prando(this.drawBase());
  this.flavor = new Prando(this.drawBase());
}
static fromSnapshot({ seed, baseState }: RngSnapshot): Rng {
  // "Constructor already consumed 3 base draws" — hard-coded count.
}
```
**Apply (RESEARCH §"Code Examples" L404-425 — MANDATORY approach):** derive the 8 new sub-streams (`transfer, negotiate, award, intl, callup, cont, clubeval, regen`) **BY NAME from the numeric seed WITHOUT consuming extra base draws**: `new Prando(hashSeed(\`${this.numericSeed}:transfer\`))`. This keeps `baseState` semantics identical so every committed golden fixture + every existing player save still resumes byte-identically.

**ANTI-PATTERN (Pitfall 1):** do NOT add base draws at construction — it changes `baseState`, breaking the resume contract and every golden fixture. Add a golden test proving a Phase-1 save resumes byte-identically after this change. Also update `RngBundle` (L105) and the `RngStateV1` schema only if a sub-stream needs mid-season draw-count persistence (season-boundary subsystems do not).

---

### `tools/balance-sim/invariants.ts` (test, transform) — EXTEND 3 → 7

**Analog:** itself. The file is explicitly annotated (L4-8) as the Phase-1 set Phase-2 tightens.

**The current 3-invariant structure to extend (L55-74) + the per-player checker (L21-42):**
```typescript
export function assertInvariants(state: WorldState, player: Player, year: number): void {
  checkPlayerAttributes(player, year);          // (1) attribute sanity — KEEP
  // ... (2) season monotonic — KEEP; (3) player has contract — KEEP
}
```
**Apply (D-38, the LOCKED INFRA-05 set):** add (3) no active players >40 (rare named allow-list), (4) top-league avg age ∈ [24,30] per modeled league, (5) Ballon d'Or rotation (no NPC >3 consecutive over any 20y window), (6) league-strength ordering preserved, (7) no implausible-minnow continental win. Each invariant `throw`s a year+entity-named Error (existing convention, L29-31). Note the documented `year + 2` season off-by-two (L65).

---

### `tools/balance-sim/run.ts` (test, event-driven) — EXTEND N-league + 30y

**Analog:** itself. The harness already fast-forwards seasons headlessly.

**The build + loop to generalize (L46-84):**
```typescript
function buildInitialState(seed, rng): { state: WorldState; player: Player } {
  let state = createWorld({ leagueId: 'NL1', rng });   // <-- build N-league world
  // ...
}
for (let y = 0; y < years; y++) {
  const tick = tickSeason(state, player, rng);
  rows.push(`${y},...`);
  assertInvariants(state, player, y);   // <-- 7 invariants now
}
```
**Apply:** build the 6-league world + competitions; default `years` 10 → 30 (L33); extend the CSV header (L21) with per-league avg-age + Ballon d'Or winner columns. **CRITICAL:** keep importing ONLY `src/domain/` (L13 doctrine) — never `src/persistence/historyStore.ts` (SQLite breaks Node). The harness shares the REAL app tick (the structural net for Pitfall 7).

---

## Shared Patterns

### Determinism / named RNG sub-streams (THE #1 cross-cutting concern)
**Source:** `src/domain/rng/index.ts` (the `hashSeed` + sub-stream pattern) + every domain module's "consumes `rng.X` ONLY" doctrine.
**Apply to:** every new stochastic domain file (`offerGeneration`→`rng.transfer`, `negotiation`→`rng.negotiate`, `awards`→`rng.award`, `tournament`→`rng.intl`, `continental`→`rng.cont`, `callup`→`rng.callup`, `clubOverall`→`rng.clubeval`, `newgen`/`namedStars`→`rng.regen`).
**Rule (oneShotResolver.ts L49):** the draw ORDER within a function is load-bearing; document it. Cosmetic variation goes through `flavor`/dedicated streams, never the outcome stream.
```typescript
// Sub-streams seeded from the STRING form of a draw / from a name-hashed seed,
// NOT a raw float (prando seeded with a [0,1) float collapses to ~0.5).
this.transfer = new Prando(hashSeed(`${this.numericSeed}:transfer`));
```

### Starter constants tuned by the harness
**Source:** `src/domain/match/oneShotResolver.ts` L6-8, `generateClubSquad.ts` L16-19, `endOfSeasonDelta.ts` L31-35.
**Apply to:** all CD-03..CD-06 / CD-10 formulae (`offerGeneration`, `marketValue`, `clubOverall`, `ageCurve`, €-scales).
**Rule:** "Tune the CONSTANTS, never the algorithm." Constants are MEDIUM-confidence starter hypotheses; `tools/balance-sim` is the tuning oracle.

### Schema-first, types inferred from Zod
**Source:** `src/domain/entities/index.ts` L14-28 (`export type X = z.infer<typeof XV1>`) + the schema-file header note.
**Apply to:** every new entity (Contract ext, Agent, TransferOffer, NationalTeam, Tournament, Award, NpcStar, ClubOverall, multi-league WorldState). Define the Zod object in `schema.ts`; infer the domain type. Never the reverse.

### Dual-name content (real-name legal blocker — Pitfall 6)
**Source:** `src/content/contentProvider.ts` L1-31 + `src/content/leagueProvider.ts` L1-15 (tracked stub + `.private.json` sidecar + `USE_REAL` flag) + `tools/realname-sweep/sweep.ts`.
**Apply to:** all 5 new leagues, ROW clubs, and the named-star roster.
**Rule (Phase-1 LEARNINGS):** a static `import` bundles regardless of the runtime flag — each of Metro / jest / tsc / ESLint needs its redirect, and a tracked ID-only `*.real.json` stub must exist so a clean checkout resolves. New real strings land ONLY in gitignored `*.private.json` sidecars; the sweep gains teeth automatically.
```typescript
const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';
const dict = USE_REAL && Object.keys(realDict).length > 0 ? realDict : fictionalDict;
```

### Pure-Node harness boundary (SQLite must NOT leak into domain)
**Source:** `tools/balance-sim/run.ts` L9-14 ("imports ONLY from `src/domain/`") + `src/persistence/saveStore.ts` port doctrine.
**Apply to:** `historyStore.ts` and any SQLite code.
**Rule (Pitfall 5):** `expo-sqlite` is native; it crashes Node. Domain + harness never import it. SQLite sits behind the `HistoryStore` port; the application layer flushes closed seasons to it (D-36).

### clamp helper (copy-pasted, intentionally local per module)
**Source:** identical `function clamp(min, max, v)` in oneShotResolver.ts L13-15, endOfSeasonDelta.ts L21-23, generateClubSquad.ts L47-49, playerLine.ts L15-17.
**Apply to:** every new numeric formula module. The codebase deliberately re-declares it locally (no shared util import) — follow that convention.

---

## No Analog Found

Genuinely novel files — the planner is inventing structure here, not cloning. RESEARCH provides concrete recommendations for each.

| File | Role | Data Flow | Reason | Closest partial reference |
|------|------|-----------|--------|---------------------------|
| `src/domain/competitions/worldClock.ts` | utility | transform | No fixed-real-year tournament-cycle calendar exists; `calendar.ts` is a round-robin scheduler, not a multi-year event clock. | `calendar.ts` (pure deterministic date math, no-RNG discipline) + `date-fns` (installed) |
| `src/persistence/historyStore.ts` (SQLite impl) | service | file-I/O | No SQLite/relational code exists anywhere in the repo (Phase 1 was MMKV-only). The PORT shape clones `saveStore.ts`, but the SQLite IMPL + table DDL (`season_summary`, `player_match`, `transfer_event`) is brand new — and a new prod dependency (`expo-sqlite`). | `saveStore.ts` (port interface only); RESEARCH CD-08 gives table shapes |
| ROW (rest-of-world) state shape | model | transform | No "clubs without a playable table/calendar" concept exists; every Phase-1 club had a full squad + fixtures. ROW is tier/overall + named stars only (D-14). | `eredivisie.public.json` (subset) + the league JSON shape |

> Note: the *career layer* (`offerGeneration`, `negotiation`, `agent`, `callup`, etc.) is classified as role-match rather than no-analog because, although the SUBSYSTEM is new, each file structurally mirrors the existing `oneShotResolver` / `playerLine` / `specialty` pure-deterministic-decision pattern very closely. The planner clones the *shape*, invents the *formula* (which RESEARCH specifies as CD-03/04/05).

## Metadata

**Analog search scope:** `src/domain/**`, `src/persistence/**`, `src/content/**`, `tools/**` (full read of every primary analog cited in the prompt + the schema).
**Files scanned (read in full):** schema.ts, rng/index.ts, oneShotResolver.ts, poisson(referenced), playerLine.ts, endOfSeasonDelta.ts, world/init.ts, tickSeason.ts, calendar.ts, generateClubSquad.ts, generatePlayer.ts, entities/index.ts, leagueProvider.ts, contentProvider.ts, saveStore.ts, mmkvSaveStore.ts, migrations/index.ts, migrations/001_initial_noop.ts, tools/balance-sim/{run,invariants}.ts, tools/realname-sweep/sweep.ts, eredivisie.public.json + content dir listing.
**Pattern extraction date:** 2026-05-20
**Single source of truth confirmed:** domain types are inferred FROM `src/persistence/schema.ts` via `z.infer` (entities/index.ts L14-28) — establish every new entity in the schema first.
