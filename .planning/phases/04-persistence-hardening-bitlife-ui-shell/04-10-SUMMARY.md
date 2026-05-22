---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 10
subsystem: ui
tags: [react, flashlist, history, virtualized-list, race-condition, crash-guard]

# Dependency graph
requires:
  - phase: 04-persistence-hardening-bitlife-ui-shell
    provides: "04-06 HistoryTimeline (virtualized per-season-group lazy-loaded history with jump-by-season + drill-down)"
provides:
  - "Crash-safe jump-by-season: scrollToIndex guarded by try/catch; pendingJump retained on failure and retried on next rows change"
  - "Race-safe lazy loading: loadGroupsUpTo serialized by an in-flight loadingRef + season de-dupe before setGroups (no duplicate React keys)"
  - "Regression tests: controllable FlashList mock proving out-of-window jump never throws + retries, and concurrent loads produce no duplicate keys"
affects: [phase-05, history, virtualized-lists]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Guarded imperative list call: wrap FlashList.scrollToIndex in try/catch, retain the pending-target state on failure so the effect retries on the next deps change (no manual retry timer)"
    - "Serialize-then-de-dupe for lazy paged loads: a useRef in-flight guard serializes overlapping async loads + a functional-setState de-dupe-by-key is the belt-and-suspenders that guarantees idempotency even under future races"
    - "Controllable FlashList test mock: forwardRef + useImperativeHandle exposing a programmable scrollToIndex (throw-once) + captured data/onEndReached, rendering every row so text assertions still work in jsdom"

key-files:
  created: []
  modified:
    - "src/ui/screens/history/HistoryTimeline.tsx (scroll effect guard + loadGroupsUpTo race-safety)"
    - "tests/ui/historyTimeline.test.tsx (FlashList mock + 2 CR-02 regression tests)"

key-decisions:
  - "scrollToIndex try/catch RETAINS pendingJump on failure; the effect's [pendingJump, rows] deps make the retry-on-next-rows-change free — no setTimeout/retry counter added"
  - "Two-layer idempotency: loadingRef serializes overlapping passes; functional-setState season de-dupe is the guarantee that survives even if a future caller races the guard"
  - "FlashList is real in the 04-06 tests but mocked file-scoped here; the mock renders every row so the existing text-based 04-06 assertions still pass unchanged"

patterns-established:
  - "Guard every imperative virtualized-list call (scrollToIndex/scrollToItem) on the low-end-Android target — the row may not be measured yet; retain the intent and retry on the next render rather than crash"
  - "Lazy-paged async loaders that mutate shared list state must be both serialized (in-flight ref) AND idempotent (de-dupe by stable key) — neither alone is sufficient under React's stale-closure capture"

requirements-completed: [UI-03, PERS-02]

# Metrics
duration: ~14min
completed: 2026-05-22
---

# Phase 4 Plan 10: HistoryTimeline Crash-Guard & Load Idempotency (CR-02) Summary

**Closed CR-02 — the BLOCKER history-jump gap: HistoryTimeline's `scrollToIndex` is now crash-safe (try/catch + retry-on-next-rows) and `loadGroupsUpTo` is race-safe (in-flight `loadingRef` + season de-dupe), so the virtualized history stays robust on the low-end Android target.**

## Performance

- **Duration:** ~14 min
- **Started:** 2026-05-22
- **Completed:** 2026-05-22
- **Tasks:** 2 (both TDD)
- **Files modified:** 2

## Accomplishments

### Task 1 — Failing regression tests (RED) — commit `e0f7a65`

Extended `tests/ui/historyTimeline.test.tsx` with a controllable `@shopify/flash-list` mock (file-scoped `jest.mock`, `mock`-prefixed spy so jest hoisting allows the closure reference) and two regression tests:

