---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 07
subsystem: ui
tags: [world, liga, copas, seleccion, palmares, flashlist, dual-name, real-name-safety, segmented-selector, forward-fill]

# Dependency graph
requires:
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-04)
    provides: "5-tab shell; Mundo tab (rooted on a HubScreen placeholder)"
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-06)
    provides: "FlashList + memoized-row + read-seam + displayName-discipline patterns (timeline/drill-down)"
provides:
  - "EquipoMundo: the Mundo tab home — a 3-segment Liga/Copas/Selección pill selector (keeps the 5-tab bar) + a Roll-of-honour entry (D-05/CD-06)"
  - "LigaView: full league table (own row accent, relegation destructive) + league selector (other modeled leagues) + top-scorers block + Ballon d'Or ranking row (D-05)"
  - "worldStore.selectLiveSoFarScorers + selectLastGoldenBoot: the cheap CD-06 hybrid (player-league live-so-far over matchHistory; last-completed Golden Boot for others) — NO new cross-league engine"
  - "CopasView: collapsible domestic-cup + continental bracket columns (elimination destructive, own-club path accent) read over world.competitions"
  - "SeleccionView: re-homed call-up / qualifier / tournament surfaces with the inherited no-call-up empty state"
  - "PalmaresView + PalmaresYearBlock: forward-filling roll-of-honour FlashList (one Card per season, newest-first) reading buildPalmares over world.competitions + world.seasonAwards (D-13)"
  - "worldReadModel.buildPalmares / playerLeagueId: thin read-models over already-validated world state — no new game state"
affects: [04-08-a11y-perf]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "World views compose only existing primitives (Screen/Text/Card/Pill/ListRow/Glyph) + FlashList; all strings via t(); EVERY club/league/player/nation name via displayName() (INFRA-04)"
    - "The 3-section World tab is a single screen with a Pill-style segmented selector (role=tab/tablist), NOT 3 bottom tabs — keeps the 5-tab bar (D-05/CD-06)"
    - "CD-06 hybrid scorer surface: a cheap selectLiveSoFarScorers selector aggregates the player's own running goals/assists from world.matchHistory (player-matches-only, D-35) for the player's league; selectLastGoldenBoot reads the season-end awards for other leagues — no new cross-league scorer engine"
    - "Palmarés is a forward-filling read-model (buildPalmares) over world.competitions (resolved bracket trees, keyed worldCup.sN/continental.sN/domesticCup.L.sN) + world.seasonAwards (Ballon d'Or) — renders only seasons that exist, no pre-2025-26 backfill"
    - "Real-name safety guarded at TWO layers: the build-time sweep:realnames gate + a component-level palmaresRealNameSafety test asserting displayName() coverage (the G1 missing-entry → raw-id-fallback class)"

key-files:
  created:
    - src/ui/screens/world/EquipoMundo.tsx
    - src/ui/screens/world/LigaView.tsx
    - src/ui/screens/world/CopasView.tsx
    - src/ui/screens/world/SeleccionView.tsx
    - src/ui/screens/world/PalmaresView.tsx
    - src/ui/screens/world/PalmaresYearBlock.tsx
    - src/ui/screens/world/worldReadModel.ts
    - tests/ui/equipoMundo.test.tsx
    - tests/ui/palmaresRealNameSafety.test.ts
  modified:
    - src/stores/worldStore.ts
    - src/ui/navigation.tsx
    - src/i18n/locales/en/ui.json

key-decisions:
  - "Palmarés reads its winners from the LIVE world (world.competitions + world.seasonAwards) rather than the SQLite season summaries. The closed-season ClosedSeasonSummary only carries championPerLeague + awards (no continental/Euros/WC champion), whereas world.competitions holds the full resolved bracket trees for every cup AND world.seasonAwards holds the Ballon d'Or log — so a single read-model over the live world covers all five winner categories (league, continental, Euros, World Cup, Ballon d'Or) the D-13 spec requires, with no new game state (RESEARCH Open Question 3). Forward-fill falls out naturally: only seasons with a recorded competition/award surface."
  - "CD-06 live-so-far scorers are scoped to the PLAYER'S OWN running goals/assists, not a full league scorer table. world.matchHistory stores ONLY the user-player's matches (D-35), so a true live in-season cross-club scorer board is not derivable without a new engine (explicitly out of scope this phase). The honest hybrid: show the player's live-so-far line for their own league (tagged 'This season so far') and the last-completed-season Golden Boot for any other league (tagged 'Last season's Golden Boot'). Both winner names route through displayName()."
  - "The domestic-cup champion stands in as the per-league season title line on the Palmarés league row. world.competitions records a domesticCup champion per league per season (the D-13 title source the season gala already uses); a separate standalone league-champion ledger is not persisted in the live world, so the cup champion is the available league-level title signal — consistent with how buildClosedSeasonRecord populates championPerLeague from the gala's domesticCupChampions."
  - "Tasks 1 and 2 are one compile-coupled world slice (navigation imports both EquipoMundo and PalmaresView, and the Task-1 component test asserts navigation INTO Palmarés), so they were committed as two atomic commits in dependency order (Palmarés leaf first, then the Equipo-Mundo shell that navigates to it) rather than interleaved."

