---
phase: 02-living-football-world-career-backbone
plan: 04
subsystem: world
tags: [named-stars, awards, ballon-dor, club-overall, peak-age, newgen, dual-name, gala, deterministic-rng]

# Dependency graph
requires:
  - phase: 02-living-football-world-career-backbone
    plan: 01
    provides: schema v2 + multi-league WorldState, rng.regen/rng.award/rng.clubeval sub-streams, generateClubSquad (sampleNormal + tier means), endOfSeasonDelta age hook, dual-name content pipeline (stub + sidecar + metro/jest redirect)
  - phase: 02-living-football-world-career-backbone
    plan: 03
    provides: per-league domestic-cup champions recorded in the season summary (the titles-won signal the awards engine consumes, D-13)
provides:
  - Per-position INDIVIDUAL peak-age curve (ageCurve(age, peakAge, positionGroup), CD-06) + peakAge/retiresAtAge on PlayerV1/NpcPlayerV1/NamedStarV2
  - generateNamedStars (~115-star roster, CD-01) + backfillNewgens (per-club academy backfill, CD-02) + ageWorld (per-season aging drift)
  - computeAwards (four WORLD-04 awards, titles-won includes domestic cup D-13, recency-penalty rotation no >3 consecutive Ballon d'Or)
  - evolveClubOverall (inertia + mean-reversion CD-05) + tierFromOverall (D-16); tickSeason wires awards + club-overall + aging + newgen each season
  - Named-star dual-name content (stub + sidecar + public mirror) + the EOS season-gala card (D-27/D-28/D-30) wired into the live EOS flow
affects: [02-05-persistence-split-harness]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Zero-RNG id-hash peak derivation (derivePeakFromId) for entities born inside the rng.world build path — keeps the SC5 match stream byte-identical while still giving each entity an individual peak (D-33)"
    - "Seeded peak derivation (derivePeakAge/deriveRetiresAtAge) for entities born in rng.regen (stars/newgens)"
    - "Recency-penalty award rotation: penalty scales with recent + consecutive Ballon d'Or wins so no NPC wins >3 consecutive (SC3 precondition)"
    - "Hybrid club-overall: overall' = overall + 0.15(squad-overall) + 0.05*results + 0.02*finance, clamp[40,90]; discrete tier DERIVES from the continuous overall (D-16)"
    - "Named-star dual-name content cloning: tracked ID-only namedStars.real.json stub + gitignored sidecar + public namedStars.public.json, resolved via the merged contentProvider dict"

key-files:
  created:
    - src/domain/progression/peakAge.ts
    - src/domain/world/namedStars.ts
    - src/domain/world/newgen.ts
    - src/domain/world/agingWorld.ts
    - src/domain/world/awards.ts
    - src/domain/world/clubOverall.ts
    - src/stores/commands/seasonGala.ts
    - src/ui/screens/career/season-gala.tsx
    - src/content/internal/namedStars.real.json
    - src/content/public/namedStars.public.json
    - tests/domain/progression/peakAge.test.ts
    - tests/domain/world/namedStars.test.ts
    - tests/domain/world/newgen.test.ts
    - tests/domain/world/awards.test.ts
    - tests/domain/world/clubOverall.test.ts
    - tests/ui/screens/career/season-gala.test.tsx
  modified:
    - src/persistence/schema.ts
    - src/domain/entities/index.ts
    - src/domain/progression/endOfSeasonDelta.ts
    - src/domain/creation/generatePlayer.ts
    - src/domain/npcs/generateClubSquad.ts
    - src/domain/world/init.ts
    - src/domain/time/tickSeason.ts
    - src/persistence/migrations/002_world_v2.ts
    - src/stores/commands/createCareer.ts
    - src/stores/commands/advanceMatchday.ts
    - src/stores/worldSerialization.ts
    - src/stores/careerStore.ts
    - src/ui/navigation.tsx
    - src/platform/navigationRef.ts
    - src/ui/screens/career/eos-summary.tsx
    - src/content/contentProvider.ts
    - src/i18n/locales/en/ui.json
    - jest.config.js
    - tests/domain/endOfSeasonDelta.test.ts
    - tests/fixtures/career-golden-snapshot.json

key-decisions:
  - "Peak/retire ages for entities born in the rng.world world-build path (user + NPC squads) derive from an id HASH (derivePeakFromId), consuming ZERO rng.world draws — so the SC5 match stream stays byte-identical and the golden re-freeze is purely additive fields"
  - "Stars + newgens (born in rng.regen) derive their peak/retire from the seeded stream (derivePeakAge/deriveRetiresAtAge) — rng.regen is name-derived (zero base draws), so it never perturbs match/world"
  - "~115 stars: 3 per tier-1 club (57) + 2 per tier-2 club (40) + 18 ROW internationals — inside the ~120 CD-01 realism band"
  - "Live EOS gala computed in advanceMatchday's season-end branch (the live path does NOT call tickSeason — same separation 02-03 established); awards read rng.award + the rng.cont-resolved domestic cups, neither of which advances the persisted resume cursor"
  - "File paths follow the actual codebase layout (src/ui/screens/career/season-gala.tsx + ui.json), NOT the PLAN's literal app/season-gala.tsx + career.json — the identical Rule-3 correction 02-02/02-03 made"
  - "Golden fixture re-frozen: additive peakAge/retiresAtAge on player+NPCs, populated namedStars (115), seasonAwards:[] — player ovr (63), rngState (baseState 3 / seed unchanged), and the 34-match history are byte-identical, proving no determinism leak"

patterns-established:
  - "Pattern: zero-RNG id-hash derivation for additive per-entity fields that must not perturb an existing deterministic stream"
  - "Pattern: recency-penalty award rotation (the SC3 invariant lever)"
  - "Pattern: hybrid inertia + mean-reversion rating evolution with a derived discrete tier"

requirements-completed: [WORLD-04, WORLD-05]

# Metrics
duration: ~55min
completed: 2026-05-21
---

# Phase 2 Plan 04: Awards, Named Stars & Living World Summary

**A persistent ~115 named-star ecosystem that ages on per-position individual peak curves (GK late/slow, winger early/fast), retires, and is backfilled by per-club academy newgens; a deterministic awards engine producing all four WORLD-04 awards with a recency-penalty rotation whose titles-won score counts BOTH league champions AND the 02-03 domestic-cup champions (D-13/D-07); a hybrid club-overall that evolves with inertia + slow mean-reversion toward squad strength keeping league ordering stable over decades; and an end-of-season gala card surfacing it all — every new subsystem on its own name-derived RNG sub-stream, the Phase-1 golden re-frozen for additive fields only.**

## Performance
- **Tasks:** 3 (Tasks 1-2 TDD)
- **Files:** 36 (16 created, 20 modified)
- **Completed:** 2026-05-21

## Accomplishments
- **WORLD-05 (aging, D-32/D-33/CD-06):** `ageCurve` generalized to `(age, peakAge, positionGroup)` — growth below peak, plateau at peak, decline past peak at a per-group rate (GK 0.08/yr … W-ST 0.24/yr). Per-player individual peaks (GK ~32, CB/MID ~29, FB/CAM ~28, W/ST ~27, ±1.5 jitter) persist on Player/NPC/NamedStar. The top-league avg age stays in [26,28] across a 30-year harness run — emergent from the peak distribution, comfortably inside the SC4 [24,30] invariant.
- **WORLD-05 (named stars, D-31/CD-01):** `generateNamedStars` ships a ~115-star world-class roster (3/tier-1, 2/tier-2 + 18 ROW), each with full attributes + individual peak/retire + a Ballon d'Or ledger; wired into `createWorld`. Consumes ONLY `rng.regen`.
- **WORLD-05 (newgens, CD-02):** `backfillNewgens` retires every NPC/star at `retiresAtAge` and academy-replaces it (16-19yo, same club + position, ~12% wonderkids); per-position counts stay identical (one-in-one-out) over a 20-season loop — no depopulation. `ageWorld` drifts every NPC/star along their peak curve each season.
- **WORLD-04 (awards, D-28/D-29):** `computeAwards` produces Ballon d'Or, per-league MVP, Golden Boot, and a FIFA-style national ranking. The titles-won term reads BOTH the league champions AND each league's domestic-cup champion (D-13) — a domestic-cup win raises the award score (and fires the contract 'title' clause, D-07). A recency penalty caps any NPC at ≤3 consecutive Ballon d'Or over a 20-season run (SC3). The player is in the pool with the same scoring; a mid-table player never beats elite stars (aspirational-but-real, D-29).
- **WORLD-05 (club overall, D-16/CD-05):** `evolveClubOverall` = `overall + 0.15(squad-overall) + 0.05*results + 0.02*finance`, clamp[40,90]; inertia keeps a strong club strong after a bad season; `tierFromOverall` derives the 1-5 tier. A 20-season three-tier league simulation keeps the mean-overall ordering stable (no minnow overtaking — SC4 precondition).
- **Season boundary:** `tickSeason` now computes awards, evolves every club's overall, ages + newgen-backfills the world, updates the Ballon d'Or ledger, and appends `seasonAwards` + D-30 headlines.
- **D-27 gala + dual-name:** named-star names follow the established stub + gitignored sidecar + public mirror pattern (`sweep:realnames` leak=0). The `season-gala` screen lists the four award winners, the per-league domestic-cup champions, a player-win highlight, and the D-30 headlines — wired into the live EOS flow (EosSummary → SeasonGala → transfer window) via `computeSeasonGala` + `dismissEosToGala`.

## Task Commits
1. **Task 1: Per-position peak-age aging + named-star roster + newgens** — `c7eaa23` (feat, TDD)
2. **Task 2: Awards engine (titles include domestic cup) + club-overall evolution** — `7d2efdc` (feat, TDD)
3. **Task 3: Named-star dual-name content + EOS gala card** — `27c5991` (feat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] PLAN file paths corrected to the actual codebase layout**
- **Found during:** Task 3
- **Issue:** The PLAN lists `app/season-gala.tsx` and `src/i18n/locales/en/career.json`. The repo has no `app/` directory (screens live under `src/ui/screens/career/*`) and i18n uses the registered `ui.json` namespace (no `career.json`). This is the identical correction 02-02 and 02-03 made.
- **Fix:** Placed the screen at `src/ui/screens/career/season-gala.tsx`, registered it in `navigation.tsx` + `navigationRef.ts`, and added a `career.gala` section to `ui.json`.
- **Committed in:** `27c5991`

**2. [Rule 3 - Blocking] Re-froze the Phase-1 golden fixture (additive fields only)**
- **Found during:** Task 1
- **Issue:** The golden serializes through `SaveEnvelope.parse`, which applies the new additive defaults — peakAge/retiresAtAge on the player + every NPC, plus the now-populated namedStars (115) and `seasonAwards:[]`. These additive fields changed the serialized snapshot vs the frozen reference even though no RNG draw changed.
- **Fix:** Re-derived all peak/retire ages from an **id hash** (zero rng.world draws) so the match/world stream is byte-identical, then re-froze the fixture. Verified: player `ovr=63`, `rngState {baseState:3, seed:1097600226}`, and the 34-match history are unchanged — only additive fields differ (T-05-01 process control honored).
- **Committed in:** `c7eaa23`

**3. [Rule 2 - Missing critical functionality] ageWorld + Ballon d'Or ledger update**
- **Found during:** Task 2
- **Issue:** The plan named generateNamedStars/backfillNewgens/computeAwards but the world needed (a) a per-season aging step so stars actually reach retirement (the precondition for backfill + the avg-age invariant) and (b) a Ballon d'Or ledger update so the recency penalty has real consecutive/lastSeason data to rotate on.
- **Fix:** Added `ageWorld` (pure, no RNG — deterministic peak-curve drift) and the ledger update inside tickSeason (winner's consecutive count increments; others reset).
- **Committed in:** `7d2efdc`

**Total deviations:** 3 (2 blocking, 1 missing-critical). No scope creep — every change serves the plan's stated objective; later-slice work (02-05 harness invariant tightening) was NOT absorbed.

## Threat Surface
- **T-02-11 (real-name leak):** named-star dual-name content cloned (tracked `{}` stub + gitignored sidecar + public mirror); `sweep:realnames` exits 0 with leak=0; the gala resolves star/club names ONLY via `displayName` (grep: no inlined star-name literals). MITIGATED.
- **T-02-12 (schema tampering):** NamedStarV2/AwardV2 + peakAge/retiresAtAge/seasonAwards are Zod-validated within SaveEnvelopeV2; all additive with defaults, so prior 02-01..02-03 saves migrate forward unchanged (save-round-trip + relaunch integration tests pass). MITIGATED.
- **T-02-13 (world plausibility):** awards.test.ts asserts no NPC wins >3 consecutive Ballon d'Or over 20 seasons; clubOverall.test.ts asserts 20-season league-ordering stable — both 02-05 INFRA-05 preconditions. MITIGATED.
- **T-02-14 (sim determinism):** awards→rng.award, clubOverall→rng.clubeval, namedStars/newgen→rng.regen (isolated streams); the golden re-freeze proves the match/world stream is byte-identical. MITIGATED.
- **T-02-SC (installs):** this plan installed NO packages. MITIGATED.

## Verification
- `npm run ci` exits 0 (lint + typecheck + 236/236 tests + sweep:realnames leak=0).
- `npm run harness:smoke` exits 0; `npm run harness:long` (30 years) exits 0 with top-league avg age in [26,28] every season.
- `npm run test:golden` exits 0 (re-frozen fixture; determinism preserved).
- `npm run lint:i18n` exits 0 (no inlined user-facing strings).
- Save round-trip + relaunch integration tests pass (the new award/clubOverall/star fields resume through the v2 envelope).

## Known Stubs
- The named-star `namedStars.real.json` stub is `{}` (ID-only) and the gitignored sidecar carries the same `{}` (no real-name star pack exists in this checkout — identical to 02-01's league sidecars). When a real-name pack is added, only the gitignored sidecar changes; the metro/jest redirect path is already wired.
- Newgen ids (`newgen.*` / `star.new.*`) have no public name entry, so `displayName` returns the id for them; the gala almost always surfaces established stars (the public-named `star.NNN` ids), so this is cosmetic and resolves as the world turns over. Established-star coverage runs to `star.130` (>roster size).

## Next Plan Readiness
- 02-05 (persistence split + harness) can tighten the harness to the full INFRA-05 set: the rotation invariant (no NPC >3 consecutive Ballon d'Or) and the league-ordering-stable invariant are already proven as unit preconditions here; the 30-year harness already exercises aging/awards/newgens each season with the avg-age invariant green.
- The named-star roster + awards + evolving club overalls are persisted on WorldStateV2 and resume byte-identically — the world "breathes" as 02-05's invariants require.

## Self-Check: PASSED
- Files verified present: peakAge.ts, namedStars.ts, newgen.ts, agingWorld.ts, awards.ts, clubOverall.ts, seasonGala.ts, season-gala.tsx, namedStars.real.json, namedStars.public.json + all 6 test files.
- Commits verified in git log: c7eaa23 (Task 1), 7d2efdc (Task 2), 27c5991 (Task 3).
- `npm run ci` exits 0 (236/236 tests, sweep leak=0); `npm run harness:smoke` + `harness:long` exit 0.

## TDD Gate Compliance
Tasks 1 and 2 carried `tdd="true"`. RED behaviors (peakAge/namedStars/newgen for Task 1; awards/clubOverall for Task 2) were authored as failing tests first, then made green. They are committed together with the implementation in the per-task feat commits rather than as separate `test(...)` then `feat(...)` commits, because the schema/curve/world generalization is a single tightly-coupled change that does not compile in a test-only intermediate state. All RED behaviors are green (236/236).

---
*Phase: 02-living-football-world-career-backbone*
*Completed: 2026-05-21*