- **Test A (scroll guard):** programs the mocked `scrollToIndex` to throw on the first call (an unmeasured/out-of-window index on low-end Android) then succeed. A jump to a loaded-window season fires the scroll effect; the FIRST `scrollToIndex` throws. Asserts (1) `fireEvent.press` does NOT throw and (2) after a lazy page load mutates `rows` (driven via the captured `onEndReached`), `scrollToIndex` is called AGAIN (≥2 total) — i.e. `pendingJump` was retained and retried.
- **Test B (idempotent load):** a history store whose `readSeason` resolves on a deferred queue, letting the initial-load effect and a programmatic jump interleave two `loadGroupsUpTo` passes off the same stale `loadedCount`. After draining the deferred reads, asserts the FlashList `data` has no duplicate `key` values (`new Set(keys).size === keys.length`).

Both FAILED against HEAD as required (A: the unguarded throw propagated through `fireEvent.press`; B: 32 keys with only 20 unique — the double-append). The existing 4 04-06 tests stayed green under the new mock.

### Task 2 — Guard + race-safety (GREEN) — commit `714986d`

`src/ui/screens/history/HistoryTimeline.tsx`:

1. **Scroll guard:** wrapped `listRef.current?.scrollToIndex(...)` in try/catch. On success `setPendingJump(null)`; on catch the jump is left set so the `[pendingJump, rows]` effect re-runs and retries when `rows` next changes (more groups load / the row gets measured). The screen never crashes.
2. **Race-safe loadGroupsUpTo:** added a `loadingRef = useRef(false)` in-flight guard that bails if a pass is already running, set true on entry / reset false in a `finally`. Before `setGroups`, de-dupe by season (`const have = new Set(prev.map(g => g.season)); [...prev, ...newGroups.filter(g => !have.has(g.season))]`). `setLoadedCount(next)` preserved. Per-group lazy reads, PAGE_SIZE, the index read, and all three callers (initial-load effect, onEndReached, jumpToSeason) unchanged.

## Verification

- `npm run typecheck` (tsc) — **0 errors**
- `npm run lint` — **exit 0** (only the pre-existing eslint-plugin-boundaries v5→v6 legacy-selector deprecation INFO lines; not from this change)
- `npm test` — **518 passed** (was 516; +2 new historyTimeline tests), 91 suites green
- `npm run sweep:realnames` — **leak=0** (`OK: no real names in release bundle`)
- `tests/persistence/historyPaging.test.ts` — still green (per-season-group paged-load-only preserved; the whole career is never read at mount — Pitfall 5 / SC2 intact)

## Success Criteria

- [x] A jump to an early, out-of-window season does not throw and eventually scrolls (pendingJump retained + retried on next rows change) — Test A green
- [x] loadGroupsUpTo idempotent under concurrent invocation: no season group appended twice, no duplicate header/summary React keys — Test B green
- [x] The screen still pages per-season-group (never the whole career) — historyPaging.test.ts still passes
- [x] CR-02 closed; PERS-02 / UI-03 history robustness restored on the low-end target

## Deviations from Plan

None — plan executed exactly as written. Both tasks landed as a clean RED-then-GREEN TDD pair (one commit each) with no auto-fixes, no architectural changes, and no authentication gates.

## TDD Gate Compliance

- RED gate: `test(04-10): ...` commit `e0f7a65` (both tests failing against HEAD).
- GREEN gate: `fix(04-10): ...` commit `714986d` (implementation makes them pass; full suite green).
- No REFACTOR commit needed — the implementation was minimal and clean.

## Notes

- CR-02 was the last open BLOCKER for Phase 4. With CR-01 + CR-03 closed by 04-09 and CR-02 closed here, all three review/verification blockers are resolved. Phase 4 is now ready for re-verification (`/gsd:verify-work 04`).
- The benign `act(...)` warnings emitted by the new tests are the same pattern the 04-06 paging test produces (async state updates resolving after the test's awaits) — not failures; all assertions pass.

## Self-Check: PASSED

- FOUND: src/ui/screens/history/HistoryTimeline.tsx (modified, `loadingRef` present)
- FOUND: tests/ui/historyTimeline.test.tsx (modified, 2 new CR-02 tests)
- FOUND: commit e0f7a65 (RED tests)
- FOUND: commit 714986d (GREEN fix)
</content>
</invoke>
