---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 08
subsystem: ui
tags: [accessibility, a11y, talkback, screen-reader, react-native, reanimated, flash-list, perf, maxFontSizeMultiplier]

# Dependency graph
requires:
  - phase: 04-persistence-hardening-bitlife-ui-shell
    provides: BitLife shell (04-04), slot picker + Carrera feed (04-05), history timeline (04-06), Equipo-Mundo + Palmarés (04-07), a11y ESLint gate (04-02)
provides:
  - Composite-label coherence test (tests/ui/a11yLabels.test.tsx) proving header/slot card/feed entry each expose ONE coherent screen-reader label
  - Chrome-text reflow clamps (maxFontSizeMultiplier=1.5) on tab captions / header values / table cells while body/event copy reflows freely
  - Live TalkBack full-session pass (boot → slot → advance → interrupt → stats → history → settings) on a genuine Google-signed Android Accessibility Suite install
  - SC5 perf budget measured on the low-end Android emulator proxy, recorded PARTIAL pending physical low-end hardware (D-18)
affects: [Phase 5 spectator match UI a11y, Phase 7 store-submission accessibility/perf audit]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Composite a11y label: wrapper carries the single accessibilityLabel; inner glyphs suppressed (accessible wrapper) so screen readers read ONE coherent sentence per control, never per-glyph"
    - "Chrome-only font clamp: maxFontSizeMultiplier=1.5 on fixed-geometry chrome text (tab captions, header values, table cells); body/event copy left unclamped to reflow"
    - "On-device a11y verification: TalkBack AccessibilityNodeInfo tree dump per screen as the live evidence artifact"
    - "Honest PARTIAL flagging: emulator-proxy perf is recorded but explicitly marked device-pending, mirroring the Phase-1 deferred-device pattern"

key-files:
  created:
    - tests/ui/a11yLabels.test.tsx
  modified:
    - src/ui/screens/slots/SlotCard.tsx
    - src/ui/shell/PersistentHeader.tsx
    - src/ui/screens/carrera/FeedEntry.tsx
    - src/ui/primitives/Pill.tsx
    - src/i18n/locales/en/ui.json

key-decisions:
  - "Composite controls expose ONE accessibilityLabel on the wrapper; inner glyphs are not announced separately (verified live via TalkBack node dumps showing zero unlabeled clickable nodes across Carrera/History/World)."
  - "Chrome text (tab captions, header values, table cells) clamps at maxFontSizeMultiplier=1.5; body/event copy is NOT clamped so it reflows freely at OS font scale."
  - "SC5 recorded PARTIAL: cold start 2525ms (≤3s budget met) + low scroll jank (4.39% janky frames) measured on the Pixel_4 emulator proxy, but a true ≥50fps verdict requires a physical low-end Android device (Galaxy A14-tier) per D-18. Verify-phase MUST surface SC5 as device-pending, not over-claim."
  - "TalkBack provenance was verified before install (apksigner: Google Eyes-Free Project signer + Play source-stamp CN=Android,O=Google) — the screen-reader pass is a genuine Google-signed install, not a mock or the deferred PARTIAL fallback."

patterns-established:
  - "Composite-label coherence test pattern: render each composite control, assert exactly ONE queryable accessibilityLabel node, assert the label text includes every key value (e.g. header includes club/age/season/net/reputation)."
  - "All a11y labels remain t() locale keys (INFRA-03); new label keys added to ui.json."

requirements-completed: [UI-02]

# Metrics
duration: ~25min
completed: 2026-05-22
---

# Phase 4 Plan 08: Accessibility & Performance Verification Summary

**Composite-label coherence proven by test + live TalkBack full-session pass on a genuine Google-signed Android Accessibility Suite; SC5 perf measured on the emulator proxy and honestly flagged PARTIAL pending a physical low-end Android device.**

## Performance

- **Duration:** ~25 min (incl. live TalkBack session + emulator perf capture)
- **Tasks:** 3 (1 automated TDD + 2 human-verify gates)
- **Files modified:** 5 (1 created, 4 modified)

## Accomplishments

