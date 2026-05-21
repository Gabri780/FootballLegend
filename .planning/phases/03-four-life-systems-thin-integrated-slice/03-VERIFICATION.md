---
phase: 03-four-life-systems-thin-integrated-slice
verified: 2026-05-21T20:50:00Z
status: passed
score: 5/5 must-haves verified
overrides_applied: 0
human_verification_outcome:
  status: passed
  tested_on: "Android emulator (Pixel_4, dev build) 2026-05-21"
  notes: "All 3 items pass on-device after gap plan 03-09 added the Hub Life entry + badge. Life tab reachable and renders 4 system cards; events fire and surface ('Recent events: 6 new', Hub badge '12 new'); MoneyView reachable showing after-tax ledger. See 03-HUMAN-UAT.md (status: resolved). Navigation entry was deferred from 03-06 to Phase 4 scope, then pulled forward via 03-09."
re_verification:
  previous_status: gaps_found
  previous_score: 4/5
  gaps_closed:
    - "Event corpus not wired — loadEventDefs() now calls loadEventCorpus() (Gap 1 / SC1+SC3 live playability)"
    - "Divergent reputation tiers — evaluate.ts now imports canonical reputationTier from reputation.ts (CR-01 / SC3)"
    - "Scheduled follow-ups never cleared — selectEvents returns clearedScheduleIds; engine.ts drops them from SCHEDULE_ARC (CR-02)"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Install dev build; create a new career; play through 2-3 full seasons tapping 'Live a month' and advancing matchdays. Observe whether life events appear as interrupts (modal) or badge notifications."
    expected: "At least one life event (interrupt or badge with evt.-prefixed ID) surfaces during normal play. The modal resolves correctly and the badge queue displays the event system tag."
    why_human: "Cannot verify live UI event pipeline — modal rendering, badge queue animation, and tap response require running the app on device or simulator."
  - test: "Open the Life tab; verify all four system summary cards render with actual life state data; tap each proactive action (party / train / invest / buy / date)."
    expected: "Cards show real state (net worth, reputation, mental, injury status); 'Live a month' CTA advances the beat index; each proactive action applies its pre-effect without crash."
    why_human: "UI rendering, tap response, and state update require running the app."
  - test: "Verify the MoneyView ledger preview shows the correct tax country for a player signed to an ENG / ESP / ITA / GER league club (not NL)."
    expected: "After plan 03-08 fixed leagueCountryFor() to look up the player's actual league, the ledger preview should display the correct country tax rate rather than the NL default."
    why_human: "Requires running the app to observe the rendered tax preview for a specific league."
---

# Phase 3: Four Life Systems — Re-Verification Report (after 03-08 gap closure)

**Phase Goal:** The career stops being only about football. Relationships, money, public image, and health all exist as integrated systems at ~20% depth, sharing one EventEngine and one condition DSL, with content authored as data not code.
**Verified:** 2026-05-21
**Status:** human_needed
**Re-verification:** Yes — after gap closure by plan 03-08

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Player can enter a relationship, marry, have children, affair with discovery risk, divorce — consequences flow through systems (SC1) | VERIFIED | Domain math complete and unit-tested; 163 events authored including full affair→reputation→terminate_sponsors chain; `loadEventDefs()` in `lifeBeat.ts:100` now calls `loadEventCorpus()` (not `[]`); integration test (a) proves real `evt.`-prefixed events surface via `pendingLifeEvent`/`lifeBadgeQueue` on the live `runLifeBeatCommand` path. Full suite: 431/431 passing. |
| 2 | Salary/sponsorships/net worth tracked; risk-of-ruin reachable (SC2) | VERIFIED | `settleMonth` + per-league tax; `resolveInvestment` wipe-out path; `settleDivorce` proportional split; harness invariant: ruin reachable 31% over 30y; unit tests assert netWorth goes negative. Unchanged from prior verification. |
| 3 | Reputation responds to performance/scandals/sponsors; tiers gate by reputation; beef with named NPC surfaces as recurring media events (SC3) | VERIFIED | CR-01 closed: `evaluate.ts:3` imports `reputationTier` from `@/domain/life/image/reputation`; no local threshold literals remain (grep for 40/65/85 returns zero hits in evaluate.ts); event gating and sponsor economy agree at rep 35/55/75. Integration test (c) proves the affair→reputation→sponsor cascade is observable end-to-end through the live store (reputation < repBefore AND sponsors.length = 0). |
| 4 | Injuries trigger with realistic recovery/form impact; lifestyle compounds; mental health + aging observable (SC4) | VERIFIED | `injury.ts` MATCHDAY-denominated recovery; `reconcileInjuryAvailability` in `advanceMatchday`; `decrementRecovery` each tick; `injuryAvailability.test.ts` proves gating. Unchanged from prior verification. |
| 5 | Non-engineer authors an event end-to-end (Zod JSON + DSL, locale keys + stable IDs) without code review; ≥150 events ship (SC5) | VERIFIED | `tools/content-validate/validate.ts` + CI gate; `EventDef` Zod schema; 163 events across 12 JSON files confirmed by raw JSON count; `validate:content` passes; all strings via `t()` keys. Unchanged. |

