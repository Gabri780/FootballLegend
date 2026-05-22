---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 06
subsystem: ui
tags: [history, timeline, flashlist, sqlite-paging, sticky-headers, jump-by-season, drill-down, accessibility]

# Dependency graph
requires:
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-03)
    provides: "listSeasons/readSeason + life_beat table + readLifeBeats (paged SQLite history reads)"
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-04)
    provides: "5-tab shell; Historial tab (rooted on a HubScreen placeholder)"
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-05)
    provides: "FlashList + memoized-row patterns (CarreraFeed/FeedEntry); displayName discipline"
provides:
  - "HistoryTimeline: single reverse-chronological virtualized FlashList grouped by season with sticky SeasonGroupHeaders (D-14)"
  - "Jump-by-season affordance (D-16) — a horizontal season-index rail (role=adjustable) that scrolls the timeline to any stored season"
  - "SeasonSummaryCard (React.memo) leading each season group: apps/goals/assists/rating + trophy Pills (displayName) + key life beats + View all matches (D-15)"
  - "SeasonDrillDown: per-season match-by-match secondary FlashList (every stored match, MIN/G/A/RAT, opponents via displayName) (D-15)"
  - "Read-side careerStore seams readCareerSeasons/readCareerSeason/readCareerLifeBeats over getHistoryStore() — UI never imports native expo-sqlite; tests inject via setHistoryStore"
  - "Per-season-group lazy/paged SQLite reads (PAGE_SIZE window + onEndReached + jump-driven load) — never the whole career into one array (Pitfall 5 / SC2)"
affects: [04-07-world-palmares, 04-08-a11y-perf]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "History reads route through the SAME lazily-loaded getHistoryStore() seam as the season-close flush + slot delete, so the history SCREEN graph never pulls native expo-sqlite (read-side mirror of 04-05's deleteCareerHistory)"
    - "Timeline = a flat discriminated-union FlashList row array (header | summary | highlight) + stickyHeaderIndices computed from header positions; sticky season grouping without a SectionList"
    - "Lazy/paged per-season-group reads: listSeasons is the ONLY eager read (the cheap index); readSeason/readLifeBeats issued PAGE_SIZE seasons at a time as groups scroll into view (onEndReached) or are jumped to"
    - "Jump-by-season loads up to the chosen season then scrolls in an effect once that group's header lands in the flattened rows (state-settled scroll, not a stale-closure scroll)"

key-files:
  created:
    - src/ui/screens/history/HistoryTimeline.tsx
    - src/ui/screens/history/SeasonGroupHeader.tsx
    - src/ui/screens/history/SeasonSummaryCard.tsx
    - src/ui/screens/history/SeasonDrillDown.tsx
    - tests/ui/historyTimeline.test.tsx
    - tests/persistence/historyPaging.test.ts
  modified:
    - src/ui/navigation.tsx
    - src/stores/careerStore.ts
    - src/i18n/locales/en/ui.json

key-decisions:
  - "Read-side history is exposed as three careerStore module exports (readCareerSeasons/readCareerSeason/readCareerLifeBeats) over the existing getHistoryStore() seam — the read-side mirror of 04-05's deleteCareerHistory — so HistoryTimeline never imports SqliteHistoryStore (keeps expo-sqlite out of the history-screen bundle) and tests inject an in-memory store via setHistoryStore. listSeasons/readSeason/readLifeBeats stay HistoryStore port methods, not UI imports."
  - "The timeline is a single flat FlashList of discriminated rows (header/summary/highlight) with stickyHeaderIndices, NOT a SectionList — FlashList v2 has no Section API but supports stickyHeaderIndices, and a flat array keeps virtualization + memoization simple. The top list carries only MATCH HIGHLIGHTS (goal/assist or rating>=8) + transfers + life beats; the FULL match-by-match detail lives behind the per-season drill-down (D-14 light top list / D-15 detail-on-tap)."
  - "PAGE_SIZE = 3 season groups per read page. listSeasons is the only eager read; readSeason/readLifeBeats are issued per-group as groups enter the viewport (onEndReached) or are jumped to. The paging regression test (30-season career) proves readSeason count at mount is strictly < season count — the load-bearing SC2 perf guard against the Pitfall-5 eager-load."
  - "Jump-by-season is a horizontal season-index rail (role=adjustable) of tappable >=44px chips, NOT a fast-scroll scrubber — simplest affordance that reaches an early year without infinite scroll and is screen-reader announceable. Each chip loads up to that season then scrolls."

patterns-established:
  - "History screens live under src/ui/screens/history/*; compose only existing primitives (Card/Pill/ListRow/Text/Screen) + FlashList; all strings via t(); every entity name via displayName()"
  - "Read-side persistence access from the UI goes through careerStore module exports over getHistoryStore(), never a direct native-store import (mirrors the 04-05 delete seam)"

requirements-completed: [PERS-02, UI-03]

# Metrics
duration: ~10min
completed: 2026-05-22
---

# Phase 4 Plan 06: Unlimited Scroll-Back History Timeline Summary

**The Historial tab becomes the unlimited scroll-back vertical slice: a single reverse-chronological virtualized FlashList grouped by season with sticky headers and a jump-by-season rail, each group led by a memoized season-summary card, the full match-by-match detail behind a per-season drill-down — with SQLite reads paged per-season-group so a 50-season career never loads its whole history into one array.**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-05-22T09:25:46Z
- **Completed:** 2026-05-22T09:35:50Z
- **Tasks:** 3
- **Files created:** 6 · **Files modified:** 3

## Accomplishments

