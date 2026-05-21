# Phase 3: Four Life Systems — Thin Integrated Slice - Pattern Map

**Mapped:** 2026-05-21
**Files analyzed:** 24 new / 6 modified
**Analogs found:** 28 / 30 (2 net-new with no direct analog, RESEARCH patterns apply)

This map is grounded in files read directly on 2026-05-21. Every excerpt below is a
real signature/convention from the existing codebase — copy these, do not invent
new conventions. The phase introduces ZERO new external packages (RESEARCH §Standard
Stack); it is ~90% composition of existing primitives + new PURE domain math.

---

## File Classification

### New files

| New file | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `src/domain/events/dsl.ts` | model/schema | transform | `src/persistence/schema.ts` (`SaveEnvelope` / `TournamentV2` discriminatedUnion) | exact (same Zod mechanism) |
| `src/domain/events/eventDef.ts` | model/schema | transform | `src/persistence/schema.ts` (`TransferOfferV2` z.object) | exact |
| `src/domain/events/readModel.ts` | utility (pure) | transform | `src/domain/economy/scales.ts` (pure helpers) | role-match |
| `src/domain/events/evaluate.ts` | utility (pure) | transform | RESEARCH Pattern 1 exhaustive `switch` | role-match |
| `src/domain/events/select.ts` | service (pure) | event-driven | `src/content/randomName.ts` (rng-passed deterministic pick) | role-match |
| `src/domain/events/apply.ts` | service (pure) | transform | RESEARCH Pattern 1 effect switch | role-match |
| `src/domain/events/engine.ts` | service (pure) | event-driven | `src/domain/progression/endOfSeasonDelta.ts` (`(state, rng) → result`) | role-match |
| `src/domain/life/relationships/*.ts` | service (pure) | transform | `src/domain/economy/scales.ts` + `src/content/randomName.ts` | role-match |
| `src/domain/life/money/*.ts` | service (pure) | CRUD/transform | `src/domain/economy/scales.ts` (`TIER_SCALES`, ledger constants) | exact (seeds the ledger) |
| `src/domain/life/image/*.ts` | service (pure) | transform | `src/domain/economy/scales.ts` (tunable constant table) | role-match |
| `src/domain/life/health/*.ts` | service (pure) | transform | `src/domain/progression/endOfSeasonDelta.ts` + `peakAge.ts` | role-match |
| `src/persistence/migrations/003_life_v3.ts` | migration | transform | `src/persistence/migrations/002_world_v2.ts` | **exact** |
| `src/stores/commands/lifeBeat.ts` | command | event-driven | `src/stores/commands/advanceMatchday.ts` | **exact** |
| `src/content/events/<system>/*.json` | content (data) | request-response | `src/i18n/locales/en/events.json` (currently `{}`) | role-match (clean slate) |
| `tools/content-validate/*.ts` | tool/CLI | batch | `tools/realname-sweep/sweep.ts` + `tools/balance-sim/run.ts` | role-match |

### Modified files

| Modified file | Role | Data Flow | What changes | Analog for the change |
|---------------|------|-----------|--------------|------------------------|
| `src/persistence/schema.ts` | model/schema | transform | Add `LifeStateV3` + `SaveEnvelopeV3`; bump `CURRENT_SCHEMA_VERSION` → 3; add to `SaveEnvelope` union | the existing `SaveEnvelopeV1`/`V2` + the union at L485 |
| `src/persistence/migrations/index.ts` | migration runner | transform | Register `migration003LifeV3` in the `migrations` array | the `migrations` array L14 + `runMigrations` walker |
| `src/domain/rng/index.ts` | utility | — | Add `PHASE3_SUBSTREAMS` + 6 name-derived `Prando` fields + extend `RngBundle` | the `PHASE2_SUBSTREAMS` block + constructor L104-111 |
| `src/stores/careerStore.ts` | store | event-driven | Add `life` slice fields + life-interrupt + minor-event badge queue + rehydrate | `transferInbox` (L116) / `pendingCallup` (L124) + `rehydrateFromPayload` (L569) |
| `src/stores/commands/advanceMatchday.ts` | command | event-driven | Fire 1 life beat at season-relative cadence + season-close; gate squad on injury | the `Rng.fromSnapshot`/`snapshot` envelope + the `routeAfterWindow` chain |
| `tools/balance-sim/run.ts` + `invariants.ts` | tool | batch | Drive `runLifeBeat` headlessly; assert life invariants (ruin-reachable, etc.) | the 7-invariant `assertInvariants` pattern |