**Score:** 5/5 truths verified

---

### CR-01 Closure Verification

Checked directly in `src/domain/events/evaluate.ts`:

- Line 3: `import { reputationTier } from '@/domain/life/image/reputation';`
- Line 45: `return reputationTier(rm.stats.reputation) >= c.tier;`
- `grep -n "40|65|85" src/domain/events/evaluate.ts` — returns only a comment reference (line 20 mentions "40/65/85 copy was deleted") with zero numeric literals remaining.
- The local `REPUTATION_TIER_THRESHOLDS` const and private `reputationTier` function confirmed absent.
- Canonical thresholds (35/55/75) now govern both event gating and the sponsor economy.

### CR-02 Closure Verification

Checked directly in `src/domain/events/select.ts` and `src/domain/events/engine.ts`:

- `selectEvents` now returns `SelectResult { selected: SelectedEvent[]; clearedScheduleIds: string[] }`.
- `clearedScheduleIds` is populated from all `dueIds` (every entry in `arcs[SCHEDULE_ARC].data` where `fireAtBeat <= ctx.beatIndex`). Cleared on DUE (not on SELECTION — any due scheduled id is consumed the beat it becomes due, regardless of whether the weighted pick selected it, so the force-eligibility window is exactly one beat).
- `engine.ts:75-80` consumes `clearedScheduleIds` and deletes each id from `arcs[SCHEDULE_ARC].data` in the outgoing `life'` state, after minor auto-resolution so a minor scheduled this beat (with `inBeats >= 1`) is never prematurely consumed.
- Integration test (b) proves end-to-end: `appearances === 1` for `evt.relationships.affair_exposure_check` across 6 beats; `finalSchedule[followUpId]` is `undefined` after firing.

Note: the SUMMARY metadata entry states "CR-02 clears on FIRE (selected this beat)." The actual code clears on DUE (all due IDs). This discrepancy is within the SUMMARY self-narration and does not affect correctness — clearing on DUE is the safer invariant (prevents infinite re-fire even when the cap outcompetes the event), and the integration test confirms fire-once behavior. The SUMMARY deviation note (item 2) correctly describes the final implemented semantics in its body text ("one that fires is removed and can never re-fire"); the metadata header is misleading but the code and tests are authoritative.

### Gap 1 Closure Verification

Checked directly in `src/stores/commands/lifeBeat.ts`:

- Line 11: `import { loadEventCorpus } from '@/content/events/eventCorpus';`
- Lines 99-101: `function loadEventDefs(): EventDefT[] { return loadEventCorpus(); }`
- Line 167: `const defs = loadEventDefs();` — called inside `runLifeBeatCommand` before `runLifeBeat`.
- `src/content/events/eventCorpus.ts` statically imports all 12 corpus JSON files (relationships/affair, divorce, family; money/assets, investments, sponsors; image/beef, press, scandal; health/injury, lifestyle, surgery) in byte-identical stable order.
- Raw JSON count across all 12 files: **163 events**.
- Module-level memo ensures parse-once per session; no `node:fs`, `node:path`, or `tools/` imports present (grep confirmed).

---

## Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/content/events/eventCorpus.ts` | RN-safe loader exporting `loadEventCorpus()` | VERIFIED | Created by 03-08; 12 static JSON imports; `EventDef.parse` on each; memoized; 163 events returned |
| `src/stores/commands/lifeBeat.ts` | `loadEventDefs()` returns wired corpus | VERIFIED | Line 100 calls `loadEventCorpus()`; import at line 11; no `return []` stub |
| `src/domain/events/evaluate.ts` | Uses canonical `reputationTier` | VERIFIED | Imports from `@/domain/life/image/reputation`; zero local threshold literals |
| `src/domain/events/select.ts` | Returns `SelectResult` with `clearedScheduleIds` | VERIFIED | `SelectResult` interface at lines 43-46; `clearedScheduleIds = [...dueIds]` at line 115 |
| `src/domain/events/engine.ts` | Consumes `clearedScheduleIds`; drops from SCHEDULE_ARC | VERIFIED | Lines 75-80 delete cleared ids from `arcs[SCHEDULE_ARC].data` in `life'` |
| `tests/integration/lifeEventsFire.test.ts` | Live-path proof: events fire, schedule fires once, cascade observable | VERIFIED | 3/3 tests pass; drives `runLifeBeatCommand`/`resolveLifeEvent`; assertions on live store state |
| `src/content/events/**/*.json` | ≥150 events across all four systems | VERIFIED | 163 events: affair(4)/divorce(2)/family(37)/assets(34)/investments(4)/sponsors(4)/beef(3)/press(33)/scandal(3)/injury(3)/lifestyle(34)/surgery(2) |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `lifeBeat.ts` | `eventCorpus.ts` | `loadEventDefs()` calls `loadEventCorpus()` | VERIFIED | Line 11 import; line 100 return; line 167 call site |
| `evaluate.ts` | `reputation.ts` | `import { reputationTier }` | VERIFIED | Line 3 import; line 45 usage in `reputation_tier_gte` case |
| `select.ts` | `engine.ts` | `clearedScheduleIds` returned; engine deletes from SCHEDULE_ARC | VERIFIED | `selectEvents` returns `SelectResult`; `engine.ts:53` destructures both; `engine.ts:75-80` performs deletion |
| `advanceMatchday.ts` | `lifeBeat.ts` | `runLifeBeatCommand()` on cadence boundary | VERIFIED | Unchanged from prior verification |
| `LifeTab.tsx` | `lifeBeat.ts` | "Live a month" dispatches `runLifeBeatCommand` | VERIFIED | Unchanged from prior verification |
| `LifeEventModal.tsx` | `lifeBeat.ts` resolveLifeEvent | Choice tap dispatches `resolveLifeEvent(choiceIndex)` | VERIFIED | Unchanged from prior verification |

---

## Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `LifeTab.tsx` | `life` from `useCareerStore` | `careerStore.life`, set by `setLife` in `lifeBeat.ts` | YES — real `LifeStateV3T` seeded by `seedLifeState` | FLOWING |
| `LifeEventModal.tsx` | `pendingLifeEvent` | set by `setPendingLifeEvent` in `lifeBeat.ts` when major event fires | YES — integration test (a) proves real events now surface | FLOWING |
| `CascadeCard.tsx` | `steps` prop | passed from `pendingLifeEvent.cascadePreview` | YES — cascade visible when pendingLifeEvent is populated | FLOWING |
| `LifeTab.tsx` | `badgeQueue` | populated by `enqueueLifeBadge` in `lifeBeat.ts` | YES — integration test (a) proves minor events enqueue real `evt.`-prefixed badges | FLOWING |
| `MoneyView.tsx` | ledger lines | `settleMonth()` with `leagueCountryFor()` | YES — `leagueCountryFor()` now resolves actual league country; falls back to NL only when league lookup fails | FLOWING (with NL fallback for edge case) |

Note on MoneyView: `leagueCountryFor()` (lifeBeat.ts lines 75-89) was fixed in 03-08 — it now looks up the player's actual league via the world store and calls `loadLeague().country`. The prior `country.NL` hard-coding (IN-03) is resolved at the code level. Human verification remains to confirm the rendered output in the live app.

---

## Behavioral Spot-Checks

