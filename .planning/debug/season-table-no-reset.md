---
slug: season-table-no-reset
status: resolved
trigger: "Season rollover bug: advancing into a new season does not reset the league table standings to zero; points carry over from the previous season."
created: 2026-05-21
updated: 2026-05-21
---

# Debug Session: season-table-no-reset

## Symptoms

- expected: At the start of each new season, every club's league table row resets to 0 — 0 points, 0 played, 0 W/D/L, 0 GF/GA. Every team begins the new season level.
- actual: After advancing from season 1 into season 2, the league table points did NOT reset to zero. Standings continued accumulating on top of the previous season's totals.
- errors: None reported — no crash, no LogBox error. Pure logic/state defect in the season-rollover path.
- timeline: Observed during Phase 2 on-device UAT on the Pixel_4 dev-client (2026-05-21), immediately after advancing into season 2.
- reproduction: Start or continue a career → advance matchday-by-matchday through a full season to the end-of-season boundary → advance into the next season → open the league table → prior-season points are still present instead of 0.

## Suspected area

The season-tick / new-season initialization path. Confirmed: the per-season league table (`LeagueState.table`) was never re-initialized to a zeroed table on the season boundary.

## Evidence

- timestamp: 2026-05-21 — `src/domain/time/tickMatchday.ts` advances the calendar via `league.calendar.advance()` (which correctly rolls to {season N+1, week 1} at the final matchday) and applies results via `applyResultsToTable(league.table, results)`, but carries the SAME accumulated `table` forward. No reset step exists.
- timestamp: 2026-05-21 — `src/domain/time/calendar.ts` `Calendar.advance()` correctly resets the calendar (fresh fixtures, season+1, week 1) but does NOT (and cannot — it doesn't own the table) reset standings.
- timestamp: 2026-05-21 — `src/stores/commands/advanceMatchday.ts` (live path) EOS branch decrements contract / rolls currentDate / flushes the closed season, but never resets the league table. `applyTickResult` in `src/stores/worldStore.ts` just splices the returned LeagueState back — carrying the stale table.
- timestamp: 2026-05-21 — `src/domain/time/tickSeason.ts` (batch path) has the same defect, but reads the COMPLETED final table (tableWinnerId, leagueChampions, club-evolution finish positions) right after the season loop — so any reset must NOT destroy the just-completed table.
- timestamp: 2026-05-21 — existing `tests/integration/fullSeason.test.ts` asserted `played === 34` AFTER rollover, encoding the bug as expected behavior for the boundary tick (the completed table is correct there; the carry-over surfaces on the NEXT matchday).

## Eliminated

- The 02-05 MMKV→SQLite closed-season flush — it only moves player match history to SQLite; it does not touch and is not responsible for the live league table state.
- The `Calendar` class — it rolls the season correctly; the defect is purely in table lifecycle, which the calendar does not own.

## Current Focus

- hypothesis: CONFIRMED — the new-season setup carried the previous season's accumulated table rows instead of resetting each club to a zeroed row, because no code path zeroes `LeagueState.table` on the season boundary.
- next_action: (resolved)

## Resolution

- root_cause: The league `table` (`LeagueState.table`) is never reset across a season boundary. `tickMatchday` advances the calendar (which rolls the season at the final matchday) but carries the accumulated table forward, so the new season's matchdays accumulate on top of the prior season's points/W/D/L/GF/GA/played.
- fix: In `src/domain/time/tickMatchday.ts`, reset the table to `emptyTable(league.clubs)` at the START of a new season — detected as `calendar.week === 1` with carried standings (`rows.some(r => r.played > 0)`) — BEFORE applying the matchday's results. Resetting at season-start (not on the rollover tick) preserves the completed standings for the season-summary reads in `tickSeason` (tableWinnerId, leagueChampions, club-evolution finish positions) and the live EOS screen. The change is additive (a single-season run never triggers it) and adds zero RNG draws, so determinism + golden fixtures are preserved.
- files_changed:
  - src/domain/time/tickMatchday.ts (season-boundary table reset)
  - tests/domain/seasonBoundary.test.ts (regression: table zeroes on new-season first matchday; second season ends played=34 not 68)
- gates: typecheck PASS; npm test 252/252 PASS (all golden fixtures green — no re-freeze); sweep:realnames leak=0.
- verified_by: New regression tests in `tests/domain/seasonBoundary.test.ts` plus the full suite (including the 4 golden-fixture suites) all green.