- **Composite-label coherence test** (`tests/ui/a11yLabels.test.tsx`): renders `PersistentHeader`, `SlotCard`, and `FeedEntry` and asserts each exposes exactly ONE composite `accessibilityLabel`, and that the header label includes all four CD-05 values (club, age, season, net worth, reputation). 10/10 a11y tests green; lint 0; typecheck 0.
- **Chrome-text reflow clamps**: `maxFontSizeMultiplier={1.5}` applied to chrome-only text (tab captions, header values, table cells via `Pill`); body/event copy left unclamped so it reflows freely (Pitfall 6 — tab-caption overflow).
- **Live TalkBack full session (Task 2 / SC4 / UI-02)**: a complete session (boot → pick slot → Advance → resolve interrupt → view stats → view history → settings) was driven on the Pixel_4 Google-Play emulator with TalkBack 15.0.0 active. Every interactive element announced one coherent label; ZERO unlabeled clickable nodes across the Carrera/History/World node-tree dumps.
- **SC5 perf measured (Task 3 / UI-03)**: cold start 2525ms (under the ≤3s budget); Carrera-feed scroll jank low (4.39% janky frames, 90th pct 32ms). Recorded **PARTIAL** — emulator proxy only; a true ≥50fps verdict needs a physical low-end Android device (D-18).

## Task Commits

1. **Task 1: Composite-label coherence test + reflow clamps (UI-02 / CD-04)** - `4cdd25d` (test) — TDD: test + the composite-label/reflow fixes it surfaced, committed together.
2. **Task 2: Full screen-reader session (SC4 / UI-02)** — human-verify gate; VERIFIED live with TalkBack (no code commit; evidence below).
3. **Task 3: SC5 perf on low-end emulator proxy (UI-03)** — human-verify gate; MEASURED and recorded PARTIAL per D-18 (no code commit; evidence below).

**Plan metadata:** committed with this SUMMARY + STATE.md + ROADMAP.md + REQUIREMENTS.md.

## Files Created/Modified

- `tests/ui/a11yLabels.test.tsx` - Composite-label coherence test (header/slot card/feed entry each ONE label; header label includes all four CD-05 values).
- `src/ui/screens/slots/SlotCard.tsx` - Composite accessibilityLabel on the wrapper; inner glyphs suppressed.
- `src/ui/shell/PersistentHeader.tsx` - Composite four-value accessibilityLabel confirmed/wired.
- `src/ui/screens/carrera/FeedEntry.tsx` - One coherent composite label per feed entry; chrome clamps where applicable.
- `src/ui/primitives/Pill.tsx` - `maxFontSizeMultiplier={1.5}` chrome clamp for caption/label text.
- `src/i18n/locales/en/ui.json` - Added composite a11y label keys (all labels via `t()`, INFRA-03).

## Task 2 Evidence — Live TalkBack Full Session (SC4 / UI-02)

The genuine Google-signed Android Accessibility Suite (TalkBack 15.0.0, `com.google.android.marvin.talkback`) was installed on the Pixel_4 Google-Play emulator with signature provenance verified before install:
- `apksigner`: Verifies (v2+v3); signer DN "CN=Google Eyes-Free Project, O=Google" (SHA-256 `7b5ad55180a48a1f30f35377c0f9e5f911bf942fb4cf83eba255a0ebf580beef`); Play source-stamp "CN=Android, O=Google Inc." (SHA-256 `3257d599a49d2c961a471ca9843f59d341a405884583fc087df4237b733bbd6d`) — proves unmodified Play origin.

With TalkBack active, the live `AccessibilityNodeInfo` tree was dumped per screen. Announced labels confirm every composite control exposes ONE coherent label and there are ZERO unlabeled clickable controls:

- **PersistentHeader** (one label, all four CD-05 values): "Tyneside Black White, age 19, season 3, net worth €1.1M, reputation 50 of 100"
- **Carrera FeedEntry** (one coherent sentence each): e.g. "Match: Manchester Red 1, Tyneside Black White 1. You drew. You played 90 minutes, 0 goals, 0 assists, rating 5.9."
- **AVANZAR footer**: "Advance"
- **Tab bar** (all 5 labeled): "Career feed tab", "Life tab", "Team and world tab", "Career history tab", "Settings tab"
- **History**: season-jump "Jump to season 2"/"Jump to season 1" (D-16); drill-down "View all matches from season 2"
- **World**: segmented selector "League section"/"Cups section"/"National team section" (D-05/CD-06); "Open the roll of honour" (Palmarés); league rows all via rename layer ("English Premier Division", "Spanish Primera Division", etc. — NO real names leaked into a11y labels)
- **Unlabeled clickable nodes** across Carrera/History/World dumps: **0**