patterns-established:
  - "World screens live under src/ui/screens/world/*; a thin worldReadModel.ts owns the read-models (buildPalmares / playerLeagueId) so the views stay presentational"
  - "Segmented in-screen section switching uses a Pill-style selector (accessibilityRole tablist/tab) instead of nested navigators — the established way to add sub-sections without growing the bottom-tab bar"

requirements-completed: [UI-01, PERS-02]

# Metrics
duration: ~8min
completed: 2026-05-22
---

# Phase 4 Plan 07: Equipo-Mundo World Views & Forward-Filling Palmarés Summary

**The Mundo tab becomes the football-world slice: a 3-segment Liga/Copas/Selección selector (full league table with own-row accent + relegation destructive, a league selector, a cheap live-so-far scorer line + last-season Golden Boot hybrid, a Ballon d'Or row; collapsible cup/continental bracket columns; the re-homed national-team surfaces) plus a forward-filling Palmarés roll-of-honour — with EVERY club/league/player/nation name routed through the dual-name resolver and guarded by both the build-time real-name sweep and a dedicated component-level safety test.**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-05-22T09:41:32Z
- **Completed:** 2026-05-22T09:49:31Z
- **Tasks:** 3
- **Files created:** 9 · **Files modified:** 3

## Accomplishments

- **Task 1 — Equipo-Mundo selector + Liga / Copas / Selección (D-05/CD-06, UI-01):** `EquipoMundo` is the MundoStack home (replacing the 04-04 HubScreen placeholder): a 3-segment `Pill`-style selector (role `tablist`/`tab`) switches between Liga / Copas / Selección WITHOUT adding bottom tabs, and a "Roll of honour" `ListRow` routes to the Palmarés view. `LigaView` renders the active league's full table as a `FlashList` (the player's own row accent-highlighted, the bottom 3 relegation rows destructive-marked — the windowed-table idiom from hub.tsx generalized to a full table), a league selector across the modeled leagues (D-05), a top-scorers block, and a Ballon d'Or ranking row. The CD-06 hybrid lives in two `worldStore` selectors: `selectLiveSoFarScorers` aggregates the player's own running goals/assists from `world.matchHistory` (player-matches-only, D-35) for the player's league; `selectLastGoldenBoot` reads the season-end award for other leagues — no new cross-league engine. `CopasView` reads the resolved cup + continental bracket trees off `world.competitions` and renders them as collapsible round columns (eliminated side destructive, the player's club path accent). `SeleccionView` re-homes the call-up / qualifier / tournament surfaces with the inherited "No call-up yet." empty state. Every name routes through `displayName()`. `equipoMundo.test.tsx` (3 tests) covers selector-switch / Liga-own-row-accent + live scorers / Palmarés-navigation.
- **Task 2 — Forward-filling Palmarés (D-13, PERS-02):** `PalmaresView` is a `FlashList` of `PalmaresYearBlock` Cards, one per season with any recorded winner, newest-first. `worldReadModel.buildPalmares` pulls each league champion + continental + Euros + World Cup from `world.competitions` and the Ballon d'Or from `world.seasonAwards`, grouped by season — a thin read-model with NO new game state (RESEARCH Open Question 3). FORWARD-FILL ONLY: it renders whatever seasons exist (no pre-2025-26 backfill), and shows the "The records start now." empty state when none/only the current season exists. `PalmaresYearBlock` (React.memo) renders each winner as a `ListRow` (competition `Pill` + winner name via `displayName()` + trophy glyph) — never a raw id, never a real name.
- **Task 3 — Palmarés real-name-safety regression guard (INFRA-04, Pitfall 4):** `palmaresRealNameSafety.test.ts` (TDD; 2 tests) renders `PalmaresYearBlock` with known champion ids and asserts (a) each rendered winner equals the `displayName()` output, never a raw `club.*`/entity id and never a real name; (b) every champion-eligible id (league + continental + Euros + WC + Ballon d'Or) resolves to a DISTINCT dictionary entry (`displayName(id) !== id`) — the G1 coverage guard that fails on the Phase-2 missing-entry → raw-id-fallback leak class, complementing the build-time `sweep:realnames`.

## Task Commits

1. **Task 2: Forward-filling Palmarés view** — `964788d` (feat) — committed first as the compile leaf (navigation imports it; the Task-1 test navigates into it)
2. **Task 1: Equipo-Mundo selector + Liga/Copas/Selección** — `66fe3a6` (feat)
3. **Task 3: Palmarés real-name-safety regression guard** — `2e7e2d3` (test)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Palmarés winner source = the live world, not the SQLite season summaries**
- **Found during:** Task 2
- **Issue:** the plan's read_first points `PalmaresView` at `HistoryStore` season summaries (`championPerLeague` + `awards`). But `ClosedSeasonSummary` only carries `championPerLeague` (the domestic-cup champion per league, from the gala) + the `awards` array (ballonDor/leagueMvp/goldenBoot/nationalRanking). It does NOT carry the continental / Euros / World Cup champions that D-13 requires the palmarés to list — those live only in `world.competitions` (the resolved bracket trees) on the live world, never flushed into the closed-season summary.
- **Fix:** built `buildPalmares` over the LIVE world (`world.competitions` for league/continental/Euros/WC champions + `world.seasonAwards` for the Ballon d'Or). This is a strictly richer source that covers all five D-13 winner categories with no new game state, and forward-fill falls out naturally (only seasons with a recorded competition/award surface). The plan's intent — "build a thin read-model if the data is scattered across competition keys, no new game state (RESEARCH Open Question 3)" — is satisfied; the read just sources the live world rather than the history summaries.
- **Files modified:** src/ui/screens/world/worldReadModel.ts, src/ui/screens/world/PalmaresView.tsx
- **Verification:** typecheck 0; equipoMundo Palmarés-navigation test renders the season block + Ballon d'Or winner via displayName(); sweep:realnames green.
- **Committed in:** `964788d`

**Total deviations:** 1 (Rule 3 — blocking, a data-source correction). No architectural changes; no new game state; no scope creep. The CD-06 scorer scope (player's-own live-so-far + last-season Golden Boot) follows the plan/UI-SPEC recommendation verbatim.

## Known Stubs

None. The world views read real live world state (league tables, competition bracket trees, season awards, match history) and the Palmarés reads the real `world.competitions` + `world.seasonAwards`. The Palmarés winner `ListRow`s are non-navigating (`onPress: () => undefined`) by design — a roll-of-honour entry is informational, not a drill-down target this phase; this is intentional, not a stub blocking the plan's goal.

## Threat Flags

None — no new security-relevant surface beyond the plan's `<threat_model>`.
- **T-04-07-01 / T-04-07-02 (real-name / raw-id leakage through palmarés + league/scorer/Selección rows):** mitigated — every club/league/player/nation name in all five world views + the palmarés routes through `displayName()`; `sweep:realnames` is green; `palmaresRealNameSafety.test.ts` adds the component-level G1 coverage guard.
- **T-04-07-03 (untrusted history/world rows):** unchanged — the read-models build over the already-Zod-validated `WorldStateV2` shape; no new game state, no new on-disk read path.

## Verification

- `tests/ui/equipoMundo.test.tsx` — Liga own-row accent + live-so-far scorers; the 3-segment selector switches Liga→Copas (continental bracket)→Selección (no-call-up empty state); the Roll-of-honour entry navigates to Palmarés rendering the season block (3 tests, green).
- `tests/ui/palmaresRealNameSafety.test.ts` — each winner renders the `displayName()` output (no raw id / real name); every champion-eligible id resolves to a distinct dictionary entry (2 tests, green).
- Full suite: **88 suites / 497 tests pass** (was 492; +5). `npm run typecheck` exit 0. `npm run lint` exit 0 (a11y gate; only pre-existing global boundaries-plugin deprecation notices). `npm run sweep:realnames` green ("OK: no real names in release bundle") — the load-bearing INFRA-04 gate.

## Self-Check: PASSED

- Created files verified present: `src/ui/screens/world/{EquipoMundo,LigaView,CopasView,SeleccionView,PalmaresView,PalmaresYearBlock,worldReadModel}.{tsx,ts}`, `tests/ui/{equipoMundo,palmaresRealNameSafety}.test.{tsx,ts}`.
- Commits verified in `git log`: `964788d`, `66fe3a6`, `2e7e2d3`.
- typecheck 0; lint 0; full test 497 passed; sweep:realnames green.

---
*Phase: 04-persistence-hardening-bitlife-ui-shell*
*Completed: 2026-05-22*