---

## Pattern Assignments

### `src/domain/events/dsl.ts` (model/schema, transform)

**Analog:** `src/persistence/schema.ts` — the `SaveEnvelope` and `TournamentV2`
discriminated-union/object style is the EXACT mechanism for the typed allow-list (D-08).

**Discriminated-union allow-list pattern** (copy from `schema.ts` L427-489):
```typescript
// SaveEnvelope is a discriminatedUnion keyed by a literal field — this IS the
// allow-list mechanism for the DSL. Keyed by 'op' instead of 'schemaVersion'.
export const SaveEnvelope = z.discriminatedUnion('schemaVersion', [
  SaveEnvelopeV1,
  SaveEnvelopeV2,
]);
```

**z.object + z.enum + .default convention** (copy from `TournamentV2` L427-435 and
`TransferOfferV2` L124-143): use `z.enum([...])` for closed sets, `.default([])` /
`.default(0)` for additive fields, `z.number().int()` for integer money/counts,
`z.string().optional()` for conditional fields. Export both the schema const AND the
inferred type:
```typescript
export type TournamentV2T = z.infer<typeof TournamentV2>;
```
**Apply:** define `Condition` and `Effect` as `z.discriminatedUnion('op', [...])`
exactly mirroring this style; an unknown `op` then fails Zod parse at validate-time
AND load-time (the SC5 safety guarantee).

---

### `src/domain/events/evaluate.ts` & `apply.ts` (utility/service, pure)

**Analog:** RESEARCH Pattern 1 (the exhaustive `switch` over the union `op`).

**Exhaustive-switch convention:** every `op` handled, with a `never` default so TS
errors if a union member is added without a handler:
```typescript
default: { const _exhaustive: never = c; throw new Error(`unknown op ${(_exhaustive as ConditionT).op}`); }
```
**Boundary constraint:** these modules are PURE and headless — no imports from
`stores`/`ui`/`persistence`/`platform` (the eslint `boundaries` rule, RESEARCH
§Misassignment guard). RNG is PASSED IN, never sampled here.

---

### `src/domain/events/select.ts` & `engine.ts` (service, pure deterministic)

**Analog:** `src/content/randomName.ts` (deterministic rng-passed pick) +
`src/domain/progression/endOfSeasonDelta.ts` (`(state, rng) → result`).

**RNG-passed deterministic pick** (copy from `randomName.ts` L14-18):
```typescript
export function pickRandomName(rng: Rng): string {
  const first = FIRST[Math.floor(rng.world.next(0, FIRST.length))] ?? FIRST[0];
  const last = LAST[Math.floor(rng.world.next(0, LAST.length))] ?? LAST[0];
  return `${first} ${last}`;
}
```
**Apply:** `selectEvents(defs, readModel, rng.lifeRoll)` filters the eligible pool
(all `when` conditions pass — D-05 organic gating), weight-picks N from `rng.lifeRoll`,
then picks a text variant (`rng.lifeRoll.next(0, variantCount)`) per firing (D-06b).
Note `randomName` uses `rng.world` — the new code MUST use the dedicated
`rng.lifeRoll` sub-stream instead (see RNG section / Pitfall 1).

---

### `src/domain/rng/index.ts` (MODIFIED — utility)

**Analog:** the `PHASE2_SUBSTREAMS` block (this file, L48-111).

