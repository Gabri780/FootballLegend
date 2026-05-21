---
phase: 03-four-life-systems-thin-integrated-slice
plan: 06
subsystem: life-ui
tags: [ui, life-tab, cascade, react-native, i18n]
requires:
  - "03-05: careerStore life slice (LifeStateV3) + runLifeBeatCommand/resolveLifeEvent + pendingLifeEvent/lifeBadgeQueue"
  - "Phase-1 UI primitives (Card/ListRow/Pill/Bar/Button/Screen/Text) + theme tokens"
provides:
  - "Life tab (D-26): 4 system summary cards + proactive actions + badge queue + Live a month CTA"
  - "Per-system state views (Relationships/Money/Image/Health) — visible attrs only"
  - "Life-event interrupt modal (call-up family) + the signature narrated cascade card (D-03 SC1)"
affects:
  - "src/ui/navigation.tsx (6 new routes) + src/platform/navigationRef.ts (RootRouteName union)"
tech-stack:
  added: []
  patterns:
    - "UI dispatches INTO the lifeBeat command layer (which owns all RNG); render never samples RNG (T-03-18)"
    - "Hidden attrs (partner jealousy/loyalty, health proneness) never read on the render path (T-03-17 / D-12 / D-22)"
    - "Every player-visible string is a t() key under the life.* ui namespace (INFRA-03; no raw JSX text)"
key-files:
  created:
    - src/ui/screens/life/LifeTab.tsx
    - src/ui/screens/life/RelationshipsView.tsx
    - src/ui/screens/life/MoneyView.tsx
    - src/ui/screens/life/ImageView.tsx
    - src/ui/screens/life/HealthView.tsx
    - src/ui/screens/life/LifeEventModal.tsx
    - src/ui/screens/life/CascadeCard.tsx
    - tests/ui/lifeTab.test.tsx
    - tests/ui/cascadeCard.test.tsx
  modified:
    - src/platform/navigationRef.ts
    - src/ui/navigation.tsx
    - src/i18n/locales/en/ui.json
decisions:
  - "MoneyView ledger is a read-only deterministic preview via settleMonth (no RNG in render); the live settle remains the command-layer concern"
  - "Destructive choice detection keys off a 'destructive' segment in the choice labelKey (the 03-07 corpus names harmful choices this way); maps to the destructive-outline Button variant"
  - "CascadeCard is a presentational Card (not a route); LifeEventModal owns showing it from pendingLifeEvent.cascadePreview after a choice resolves"
metrics:
  duration_minutes: 10
  completed: 2026-05-21
  tasks: 2
  files_created: 9
  files_modified: 3
  tests_added: 10
---

# Phase 3 Plan 06: Life-tab UI + Event Modals + Narrated Cascade Summary

Built the minimal FUNCTIONAL Phase-3 Life UI — a Life tab (four system summary cards + proactive actions + minor-event badge queue + the "Live a month" CTA), four per-system state views, the call-up-family life-event interrupt modal, and the signature D-03 narrated cross-system cascade card — composing ONLY the four existing primitives (Card/ListRow/Pill/Bar) per the approved 03-UI-SPEC, wired to the 03-05 store + commands.

## What Was Built

### Task 1 — Life tab + per-system views + nav routes + locale keys (commit 7161bdb)
- Added `Life`, `LifeEvent`, `Relationships`, `MoneyView`, `ImageView`, `HealthView` to the `RootRouteName` union and registered the screens in `navigation.tsx` (LifeEvent registered in the transparent-modal group alongside ContractRenewal).
- `LifeTab.tsx`: the badge queue (Card + accent count Pill reading `lifeBadgeQueue`), four system summary Cards (each glyph/title + a Bar meter or net-worth `display` figure + a status Pill, tappable to its per-system view), proactive actions as ≥44px ListRows (party/train/invest/buy/date) dispatching `runLifeBeatCommand(action)`, and the single accent "Live a month" Button dispatching `runLifeBeatCommand()`.
- The four per-system views: Relationships (partner profile — 5 visible attr Bars/Pills, NEVER the 2 hidden ones), Money (net-worth `display` rendered destructive when ≤ at-risk threshold + a lean ledger from `settleMonth` lines + assets/investments lists), Image (reputation Bar 0–100 + sponsor-tier Pills + active deals), Health (injury-status Pill + recovery Bar + mental Bar — NEVER the hidden proneness).
- All player-visible strings added under the `life.*` ui namespace (canonical English from the UI-SPEC Copywriting Contract), including the empty-state + destructive-confirmation copy.

