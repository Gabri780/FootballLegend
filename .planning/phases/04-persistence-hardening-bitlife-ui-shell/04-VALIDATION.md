---
phase: 4
slug: persistence-hardening-bitlife-ui-shell
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-05-21
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Derived from `04-RESEARCH.md` § Validation Architecture.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Jest 29.7 + `jest-expo` 55 + `@testing-library/react-native` 13 |
| **Config file** | `jest-expo` preset (package.json; `testPathIgnorePatterns` excludes `.claude/worktrees/` per Phase-1 LEARNINGS) |
| **Quick run command** | `npx jest <path> -x` |
| **Full suite command** | `npm test` (currently ~250 tests green) |
| **Estimated runtime** | full suite ~tens of seconds; targeted runs <5s |

---

## Sampling Rate

- **After every task commit:** Run `npx jest <touched-area> -x` + `npm run typecheck`
- **After every plan wave:** Run `npm test` + `npm run lint` + `npm run sweep:realnames` (palmarés real-name leak gate)
- **Before `/gsd:verify-work`:** Full suite green + sweep leak=0 + a successful dev-client build + the SC5 emulator-proxy manual pass (flagged PARTIAL until a physical low-end Android device exists)
- **Max feedback latency:** ~60s (full suite + lint + sweep)

---

## Per-Task Verification Map

> Task IDs are assigned by the planner; rows below map each phase requirement to its automated proof and the wave that introduces it.

| Requirement | Behavior | Wave | Test Type | Automated Command | File Exists |
|-------------|----------|------|-----------|-------------------|-------------|
| PERS-01 | Cross-version golden corpus migrates v1/v2/v3 → CURRENT and hydrates | 0/1 | unit | `npx jest tests/persistence/crossVersionGolden.test.ts -x` | ❌ W0 |
| PERS-01 | Slot isolation: boot slot A, advance, boot slot B — no save/history bleed | 1 | integration | `npx jest tests/integration/slotIsolation.test.ts -x` | ❌ W1 |
| PERS-01 | Delete slot purges save+backup+SQLite rows for that career_id only | 1 | integration | `npx jest tests/persistence/slotDelete.test.ts -x` | ❌ W1 |
| PERS-02 | History timeline pages closed-season records; `listSeasons`/`readSeason` round-trip | 1/3 | integration | extend `tests/persistence/closedSeasonFlush.test.ts` | ⚠️ partial |
| PERS-02 | Life-beat flush to SQLite at season close (unlimited scroll-back) | 1/3 | integration | `npx jest tests/persistence/lifeBeatFlush.test.ts -x` | ❌ W1/3 |
| UI-01 | Tab shell renders 5 tabs; ≤3-tap reachability of common tasks | 2 | component | `npx jest tests/ui/tabShell.test.tsx -x` | ❌ W2 |
| UI-01 | Blocking interrupt consumes Android back, not dismissable (CD-01) | 2 | component | `npx jest tests/ui/interruptBackButton.test.tsx -x` | ❌ W2 |
| UI-02 | ESLint a11y rule fails on an unlabeled interactive control (CD-04) | 0 | lint | `npm run lint` (rule added) | ❌ W0 |
| UI-02 | Composite controls expose ONE coherent a11y label | 2/3 | component | `npx jest tests/ui/a11yLabels.test.tsx -x` | ❌ W2/3 |
| UI-03 | Memoized rows; SQLite reads paged (regression vs. eager load) | 3 | integration | `npx jest tests/persistence/historyPaging.test.ts -x` | ❌ W3 |
| UI-03 (SC5) | Cold start ≤3s / ≥50fps / no major-event jank | — | **manual** | low-end emulator profile (manual) | n/a — **PARTIAL, flag** |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Install 6 UI deps + `expo-font` via `npx expo install` (`@react-navigation/bottom-tabs`, `@shopify/flash-list`, `react-native-reanimated` + `react-native-worklets`, `react-native-gesture-handler`, `@expo/vector-icons`); configure Reanimated 4 worklets babel plugin; build a new dev-client.
- [ ] ESLint a11y rule (`react-native-a11y` `has-accessibility-props` or equivalent) wired into `npm run lint`.
- [ ] Icon-library migration (lucide → `@expo/vector-icons`) across 2 primitives + ~13 screens; remove `lucide-react-native`.
- [ ] Theme-through-context refactor scaffold (`ThemeContext`, `getTheme`, dark+light token split).
- [ ] `tests/persistence/crossVersionGolden.test.ts` — collect/freeze v1/v2/v3 corpus fixtures.

*Existing infra already covered: SQLite `career_id` partitioning, the forward-only migration framework, the closed-season flush, the `SaveStore`/`HistoryStore` ports — all tested.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Cold start ≤3s, ≥50fps menu/scroll, no major-event jank | UI-03 (SC5) | Frame-timing/thermal behavior on constrained hardware is not unit-testable; **physical low-end Android device deferred (D-18)** | Run a constrained low-end Android emulator profile; observe cold-start time, scroll fps in the history timeline, and feed/animation smoothness on a major event. **PARTIAL until a Galaxy A14-tier device exists** — verification MUST flag this. |
| Screen-reader full-session pass | UI-02 (SC4) | Requires a real screen reader (TalkBack/VoiceOver) driving the live app | Enable TalkBack on emulator/device; complete advance → view stats → view contract → settle a decision using only screen-reader navigation. |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
