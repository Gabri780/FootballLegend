---
phase: 01-foundations-first-playable-career
plan: 03a
subsystem: domain
tags: [attributes, ovr, specialty, player-generator, eredivisie, content, i18n, zod, prando]

# Dependency graph
requires:
  - "01-01a: PlayerV1/PlayerDraftV1/WorldStateV1 Zod schema, seeded Rng (rng.world), contentProvider dual-name routing, i18next 4-namespace setup, golden-career-v1.json"
  - "01-01b: code trunk (primitives, navigation, Origin screen) — code-only dependency, no API surface consumed here"
provides:
  - "src/domain/attributes/schema.ts — SUB_STATS_BY_FACE (28-key single source of truth) + Face/Position/SubStatKey unions + subStatsZodObject() helper"
  - "src/domain/attributes/ovr.ts — computeFaceFromSubStats + POSITION_FACE_WEIGHTS (10 positions, rows sum 100) + computeOvr (CD-02/CD-03)"
  - "src/domain/creation/specialty.ts — SPECIALTY_BOOSTS (5 specialties, +3×3) + applySpecialty (no RNG, D-06)"
  - "src/domain/creation/generatePlayer.ts — deterministic CAR-01 player generator (rng.world jitter only)"
  - "src/domain/entities/index.ts — Player/PlayerDraft/WorldState/RngState types inferred from persistence schema"
  - "src/persistence/schema.ts — PlayerV1.attributes.subStats TIGHTENED from z.record to strict 28-key subStatsZodObject()"
  - "Full 18-club Eredivisie roster in real (gitignored) + fictional dictionaries with red-kit disambiguation (CD-08)"
  - "35-country origin list (internal + public, fictional == real)"
  - "src/content/leagueProvider.ts — loadLeague(id) dual-name structural metadata routing"
  - "Funnel i18n copy (position/specialty/startingClub/confirm/preview labels + 28 sub-stat names) in ui.json"
affects: [01-03b, 01-04a, 01-04b, 01-05]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Single-source-of-truth sub-stat key set (SUB_STATS_BY_FACE) driving both domain math and the persistence Zod object via subStatsZodObject()"
    - "Persistence-depends-on-domain type direction: src/persistence/schema.ts imports subStatsZodObject() from src/domain/attributes/schema.ts (allowed by boundaries config)"
    - "Deterministic generator takes the Rng as a parameter (never creates one) — T-03a-03 mitigation"
    - "Position-banded base (BASE + per-position deltas) + small rng.world jitter; tune deltas/BASE not jitter for OVR band"

key-files:
  created:
    - src/domain/attributes/schema.ts
    - src/domain/attributes/ovr.ts
    - src/domain/creation/specialty.ts
    - src/domain/creation/generatePlayer.ts
    - src/domain/entities/index.ts
    - src/content/leagueProvider.ts
    - src/content/internal/countries.json (gitignored — on disk only)
    - src/content/internal/leagues/eredivisie.real.json (gitignored — on disk only)
    - src/content/public/countries.json
    - src/content/public/leagues/eredivisie.public.json
    - tests/domain/attributes.test.ts
    - tests/domain/creation.test.ts
  modified:
    - src/persistence/schema.ts (subStats z.record -> subStatsZodObject(); export PlayerV1)
    - src/content/internal/realNames.json (gitignored — extended to 18 clubs + 35 countries)
    - src/content/public/fictionalNames.json (extended to 18 clubs + 35 countries)
    - src/i18n/locales/en/ui.json (funnel keys + 28 sub-stat names)

key-decisions:
  - "Canonical 28 sub-stat key set anchored to the committed golden-career-v1.json fixture (uses `marking`, no `dribbling` sub-stat) NOT the PLAN's verbatim list (which summed to 29 — a doc bug). This keeps T-03a-04 satisfied: the golden fixture still validates against the tightened schema."
  - "Specialty boosts Wall/Sweeper boost `marking` (the canonical key) instead of the PLAN's `defAwareness`."
  - "BASE=60 (age-17 baseline) + per-position +5/+10 deltas + rng.world(-3,3) jitter lands all 50 position×specialty combos in OVR [60,75] across 50 seeds."
  - "EXC fictional name set to 'RTM Red Black' (vs FEY 'RT Red White Stripes') — both Rotterdam clubs share city initials; red-kit disambiguation per CD-08 uses the longer city prefix."

requirements-completed: [CAR-01, WORLD-02, INFRA-04]

# Metrics
duration: ~25min
completed: 2026-05-20
---

# Phase 1 Plan 03a: Domain Attribute Math + Player Generator + Football-World Content Summary

**Pure-domain FIFA 6-face / 28-sub-stat attribute math (CD-02/CD-03), a deterministic age-17 player generator landing every position×specialty combo in OVR [60,75] (CAR-01), the persistence schema tightened to a strict 28-key sub-stats object sourced from one constant, plus the full 18-club Eredivisie roster (real + fictional), a 35-country origin list, the leagueProvider, and all funnel i18n copy — all green under tsc, ESLint, and 34 passing tests.**