Step 7b: Live path verified programmatically via integration test suite (`tests/integration/lifeEventsFire.test.ts` — 3 tests, all PASS). Running the React Native app on device/simulator is deferred to human verification.

---

## Probe Execution

Step 7c: No probe scripts declared in PLAN files or found in conventional paths. SKIPPED.

---

## Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|---------|
| LIFE-REL-01 | 03-04, 03-07 | Player can enter relationships; partner attributes affect events | SATISFIED | Events now fire in live app; affair/family events reachable via `runLifeBeatCommand` |
| LIFE-REL-02 | 03-04, 03-07 | Affair system with risk of exposure feeding public-image system | SATISFIED | Integration test (c) proves affair→reputation→sponsor cascade end-to-end |
| LIFE-REL-03 | 03-07 | Children system with milestones and attribute impact | SATISFIED | Family events reachable in live app; integration test (a) confirms events fire |
| LIFE-REL-04 | 03-04, 03-07 | Divorce with realistic financial and emotional consequences | SATISFIED | Divorce events reachable in live app; `settleDivorce()` complete |
| LIFE-REL-05 | 03-07 | Family events surface periodically as decision moments | SATISFIED | 37 family events reachable in live app |
| LIFE-MONEY-01 | 03-03, 03-05 | Salary, taxes, net worth tracked; income from contract+sponsors+investments | SATISFIED | Ledger fires on every beat; league country lookup fixed |
| LIFE-MONEY-02 | 03-03, 03-07 | Player can buy houses, cars, luxury items with maintenance + resale | SATISFIED | 34 asset events reachable in live app |
| LIFE-MONEY-03 | 03-03, 03-07 | Sponsorship deals tied to reputation, pay over time, break on collapse | SATISFIED | 4 sponsor events reachable; tier gating now uses canonical thresholds (CR-01) |
| LIFE-MONEY-04 | 03-03, 03-07 | Investment opportunities with risk and reward | SATISFIED | 4 investment events reachable in live app |
| LIFE-MONEY-05 | 03-03, 03-05 | Risk of ruin: bad events can deplete net worth to zero | SATISFIED | Harness invariant: ruin reachable 31%; netWorth can go negative |
| LIFE-IMG-01 | 03-03, 03-05 | Reputation evolves on performance, scandals, sponsorship, social activity | SATISFIED | Reputation updates each beat; CR-01 aligns event gating with sponsor economy |
| LIFE-IMG-02 | 03-07 | Press system with interviews, opinion pieces, headlines | SATISFIED | 33 press events reachable in live app |
| LIFE-IMG-03 | 03-07 | Social media activity affects reputation | SATISFIED | Scandal events with social-media choices reachable in live app |
| LIFE-IMG-04 | 03-03, 03-07 | Scandal system, fame-amplified | SATISFIED | 3 scandal events reachable; `applyScandal` fame-amplified |
| LIFE-IMG-05 | 03-04, 03-07 | Beef system: rivalries with NPC stars affecting sponsorships | SATISFIED | 3 beef events reachable; `beef.ts` bound to `world.namedStars` |
| LIFE-HEALTH-01 | 03-04, 03-05 | Injuries with realistic recovery times affecting availability and form | SATISFIED | `reconcileInjuryAvailability` in `advanceMatchday`; gating proven in `injuryAvailability.test.ts` |
| LIFE-HEALTH-02 | 03-04, 03-07 | Lifestyle choices compound over time | SATISFIED | 34 lifestyle events reachable in live app; `lifestyleDeclineMultiplier` ±15% |
| LIFE-HEALTH-03 | 03-04 | Mental health tracks stress/burnout/confidence | SATISFIED | `applyMental` 0-100 bounded meter; signals from divorce/scandal/injury/success |
| LIFE-HEALTH-04 | 03-04 | Aging curve reduces attributes after peak, increases injury risk | SATISFIED | `lifestyleDeclineMultiplier` modulates peak curve; proneness increases with age |
| LIFE-HEALTH-05 | 03-04, 03-07 | Surgeries with cost and outcome variance | SATISFIED | 2 surgery events reachable; `resolveSurgery` vs `resolveConservative` outcome variance |
| CONTENT-01 | 03-01, 03-07 | Data-driven event authoring pipeline; non-engineers can ship events without code review | SATISFIED | `validate` CLI + CI gate; `EventDef` Zod schema; DSL allow-list; 163 events validated |