### Task 2 — Life-event interrupt modal + narrated cascade card (commit ac5ee90)
- `LifeEventModal.tsx` (Screen, call-up family): reads `pendingLifeEvent`, renders the title + variant body (`t(bodyKey)`) + a 2–4 Button choice row (first choice accent, destructive choices `destructive-outline`, others outline). A choice tap dispatches `resolveLifeEvent(choiceIndex)`; if the pending event carried a `cascadePreview`, the CascadeCard renders before returning to the Hub.
- `CascadeCard.tsx` (the D-03 signature element): a Card titled by the trigger, then an ordered stack of step rows read top-to-bottom — each row a system `Pill` + a `body` cause string + a colored ±delta (accent green for gains, destructive red for losses, tabular). Money steps render via `formatEuro`. A single accent "Continue" closes it.

## Verification

- `npx jest tests/ui/lifeTab.test.tsx tests/ui/cascadeCard.test.tsx` — 10 tests pass (4 system cards, net-worth display, reputation/mental bars, CTA + action dispatch, hidden-attr absence; ordered cascade rows, per-step Pill, accent/destructive delta colors, 2–4 choices, resolveLifeEvent dispatch).
- `npx tsc --noEmit` — exit 0.
- `npm run lint` — 0 errors (no raw JSX strings; only pre-existing non-blocking boundaries deprecation warnings).
- Full suite: `npx jest` — 70 suites / 413 tests pass (was 68/403; +2 suites, +10 tests). No regression to golden/determinism fixtures.

Note: jest's `testPathIgnorePatterns` ignores `/.claude/` (the worktree lives under `.claude/`), so test runs in this worktree override that pattern on the CLI. This is the documented Windows worktree gotcha; the merged tree on `main` collects these tests normally.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Created LifeEventModal + CascadeCard inside Task 1's commit (compile dependency)**
- **Found during:** Task 1
- **Issue:** `navigation.tsx` (a Task 1 file) registers and imports `LifeEventModal`, which in turn imports `CascadeCard`. Committing Task 1 without these modules would leave a non-compiling intermediate tree.
- **Fix:** Created both modules in the Task 1 commit so every committed tree compiles; Task 2's commit owns the cascade/modal test (`cascadeCard.test.tsx`). Net file ownership is unchanged from the plan.
- **Files:** src/ui/screens/life/LifeEventModal.tsx, src/ui/screens/life/CascadeCard.tsx
- **Commit:** 7161bdb

**2. [Rule 1 - Bug] Button destructive variant name**
- **Found during:** Task 2
- **Issue:** The plan/UI-SPEC reference a "destructive" Button variant; the existing Button primitive exposes `destructive-outline` (not `destructive`).
- **Fix:** LifeEventModal uses `destructive-outline` for harmful choices (matches the primitive's actual API + the destructive red border/text the UI-SPEC mandates). No new primitive added.
- **Files:** src/ui/screens/life/LifeEventModal.tsx
- **Commit:** 7161bdb

## Threat Mitigations Applied

- **T-03-17 (hidden attrs):** RelationshipsView/HealthView/LifeTab render only the visible attrs; jealousy/loyalty/proneness are never read on the render path. `lifeTab.test.tsx` asserts the seeded hidden magic numbers (88/33/0.42) and the substrings `jealous`/`loyal`/`proneness` are absent from the output.
- **T-03-18 (RNG in render):** All screens dispatch into `runLifeBeatCommand`/`resolveLifeEvent`; no UI file imports the Rng. The MoneyView ledger preview uses the deterministic `settleMonth` (no RNG).
- **T-03-SC (npm installs):** Zero packages installed — composed existing primitives only.

## Known Stubs

- **MoneyView ledger preview** uses a fixed `'country.NL'` tax country and a `'normal'` lifestyle tag for the read-only "this month" preview. This is an intentional faithful preview of the next settle beat for the slice; the live, player-accurate settle (per-league tax + derived lifestyle) is owned by the `runLifeBeatCommand` command layer (03-05) and applied on "Live a month". Does not block the plan goal (observability of the four systems).

## Self-Check: PASSED

- Created files verified present: LifeTab.tsx, RelationshipsView.tsx, MoneyView.tsx, ImageView.tsx, HealthView.tsx, LifeEventModal.tsx, CascadeCard.tsx, lifeTab.test.tsx, cascadeCard.test.tsx.
- Commits verified: 7161bdb (feat — Task 1), ac5ee90 (test — Task 2).