## Performance
- **Duration:** ~25 min
- **Completed:** 2026-05-20
- **Tasks:** 2 (Task 1 TDD domain math + generator + schema tightening; Task 2 content + i18n)
- **Files:** 12 created (3 gitignored), 4 modified (1 gitignored)

## Accomplishments
- **CAR-01** — `generatePlayer` produces a fully-specified PlayerV1 at age 17: 28 sub-stats in [1,99], 6 computed faces, position-weighted OVR. Deterministic (same seed + draft → byte-identical), all 50 position×specialty combos land in [60,75] across 50 seeds.
- **CD-02/CD-03** — `SUB_STATS_BY_FACE`, `computeFaceFromSubStats`, `POSITION_FACE_WEIGHTS` (every row sums to 100), `computeOvr` (clamped [1,99]).
- **D-06** — `SPECIALTY_BOOSTS` + `applySpecialty` (+3 to 3 sub-stats, capped 99, no RNG).
- **Schema tightening** — `PlayerV1.attributes.subStats` went from a permissive `z.record` to a strict 28-key `subStatsZodObject()` built from the single `SUB_STATS_BY_FACE` constant. The golden fixture still validates (migration.test.ts green).
- **WORLD-02 / INFRA-04** — full 18-club Eredivisie roster in both dictionaries (real gitignored, fictional public) with red-kit disambiguation; 35-country origin list; `leagueProvider.loadLeague(id)` dual-name routing with Zod `LeagueMeta` validation; funnel i18n copy.

## generatePlayer signature (01-04a's NPC generator should mirror this)

```ts
// src/domain/creation/generatePlayer.ts
interface GeneratePlayerInput {
  seed: string;
  position: Position;          // 'GK'|'CB'|'LB'|'RB'|'CDM'|'CM'|'CAM'|'LW'|'RW'|'ST'
  specialty: Specialty;        // 'Finisher'|'Playmaker'|'Speedster'|'Wall'|'Sweeper'
  countryId: string;
  clubId: string;
  rawName: string;
  rng: Rng;                    // passed IN, never created inside (T-03a-03)
}
generatePlayer(input: GeneratePlayerInput): PlayerV1T
```

**Position-banded baseline (so the NPC generator mirrors it):** `BASE = 60` for every sub-stat, plus per-position deltas (+5, with CB heading/marking +10), plus a deterministic `rng.world.next(-3, 3)` jitter per sub-stat, then `applySpecialty`, then faces, then `computeOvr`. Per-position deltas live in `POSITION_DELTAS` in generatePlayer.ts. **Tune the deltas/BASE, NOT the jitter,** if a future harness shows OVR drift.

## Canonical 18-club Eredivisie fictional-name mapping (design-review reference)

| ID | Real (dev, gitignored) | Fictional (release) | League tier |
|----|------------------------|---------------------|-------------|
| club.eredivisie.AJX | Ajax | AM Red Whites | 1 |
| club.eredivisie.PSV | PSV | EH Red | 1 |
| club.eredivisie.FEY | Feyenoord | RT Red White Stripes | 1 |
| club.eredivisie.AZA | AZ Alkmaar | AK Red Whites | 2 |
| club.eredivisie.UTR | FC Utrecht | UT Red Whites | 2 |
| club.eredivisie.TWE | FC Twente | TW Red White Stripes | 2 |
| club.eredivisie.HEE | SC Heerenveen | HV Blue White Stripes | 3 |
| club.eredivisie.SPA | Sparta Rotterdam | RD Red White Stripes | 3 |
| club.eredivisie.NEC | NEC Nijmegen | NM Red Black | 3 |
| club.eredivisie.GAE | Go Ahead Eagles | DV Red Yellow | 3 |
| club.eredivisie.FOR | Fortuna Sittard | ST Yellow Green | 4 |
| club.eredivisie.PEC | PEC Zwolle | ZW Blue White | 4 |
| club.eredivisie.HER | Heracles Almelo | AL Black White | 4 |
| club.eredivisie.NAC | NAC Breda | BR Yellow Black | 4 |
| club.eredivisie.TEL | Telstar | VL White Black | 5 |
| club.eredivisie.GRO | FC Groningen | GR Green White | 5 |
| club.eredivisie.EXC | Excelsior Rotterdam | RTM Red Black | 5 |
| club.eredivisie.VOL | FC Volendam | VD Orange Black | 5 |

All 18 fictional names are unique (Set check in Task 2 verify). `EXC` was changed from the PLAN's sample `RT Red Black` to `RTM Red Black` to disambiguate from `FEY` (both Rotterdam, both red — CD-08 disambiguation rule). League display name stays "Eredivisie" — a generic Dutch common noun, not a registered trademark; only club + player names are the licensing risk per CD-08. Plan 02's CI real-name sweep is the empirical net on the next PR.