All 21 requirements: SATISFIED.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/stores/commands/lifeBeat.ts` | 65 | `lifestyleTagFor` reads `flags.partied_recently` which is never cleared (WR-05) | WARNING | A single "party" tap permanently locks lavish burn tier; pre-existing warning, not introduced by 03-08 |
| `src/domain/economy/scales.ts` | 52-60 | `formatEuro` renders negative amounts as `€-60000` instead of `-€60k` (WR-01) | WARNING | MoneyView ledger debits display without abbreviation and misplaced sign; pre-existing, not introduced by 03-08 |

**Debt marker gate:** No unreferenced TBD/FIXME/XXX markers found in any file modified by plan 03-08. Gate: PASS.

The two prior BLOCKER anti-patterns (`loadEventDefs() = []` and the divergent threshold table) are confirmed closed.

---

## Human Verification Required

### 1. Life events fire in the live app

**Test:** Install dev build; create a new career; play through 2-3 full seasons tapping "Live a month" and advancing matchdays. Observe whether any life events appear as interrupts (modal) or badge notifications.
**Expected:** At least one life event with an `evt.`-prefixed ID surfaces as a modal interrupt or badge entry. The modal shows 2-4 choices; tapping a choice resolves it and resumes the game.
**Why human:** Cannot verify live UI event pipeline — modal rendering, badge queue animation, and tap response require running the app on device or simulator. The automated integration test proves the store-layer pipeline; the human test confirms the UI layer connects correctly.

### 2. Life tab system cards and proactive actions

**Test:** Open the Life tab; verify all four system summary cards render with actual life state data; tap each proactive action (party / train / invest / buy / date).
**Expected:** Cards show real state (net worth, reputation, mental, injury status); "Live a month" CTA advances the beat index; proactive actions apply their pre-effects without crash.
**Why human:** UI rendering, tap response, and state update require running the app.

### 3. MoneyView tax country after leagueCountryFor() fix

**Test:** Sign a new career to a club in ENG/ESP/ITA/GER; open the Money view and check the ledger tax line.
**Expected:** The tax rate displayed matches the player's actual league country, not NL. (The `leagueCountryFor()` fix in 03-08 resolves IN-03 at the code level; this confirms the UI correctly reflects the fix.)
**Why human:** Requires running the app to observe the rendered ledger for a specific league assignment.

---

## Re-Verification Summary

**Both prior blockers are closed and confirmed in the codebase:**

**Gap 1 (corpus not wired):** `src/stores/commands/lifeBeat.ts:100` definitively returns `loadEventCorpus()` — not `[]`. The import chain is present and the integration test drives 12+ live beats, observing real `evt.`-prefixed events surfacing through `pendingLifeEvent` and `lifeBadgeQueue`. SC1 and SC3 live playability is achieved.

**Gap 2 (CR-01 divergent thresholds):** `src/domain/events/evaluate.ts` imports `reputationTier` from `@/domain/life/image/reputation` and contains zero local threshold literals. Event gating and sponsor economy agree at rep 35/55/75. The integration test (c) proves the cascade flows end-to-end through the live store with the correct tier semantics.

**CR-02 (dormant blocker now closed):** `selectEvents` returns `clearedScheduleIds`; `engine.ts` deletes them from `arcs[SCHEDULE_ARC].data`. The integration test (b) proves a scheduled follow-up fires exactly once and the schedule arc entry is absent after firing.

**Golden fixtures:** All four golden suites (career, match, offers, rng/subStreams) pass with no snapshot changes. Full suite: 431/431 passing. The life sub-streams are name-derived and draw zero base-stream values; baseState is unperturbed.

**The phase goal is technically achieved** — all four life systems are integrated at ~20% depth, sharing one EventEngine and one condition DSL, with content authored as data. The remaining human verification items test UI rendering and live-app behaviour that the automated suite cannot exercise.

---

*Verified: 2026-05-21*
*Verifier: Claude (gsd-verifier)*
*Re-verification after: 03-08-SUMMARY.md gap closure*