**Name-derived sub-stream pattern** (copy from constructor L104-111):
```typescript
this.transfer = new Prando(hashSeed(`${this.numericSeed}:transfer`));
this.negotiate = new Prando(hashSeed(`${this.numericSeed}:negotiate`));
// ... each gets a distinct integer seed; consumes ZERO base draws so baseState stays 3.
```
**Constant block to mirror** (copy from L48-57):
```typescript
export const PHASE2_SUBSTREAMS = [
  'transfer', 'negotiate', 'award', 'intl', 'callup', 'cont', 'clubeval', 'regen',
] as const;
```
**Apply (RESEARCH Code Examples):** add `PHASE3_SUBSTREAMS = ['lifeRoll', 'affairRisk',
'injuryRoll', 'investment', 'sponsor', 'mental'] as const`; add the six `Prando` fields;
seed each with `hashSeed(\`${this.numericSeed}:<name>\`)` in the constructor;
add the six names to the `RngBundle` `Pick<...>` union (L155-168).
**CRITICAL (Pitfall 1):** `baseState` MUST stay at 3 — name-derived streams consume
zero base draws or the SC5 golden fixture invalidates. There is NO `RngStateV1` schema
change (the snapshot is still `{ seed, baseState }`).

---

### `src/persistence/schema.ts` (MODIFIED — model/schema)

**Analog:** the existing `SaveEnvelopeV2` (L466-483) + the union (L485-489) +
`CURRENT_SCHEMA_VERSION` (L10).

**Version-bump convention** (copy from L10):
```typescript
export const CURRENT_SCHEMA_VERSION = 2; // bump to 3 alongside the new migration entry
```
**SaveEnvelope version block** (copy the V2 shape L466-483, add a `life` payload key):
```typescript
const SaveEnvelopeV2 = z.object({
  schemaVersion: z.literal(2),
  checksum: z.string(),
  payload: z.object({
    rngSeed: z.string(),
    rngState: RngStateV1,
    player: PlayerV1,
    world: WorldStateV2,
    careerLog: z.array(/* ... */),
    currentDate: z.object({ season: z.number().int(), week: z.number().int() }),
  }),
});
```
**Apply (CD-01, RESEARCH §A3):** add `LifeStateV3` (relationships/money/image/health/arcs/
flags/beatIndex), then `SaveEnvelopeV3` = the V2 payload PLUS a required `life: LifeStateV3`
key; add `SaveEnvelopeV3` to the `z.discriminatedUnion('schemaVersion', [...])` list.
Define each life sub-structure as its own exported Zod schema (single source of truth);
the domain layer infers types FROM these. Use `.default(...)` for additive sub-fields
exactly as `TransferOfferV2`/`NamedStarV2` do (L142, L219).

---

### `src/persistence/migrations/003_life_v3.ts` (NEW — migration)

**Analog:** `src/persistence/migrations/002_world_v2.ts` — **exact** template.