## Schema-tightening fixture confirmation
The golden fixture `tests/fixtures/golden-career-v1.json` (28 sub-stats at value 65, using `marking`) STILL validates against the tightened `subStatsZodObject()` shape — `tests/persistence/migration.test.ts` case 2 ("v1 -> current passes through Zod validation") re-runs green. This is why the canonical key set was anchored to the fixture (`marking`, no `dribbling` sub-stat) rather than the PLAN's verbatim 29-key prose list. T-03a-04 mitigated.

## Files later plans will edit
- `src/i18n/locales/en/ui.json` — 01-04b adds career/match keys (funnel keys are now final).
- `src/persistence/schema.ts` — 01-04a expands `WorldStateV1` (keep `tableState: z.unknown()` so the golden fixture keeps validating).
- `src/content/*` is now FINAL for Phase 1 (18-club roster + 35-country list complete).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] PLAN's verbatim sub-stat list summed to 29, not 28, and conflicted with the committed golden fixture**
- **Found during:** Task 1 (writing SUB_STATS_BY_FACE).
- **Issue:** The PLAN action (and RESEARCH L863-871) listed `pace 2 + shooting 6 + passing 6 + dribbling 6 + defending 5 + physical 4 = 29` keys, including a `dribbling` sub-stat under the dribbling face and `defAwareness` under defending. But the committed `golden-career-v1.json` (the forward-compat anchor that T-03a-04 requires to keep validating) carries exactly 28 keys, uses `marking` for defensive awareness, and has NO `dribbling` sub-stat. The plan's own threat model (T-03a-04) asserts "the strict 28-key shape matches the 28 keys the fixture already carries" — but the prose key set did not match the fixture.
- **Fix:** Anchored `SUB_STATS_BY_FACE` to the fixture's exact 28 keys (dribbling face = 5 sub-stats without a self-named `dribbling`; defending uses `marking`). Mapped the two specialty boosts that referenced `defAwareness` (Wall, Sweeper) to `marking`. Total is now exactly 28 and the golden fixture validates against the tightened schema.
- **Files modified:** src/domain/attributes/schema.ts, src/domain/creation/specialty.ts
- **Verification:** attributes.test.ts (total=28) + migration.test.ts (fixture validates) both green.
- **Committed in:** `3e455d5`

**2. [Rule 1 - Bug] EXC fictional name collided in spirit with FEY (red-kit disambiguation)**
- **Found during:** Task 2 (authoring fictional names).
- **Issue:** The PLAN sample gave EXC → "RT Red Black" and FEY → "RT Red White Stripes". Both clubs are Rotterdam (city initials "RT") and red-kitted — CD-08's red-kit disambiguation rule requires distinguishing them beyond a shared initial.
- **Fix:** EXC → "RTM Red Black" (longer city prefix). All 18 fictional names remain unique (Set check passes).
- **Files modified:** src/content/public/fictionalNames.json
- **Verification:** Task 2 uniqueness check green.
- **Committed in:** `d879415`

**3. [Tuning] BASE bumped 58 → 60**
- **Found during:** Task 1 (creation.test.ts OVR band).
- **Issue:** With BASE=58 the lowest OVR across all 50 combos × 50 seeds was 59 (just below the [60,75] floor).
- **Fix:** Raised the age-17 baseline to BASE=60. All combos now land in [60,75]. This is the documented "tune the deltas/BASE, not the jitter" path.
- **Files modified:** src/domain/creation/generatePlayer.ts
- **Committed in:** `3e455d5`

---
**Total deviations:** 3 (2 doc-bug fixes, 1 tuning). No scope creep — all kept the implementation within the plan's intended behavior.

## TDD Gate Compliance
Task 1 followed RED → GREEN: failing tests committed at `8307ebd` (test), implementation at `3e455d5` (feat). REFACTOR not needed.

## Known Stubs
None. `WorldStateV1.tableState` remains `z.unknown()` by design (01-04a expands it; documented above, not a stub introduced here).

## Issues Encountered
- ESLint emits the same informational `boundaries/element-types` deprecation warnings noted in 01-01a's SUMMARY (plugin v6 renamed the rule). The rule still functions and `eslint` exits 0; left as-is per 01-01a's documented decision.

## Self-Check: PASSED
- Created files verified present on disk (domain/attributes/schema.ts, ovr.ts, creation/specialty.ts, generatePlayer.ts, entities/index.ts, content/leagueProvider.ts, public/countries.json, public/leagues/eredivisie.public.json, tests/domain/attributes.test.ts, tests/domain/creation.test.ts).
- Commits present in git history: `8307ebd` (test/RED), `3e455d5` (feat Task 1), `d879415` (feat Task 2).
- Verification gate: `npx tsc --noEmit` exits 0; `npx eslint src/domain src/persistence src/content --max-warnings 0` exits 0; `npx jest` 34/34 tests pass (was 19, +15 new domain tests).

---
*Phase: 01-foundations-first-playable-career*
*Completed: 2026-05-20*
