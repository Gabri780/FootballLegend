---
phase: 03-four-life-systems-thin-integrated-slice
plan: 09
subsystem: ui-navigation
tags: [ui, navigation, life-systems, gap-closure]
requires:
  - "Life route registered in src/ui/navigation.tsx (line 82)"
  - "careerStore.lifeBadgeQueue + enqueueLifeBadge"
  - "Pill / Card primitives + ui:career i18n namespace"
provides:
  - "Hub Life entry affordance → navigate('Life')"
  - "Hub accent count Pill bound to lifeBadgeQueue"
  - "ui:career.lifeEntry / ui:career.lifeBadge i18n keys"
affects:
  - "src/ui/screens/career/hub.tsx"
  - "src/i18n/locales/en/ui.json"
tech-stack:
  added: []
  patterns:
    - "Pressable + Card accent affordance mirroring the existing PlayerCard pattern"
    - "Selector-driven badge Pill via useCareerStore((s) => s.lifeBadgeQueue)"
key-files:
  created:
    - "tests/ui/screens/career/hub-life-entry.test.tsx"
  modified:
    - "src/ui/screens/career/hub.tsx"
    - "src/i18n/locales/en/ui.json"
decisions:
  - "Placed the Life entry directly after the PlayerCard Pressable (minimal, single tappable Card) — not the polished BitLife shell (Phase 4)."
  - "Reused the existing top-level headerRow style for the Life-card label/Pill row instead of adding a new style."
  - "Composed only existing primitives (Card accent + Pill); no new primitive, token, or palette entry."
metrics:
  duration: ~12m
  completed: 2026-05-21
  tasks: 2
  files: 3
---

# Phase 03 Plan 09: Life-tab Hub Entry + Badge Summary

Closes the UAT gap where the entire Phase-3 life layer was unreachable: adds a Hub Life entry that navigates to the `Life` route and an accent count Pill bound to `lifeBadgeQueue`, composing only existing primitives.

## What Was Built

- **Hub Life entry affordance** (`src/ui/screens/career/hub.tsx`): a tappable `Card accent` inside a `Pressable` with `accessibilityRole="button"` and `accessibilityLabel={t('ui:career.lifeEntry')}`, placed after the PlayerCard Pressable. On press it calls `nav.navigate('Life' as never)` — the first and only `navigate('Life')` call in `src/ui` (the gap: previously 0).
- **Badge count Pill**: a new `lifeBadgeQueue` selector drives a `Pill` rendered only when `lifeBadgeQueue.length > 0`, labelled via `t('ui:career.lifeBadge', { count })`. No `LifeEventView` body/hidden attributes are rendered (T-03-09-02 mitigation, consistent with the D-12/D-22 hidden-attribute rule).
- **i18n keys** (`src/i18n/locales/en/ui.json`): added `career.lifeEntry` ("Life") and `career.lifeBadge` ("{{count}} new"). No inline JSX strings.
- **Component tests** (`tests/ui/screens/career/hub-life-entry.test.tsx`): 3 tests — affordance renders, pressing reaches the `Life` route (Sink marker mounts), and badge Pill is hidden when the queue is empty and shows "1 new" after `enqueueLifeBadge`.

## How It Was Verified

- `npx tsc --noEmit` exits 0 (both tasks).
- `npx eslint` on `hub.tsx` and the new test file exits 0 (only pre-existing `boundaries` config-deprecation warnings, out of scope).
- New test: 3/3 passing.
- Full suite green: 72 existing suites / 431 tests passed, plus the new 3 tests = 434, with no edits to any sim, RNG, or corpus file. Golden/determinism fixtures untouched.

> Note on test execution: the worktree lives under `.claude/worktrees/...`, and `jest.config.js` ignores `/\\.claude/`. The suite was run with `--testPathIgnorePatterns "/node_modules/" "/android/" "/ios/"` (dropping the `.claude` ignore) so the worktree tests are collected. This is the known Windows-worktree gotcha; on the main checkout after merge the default config collects them normally.

## Deviations from Plan

None — plan executed exactly as written. Both tasks completed with the planned files and behavior.

## Threat Surface

No new security-relevant surface introduced. The change is a read-only `lifeBadgeQueue` selector + a navigation dispatch to an already-registered route; no new input parsing, no persistence write, no hidden attributes rendered. Matches the plan's accepted/mitigated dispositions (T-03-09-01 accept, T-03-09-02 mitigate, T-03-09-SC accept — no new packages).

## Known Stubs

None. The Life entry wires real navigation and a real store-bound badge.

## Commits

- `72d5759` feat(03-09): add Hub Life entry affordance + badge Pill
- `7f400c7` test(03-09): cover Hub Life navigation + badge visibility

## Self-Check: PASSED

- FOUND: src/ui/screens/career/hub.tsx (modified, navigate('Life') present)
- FOUND: src/i18n/locales/en/ui.json (lifeEntry + lifeBadge keys)
- FOUND: tests/ui/screens/career/hub-life-entry.test.tsx
- FOUND: commit 72d5759
- FOUND: commit 7f400c7