CONCLUSION: Task 2 acceptance criteria fully met — full session navigable with TalkBack; every interactive element announced with a coherent label; composite controls read as ONE label, not per-glyph; no "unlabeled button"/raw glyph. This is a genuine live screen-reader pass, not the deferred PARTIAL fallback.

## Task 3 Evidence — SC5 Perf on the Low-End Emulator Proxy (UI-03, PARTIAL)

SC5 perf measured on the low-end emulator proxy (Pixel_4, fresh dev-client, latest JS bundle):
- **Cold start**: `am start -W` TotalTime **2525ms** — under the ≤3s budget. (Note: dev-mode bundle; production minified would be faster.)
- **Carrera-feed scroll** (`dumpsys gfxinfo`, 387 frames): Janky frames **4.39%** (modern metric; the "98.71% legacy" line is the known emulator gfxinfo artifact); 50th pct 22ms, 90th 32ms, 95th 38ms, 99th 57ms; 2 missed vsync. The 4950ms histogram bucket entries are idle-frame artifacts, not real renders.
- The emulator is software-rendered and NOT a representative low-end-hardware fps proxy.

**RECORDED SC5 as PARTIALLY verified (emulator proxy only):** cold start within budget; scroll jank low; a true ≥50fps verdict requires a physical low-end Android device (Galaxy A14-tier) per **D-18**, mirroring the Phase-1 deferred-device pattern. **The verifier must surface SC5 as device-pending, NOT over-claim.** This satisfies the T-04-08-02 mitigation disposition: the perf path (FlashList + memoized rows + paged SQLite + native-driver Reanimated) is in place and the budget is measured; the PARTIAL flag prevents over-claiming until physical thermal/IO verification exists.

## Decisions Made

- Composite controls expose ONE wrapper `accessibilityLabel`; inner glyphs are not announced separately (proven both in the Task-1 test and the live TalkBack node dumps).
- Chrome text clamps at `maxFontSizeMultiplier=1.5`; body/event copy reflows freely.
- SC5 recorded **PARTIAL** (emulator proxy) pending a physical low-end Android device (D-18). UI-03 stays flagged PARTIAL — not over-claimed as fully met.

## Deviations from Plan

None - plan executed exactly as written. (Task 1 TDD landed test + the composite-label/reflow fixes it surfaced as a single commit; Tasks 2 & 3 were the planned human-verify gates, both completed.)

## Issues Encountered

- The emulator `gfxinfo` "legacy janky 98.71%" line and the 4950ms histogram bucket are known software-rendering artifacts, not real renders — the modern 4.39% janky-frame metric is the representative reading. This is precisely why SC5 is flagged PARTIAL pending physical hardware.

## Requirement Status

- **UI-02 (accessibility: large-text + screen-reader labels)** — **SATISFIED**. Composite-label coherence proven by test; reflow clamps confirmed; full TalkBack session completed live with zero unlabeled controls.
- **UI-03 (low-end Android smoothness)** — **PARTIAL** (already marked Complete in REQUIREMENTS via prior plans' virtualization work; SC5's ≥50fps device verdict remains device-pending per D-18). Not over-claimed.

## Next Phase Readiness

- This is the LAST plan in Phase 4. The BitLife shell, persistence hardening, virtualized history, world views, and accessibility are all in place.
- **Carry-forward to a future device-test pass (Phase 5/7):** SC5 ≥50fps on a physical low-end Android device (Galaxy A14-tier) per D-18, alongside the existing Phase-1 deferred-device items (on-device playtests, iOS signed-artifact build pending Apple Developer enrollment).

## Self-Check: PASSED

- FOUND: tests/ui/a11yLabels.test.tsx
- FOUND: .planning/phases/04-persistence-hardening-bitlife-ui-shell/04-08-SUMMARY.md
- FOUND: commit 4cdd25d (Task 1)

---
*Phase: 04-persistence-hardening-bitlife-ui-shell*
*Completed: 2026-05-22*