**Migration shape** (copy structurally from `002_world_v2.ts` L37-76):
```typescript
import type { Migration } from './index';

export const migration002WorldV2: Migration<unknown, unknown> = {
  from: 1,
  to: 2,
  run: (payload) => {
    const p = payload as V1Payload;
    // ...build the new required structures with safe empties...
    return { ...p, world };
  },
};
```
**Apply (RESEARCH §migration example):** `migration003LifeV3` is `{ from: 2, to: 3, run }`;
the `run` stamps a COMPLETE valid empty `life` block — partner `null`, `children: []`,
`arcs: {}`, `flags: {}`, `beatIndex: 0`, reputation/mental baselines (CD-04), and the
ledger seeded from `p.player.contract.weeklyWage` (read directly off the migrated player,
just as `002` reads `p.world.leagueId`). Returns `{ ...p, life }`. The migration must
NEVER throw on the bare seed shape (mirror `002`'s `?? {}` safe-empty fallbacks at L48-54).

---

### `src/persistence/migrations/index.ts` (MODIFIED — runner)

**Analog:** this file (L14, L22-34) — register the new migration; the walker is reused as-is.

**Registration convention** (copy from L14):
```typescript
export const migrations: Migration<unknown, unknown>[] = [migration002WorldV2];
// → add migration003LifeV3 so runMigrations finds from:2 and walks 2→3.
```
**Do NOT touch `runMigrations`** — the forward-only walker (L22-34) finds the migration
whose `from` matches the current version and steps forward; it already supports an
arbitrary chain. It throws `No migration from vN` if a step is missing and
`Save from newer app version` on downgrade — both behaviours are reused unchanged.

---

### `src/stores/commands/lifeBeat.ts` (NEW — command, owns RNG)

**Analog:** `src/stores/commands/advanceMatchday.ts` — **exact** template for the
command-layer "resume RNG → call pure domain → write store → persist" envelope.

**Resume / snapshot / persist envelope** (copy from `advanceMatchday.ts` L125-204):
```typescript
export function advanceMatchday(): AdvanceMatchdayResult | null {
  const career = useCareerStore.getState();
  const { player, rngState } = career;
  // (1) Resume the deterministic stream from the persisted snapshot.
  const rng = Rng.fromSnapshot(rngState);
  // ...(call pure domain with rng)...
  // (7) Persist: mirror world, re-snapshot the Rng, write the validated SaveEnvelope.
  useCareerStore.getState().setRngState(rng.snapshot());
  void persistCareerNow();
  return { /* ... */ };
}
```
**Boundary note** (from `advanceMatchday.ts` header L123): "imports stores/domain/platform
only — never `src/ui/*`."
**Apply:** `lifeBeat` resumes the Rng, builds the read-model, calls the pure
`runLifeBeat(life, player, world, rng)`, writes `life'` + enqueues interrupts/badge into
`careerStore`, then `setRngState(rng.snapshot())` + `void persistCareerNow()`.

---

### `src/stores/commands/advanceMatchday.ts` (MODIFIED — life-clock interleave + injury gating)

**Analog:** this file's existing season-close seam (L160-204) and the `routeAfterWindow`
→ `routeAfterIntl` chain (L256-286).

**Season-close seam to hook the life beat onto** (this file L160-174):
```typescript
const seasonMinutes = useCareerStore.getState().playerSeasonStats.minutes;
const eos = endOfSeasonDelta({ player, seasonMinutes, rng: rng.world });
// 02-04 — compute the season gala BEFORE applying the EOS delta...
```
**Routing chain to slot the life interrupt into** (L256-286): `routeAfterWindow()` →
`routeAfterIntl()`. RESEARCH Pattern 4/CD-05: football resolves FIRST, then the life beat
fires, then a life interrupt surfaces AFTER the matchday result but BEFORE the Hub.
**Injury gating (Pitfall 2 — tightest seam):** the injury recovery timer must be
denominated in MATCHDAYS, decremented inside `advanceMatchday`, and gate
`insertPlayerIntoSquad` (already imported here, L10) on `recoveryMatchdaysRemaining === 0`.

---

### `src/stores/careerStore.ts` (MODIFIED — store: life slice + interrupt + badge)

**Analog:** `transferInbox` (L116) + `pendingCallup` (L124) + `PendingCallup` interface
(L49-56) + `rehydrateFromPayload` (L569).

**Interrupt-field pattern** (copy from L113-124):
```typescript
transferInbox: TransferOfferV2T[];          // batch interrupt
pendingCallup: PendingCallup | null;          // modal accept/decline interrupt
```
**Interrupt typedef pattern** (copy from L49-56):
```typescript
export interface PendingCallup {
  nationId: string;
  reasonKey: string;   // i18n key — NEVER raw text (INFRA-03)
  form: number;
  tournaments: ('worldCup' | 'euros' | 'copa')[];
}
```
**Mutator naming convention** (from L489-495): `setX` / `clearX` / `setPendingX`.
**Rehydrate-on-load pattern** (copy the L569 `rehydrateFromPayload` signature, extend the
payload object with `life`):
```typescript
rehydrateFromPayload: (payload: {
  player: PlayerV1T; world: WorldStateV2T; currentDate: CurrentDate;
  rngSeed: string; rngState: RngStateT;
}) => void;
```
**Apply:** add a `life: LifeStateV3T | null` slice field, a `pendingLifeEvent`
(modal interrupt, mirrors `pendingCallup`), and a `lifeBadgeQueue: LifeEventView[]`
(minor-event accumulator, D-06 — the new sibling to `transferInbox`). Add `life` to the
durable payload builder (L232+) and to `rehydrateFromPayload`. Runtime-only render data
(like `lastGala`/`lastTournamentSummary`) stays OUT of the durable save.

---

### `src/domain/life/money/*.ts` (NEW — service, ledger)

**Analog:** `src/domain/economy/scales.ts` — **exact** for the constant-table + tuning
discipline; `leagueProvider.loadLeague(id).country` for per-league tax.

**Tunable constant-table convention** (copy from `scales.ts` L22-28 + the header):
```typescript
// "These are STARTER constants ... the harness is the tuning oracle.
//  Tune the CONSTANTS, never the algorithm."
export const TIER_SCALES: Record<number, TierBand> = {
  1: { fee: [40_000_000, 120_000_000], wage: [120_000, 350_000] },
  // ...
};
```
**Per-league tax wiring (CD-04, RESEARCH):** `leagueProvider.loadLeague(id).country`
already exists (`leagueProvider.ts` L40 — `country: z.string()`). Map `country` →
a `TAX_RATE_BY_COUNTRY` constant table in the same `scales.ts` style:
```typescript
const TAX_RATE_BY_COUNTRY: Record<string, number> = {
  'country.ENG': 0.45, 'country.ESP': 0.47, /* ... */
};
```
**Money magnitudes:** seed the ledger from `TIER_SCALES` + the player's
`contract.weeklyWage` (`schema.ts` L68) — do NOT invent salary numbers.
**Display:** reuse `formatEuro()` (`scales.ts` L52-60) for all € rendering.

---

### `src/domain/life/health/*.ts` (NEW — service, injury/aging)

**Analog:** `src/domain/progression/endOfSeasonDelta.ts` + `src/domain/career/peakAge.ts`.

**Apply (LIFE-HEALTH-04):** lifestyle (D-23) + injury-proneness (D-22) MODULATE the
EXISTING `peakAge`/EOS decline curve — never re-implement aging. The hidden
injury-proneness attribute mirrors the hidden partner-jealousy attribute (both are
hidden risk modulators, RESEARCH §design motif). Injury roll consumes `rng.injuryRoll`;
surgery outcome consumes `rng.injuryRoll`/a `surgery` sub-stream (D-25, deterministic).

---

### `src/domain/life/relationships/*.ts` (NEW — service)

**Analog:** `src/content/randomName.ts` (procedural names, dual-name-safe) +
`src/domain/economy/scales.ts` (constant tables for the affair-risk/divorce formulas).

**Apply:** procedural partner generation reuses `pickRandomName(rng)` (dual-name
discipline already enforced + sweep-verified). Affair-discovery risk is a CUMULATIVE
deterministic roll from `rng.affairRisk` (Pitfall 4): grounded in real fame + the
partner's hidden jealousy. Beef (D-15) binds a rival id from `world.namedStars`
(`schema.ts` `NamedStarV2` L199-226) — reuse the roster, do NOT generate NPCs.

---

### `src/content/events/<system>/*.json` (NEW — content data)

**Analog:** `src/i18n/locales/en/events.json` (currently `{}` — a clean slate) +
the `EventDef` schema (RESEARCH Pattern 2).

**Apply (CONTENT-01 / D-07):** authored JSON per system, validated by Zod at build/CI
AND load. Reference ONLY locale keys (`bodyKey`/`labelKey`/`narrateKey`) + stable IDs —
NEVER raw player-visible text (INFRA-03). Event id regex `^evt\.[a-z]+\.[a-z0-9_]+$`;
locale keys namespaced `events:<system>.<slug>.<n>`.

---

### `tools/content-validate/*.ts` (NEW — CLI gate, SC5)

**Analog:** `tools/realname-sweep/sweep.ts` (a node/tsx CLI that scans + fails CI) +
`tools/balance-sim/run.ts` (the headless harness entrypoint).

**Apply (CD-02):** the `validate` CLI parses every event JSON against the `EventDef`
Zod schema, cross-checks every referenced locale key exists in `en/events.json`
(INFRA-03 extension), every referenced ID exists (INFRA-04), only allow-list verbs are
used (Zod rejects unknown `op`), and the real-name sweep passes. CI blocks malformed
content (SC5).

---

### `tools/balance-sim/run.ts` + `invariants.ts` (MODIFIED — harness, CD-06)

**Analog:** the existing 7-invariant `assertInvariants` pattern (`invariants.ts`
L7-178) — same "throw an Error naming the failing condition" convention.

**Invariant convention** (from `invariants.ts` L27): "Each invariant throws an Error
whose message names the failing condition." Cross-season mutable state threads through
an `InvariantContext` (L107-118) created once and passed to every call.
**Apply:** drive `runLifeBeat` headlessly per season (the harness currently only
`tickSeason`s football — RESEARCH Open Q4); add life invariants — ruin REACHABLE but
not ubiquitous (SC2 evidence, Pitfall 3), reputation/sponsor coupling stable over 30y,
plausible injury rate, no NaN/OOB on the new meters.

---

## Shared Patterns

### Determinism / seeded RNG (applies to ALL life domain + command files)
**Source:** `src/domain/rng/index.ts` (the `PHASE2_SUBSTREAMS` block + constructor L104-111).
**Apply to:** every new subsystem (`lifeRoll`, `affairRisk`, `injuryRoll`, `investment`,
`sponsor`, `mental`). Each takes its OWN name-derived sub-stream
(`hashSeed(\`${numericSeed}:<name>\`)`), consuming ZERO base draws so `baseState` stays 3.
RNG is consumed ONLY in the command layer (`lifeBeat.ts`) and PASSED INTO pure functions —
never sampled in render or in the read-model. (CLAUDE.md: NEVER `Math.random()`.)

### Persistence = single source of truth (all schema + domain-type files)
**Source:** `src/persistence/schema.ts` + 01-PATTERNS.md L300.
**Apply to:** every new entity (Relationship/Partner, MoneyLedger, Reputation, Health/Injury,
EventDef, ArcState, Sponsorship, Investment, Asset). Define the Zod schema in `schema.ts`;
the domain layer infers types FROM it (`z.infer<typeof X>`), never the reverse.

### Localization (all content + UI + cascade-narration strings)
**Source:** `careerStore.ts` `PendingCallup.reasonKey` (L51) + `events.json` namespace.
**Apply to:** every event body/choice label/cascade-step string is a locale key
(INFRA-03); D-06b text variants are sibling keys `events:<system>.<slug>.<n>`.
The `i18next/no-literal-string` lint fails the build on raw JSX text.

### Forward-only migration (schema + migration files)
**Source:** `src/persistence/migrations/002_world_v2.ts` + `index.ts` `runMigrations`.
**Apply to:** the v2→v3 migration stamps a COMPLETE valid empty `life` block; add a
`migrate_v2_v3.test.ts` proving a real v2 fixture migrates + validates against
`SaveEnvelopeV3` (mirrors `migrate_v1_v2.test.ts`). Re-freeze golden fixtures ADDITIVELY
only (empty `life` block + new checksum).

### Domain-layer purity (all `src/domain/events/*` + `src/domain/life/*`)
**Source:** the eslint `boundaries` rule (RESEARCH §Misassignment guard).
**Apply to:** NO imports from `stores`/`ui`/`persistence`/`platform` in any domain file —
they must run headless in `tools/balance-sim`. RNG is injected by the caller.

---

## No Analog Found

| File | Role | Data Flow | Reason / Mitigation |
|------|------|-----------|---------------------|
| `src/domain/events/engine.ts` (the EventEngine orchestrator) | service (pure) | event-driven | No existing data-driven event evaluator in the codebase. CLOSEST shape analog is `endOfSeasonDelta` (`(state, rng) → result`), but the eligibility-filter → weighted-pick → variant-pick → effect-apply pipeline is net-new. Build from RESEARCH §Architecture Diagram + Patterns 1-3. |
| `src/domain/events/readModel.ts` (flattened queryable state) | utility (pure) | transform | No prior read-model exists (Phase 1-2 read state directly). Net-new flattening of `life`+`player`+`world` into a condition-queryable record. RESEARCH §readModel guidance applies. |

Both are new architectural surfaces, but their conventions (pure, rng-injected, Zod-typed,
exhaustive-switch) are fully constrained by the shared patterns above — no invention needed.

---

## Metadata

**Analog search scope:** `src/persistence/`, `src/domain/{rng,economy,progression,career}/`,
`src/stores/`, `src/stores/commands/`, `src/content/`, `src/i18n/locales/en/`, `tools/`.
**Files scanned:** 11 source files read directly (schema.ts, 002_world_v2.ts,
migrations/index.ts, rng/index.ts, randomName.ts, scales.ts, careerStore.ts excerpts,
advanceMatchday.ts excerpts, leagueProvider.ts excerpts, balance-sim/invariants.ts excerpts,
events.json).
**Pattern extraction date:** 2026-05-21