- **Task 1 — Unified timeline + sticky headers + jump-by-season (D-14/D-16, PERS-02):** `HistoryTimeline` is a single reverse-chronological `FlashList` grouped by season with sticky `SeasonGroupHeader`s, each group led by a `React.memo`'d `SeasonSummaryCard` (apps/goals/assists/avg rating + trophy `Pill`s via `displayName()` + key life beats). The top list carries only match HIGHLIGHTS (goal/assist or rating ≥ 8) + transfers + life beats. A horizontal jump-by-season rail (`accessibilityRole="adjustable"`) of ≥44px chips scrolls the list to any stored season. `listSeasons(careerId)` is the ONLY eager read (the cheap index, descending = newest-first); `readSeason`/`readLifeBeats` are issued PER-SEASON-GROUP as groups scroll into view (`PAGE_SIZE` window + `onEndReached`) or are jumped to — never the whole career. Read-side history is exposed as three careerStore seams (`readCareerSeasons`/`readCareerSeason`/`readCareerLifeBeats`) over the existing `getHistoryStore()` seam so the screen graph never pulls native `expo-sqlite`. Re-homed as the HistorialStack home (replacing the 04-04 HubScreen placeholder). History empty-state copy added to `ui.json`.
- **Task 2 — Per-season match-by-match drill-down (D-15, PERS-02):** `SeasonDrillDown` is a secondary `FlashList` of EVERY match for one season (`readSeason().playerMatches`), each memoized row showing the scoreline + the player's line (MIN/G/A/RAT) with opponents routed through `displayName()`. The summary card's "View all matches" affordance navigates to it with the season as a route param; the route is registered under HistorialStack. This is how PERS-02's "every match summary" is satisfied while the top timeline stays light.
- **Task 3 — Paging regression guard (UI-03 / SC2, T-04-06-01):** `historyPaging.test.ts` injects a 30-season in-memory `HistoryStore` via `setHistoryStore`, spies on read-call counts, mounts the timeline, and asserts `listSeasons` is called for the index while `readSeason` count at mount is strictly LESS than the season count (viewport-windowed, not eager). The test fails if anyone later switches the timeline to eager full-career loading — the load-bearing SC2/Pitfall-5 perf guard.

## Task Commits

1. **Task 1: Unified timeline + sticky headers + jump-by-season** — `255ce81` (feat)
2. **Task 2: Per-season match-by-match drill-down** — `dee5460` (feat)
3. **Task 3: Paging regression guard** — `2cb764c` (test)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Read-side history exposed as careerStore seams (not a direct port import)**
- **Found during:** Task 1
- **Issue:** the plan's interfaces note lists `listSeasons`/`readSeason`/`readLifeBeats` from `sqliteHistoryStore.ts`, but those are `HistoryStore` port methods on the native `SqliteHistoryStore`. A UI screen importing that file directly pulls native `expo-sqlite` into the history-screen bundle (the exact reason 04-05 added `deleteCareerHistory` rather than letting the UI construct `SqliteHistoryStore`).
- **Fix:** added three read-side careerStore module exports (`readCareerSeasons`/`readCareerSeason`/`readCareerLifeBeats`) over the same lazily-loaded `getHistoryStore()` seam the season-close flush + slot delete use, so the UI reads history without importing the native impl and tests inject an in-memory store via `setHistoryStore`.
- **Files modified:** src/stores/careerStore.ts, src/ui/screens/history/HistoryTimeline.tsx, src/ui/screens/history/SeasonDrillDown.tsx
- **Verification:** typecheck 0; the timeline + drill-down tests inject through `setHistoryStore` and pass.
- **Committed in:** `255ce81` / `dee5460`

**Total deviations:** 1 (Rule 3 — blocking). No architectural changes; no scope creep. The `HistoryStore` port stays byte-unchanged (the seams are caller-side wrappers, exactly like `deleteCareerHistory`).

## Known Stubs

None — the timeline + drill-down read real flushed history through the live `getHistoryStore()` seam (SQLite in the app, an injected in-memory store in tests). Match highlights, life beats, transfers, trophies, and the full per-season detail are all wired to real stored data.

## Threat Flags

None — no new security-relevant surface beyond the plan's `<threat_model>`. T-04-06-01 (history-list memory blowup) is mitigated by per-season-group paged reads + FlashList windowing + memoized cards and regression-guarded by `historyPaging.test.ts`; T-04-06-02 (untrusted history rows) is unchanged — reads still pass the existing Zod-on-read gates in SqliteHistoryStore (SummarySchema + LifeBeatSchema from 04-03); T-04-06-03 (raw club/opponent id) by routing every entity name (opponents, champions, transfer clubs) through `displayName()`.

## Verification

- `tests/ui/historyTimeline.test.tsx` — empty career → empty state; 3-season career → 3 sticky season groups newest-first each led by a summary card; jump control present with role="adjustable"; season tap → SeasonDrillDown rendering one row per stored match (4 tests, green).
- `tests/persistence/historyPaging.test.ts` — 30-season career: `listSeasons` called for the index; `readSeason` count at mount strictly < season count (1 test, green).
- Full suite: **86 suites / 492 tests pass** (was 487; +5). `npm run typecheck` exit 0. `npm run lint` exit 0 (a11y gate). `npm run sweep:realnames` green ("OK: no real names in release bundle").

## Self-Check: PASSED

- Created files verified present: `src/ui/screens/history/{HistoryTimeline,SeasonGroupHeader,SeasonSummaryCard,SeasonDrillDown}.tsx`, `tests/ui/historyTimeline.test.tsx`, `tests/persistence/historyPaging.test.ts`.
- Commits verified in `git log`: `255ce81`, `dee5460`, `2cb764c`.
- typecheck 0; lint 0; full test 492 passed; sweep:realnames green.

---
*Phase: 04-persistence-hardening-bitlife-ui-shell*
*Completed: 2026-05-22*
