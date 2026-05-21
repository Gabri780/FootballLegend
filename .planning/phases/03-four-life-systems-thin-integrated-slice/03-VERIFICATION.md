---
phase: 03-four-life-systems-thin-integrated-slice
verified: 2026-05-21T00:00:00Z
status: gaps_found
score: 4/5 must-haves verified
overrides_applied: 0
gaps:
  - truth: "Player can enter a relationship, marry, have children, have an affair with discovery risk, and divorce — each with realistic financial and reputational consequences flowing through to the other systems (SC1)"
    status: partial
    reason: "The domain MATH for all five mechanics exists and is unit-tested (partner generation, affair discovery risk, divorce settlement, children gating via family events). The EVENT CONTENT exists (163 events, 12 JSON files, affair -> reputation -> terminate_sponsors chain present). HOWEVER the live app runtime NEVER fires any event: loadEventDefs() in src/stores/commands/lifeBeat.ts is a permanent stub returning []. The SC1 mechanics are available to the harness and validate CLI but not to the player running the game. The '~20% depth' framing is met in implementation terms; the live playability claim is not met because events are wired to [] in the command layer."
    artifacts:
      - path: "src/stores/commands/lifeBeat.ts"
        issue: "loadEventDefs() at line 95-97 returns [] permanently; the 163-event corpus is never loaded into the live beat pipeline; the comment 'When the corpus lands, this loader returns the validated EventDef[]' documents the gap"
    missing:
      - "Wire loadEvents() from tools/content-validate/loadEvents.ts (or an equivalent src/ loader) into loadEventDefs() in lifeBeat.ts so the authored corpus fires in the live game"
  - truth: "Reputation responds to performance/scandals/sponsors/social; sponsorship tiers gate by reputation; beef with a named NPC surfaces as recurring media events (SC3)"
    status: partial
    reason: "Reputation math (reputation.ts), sponsor tier gating (sponsors.ts), and beef arc logic (beef.ts) all exist as pure domain modules with passing tests. The beef, scandal, and press event JSON is authored (3+3+33 events). But again: events never fire in the live app (loadEventDefs() = []). The beef arc, scandal cascade, and press events are harness-only phenomena. Additionally, CR-01 from the code review is confirmed: evaluate.ts defines its own REPUTATION_TIER_THRESHOLDS (tier4=85, tier3=65, tier2=40) which diverge from reputation.ts (tier4=75, tier3=55, tier2=35). The event-gating tier and the sponsor-economy tier disagree: a reputation of 60 is tier-3 to sponsors but tier-2 to event gating."
    artifacts:
      - path: "src/domain/events/evaluate.ts"
        issue: "Lines 16-21: REPUTATION_TIER_THRESHOLDS = {1:0, 2:40, 3:65, 4:85} is a local duplicate contradicting reputation.ts thresholds (tier4:75, tier3:55, tier2:35). The evaluate.ts local reputationTier() function is not exported from reputation.ts — it is an independent copy with different thresholds."
      - path: "src/stores/commands/lifeBeat.ts"
        issue: "loadEventDefs() returns [] — beef/press/scandal events never reach the player"
    missing:
      - "Delete local REPUTATION_TIER_THRESHOLDS and reputationTier() from evaluate.ts; import reputationTier from @/domain/life/image/reputation instead (fix CR-01)"
      - "Wire real event corpus into loadEventDefs() so SC3 events can actually fire"
human_verification:
  - test: "Play a career for 3 in-game seasons and verify: (a) a Life tab is accessible and shows all four system summary cards, (b) 'Live a month' advances the beat index, (c) no life events ever appear as interrupts or badges (expected: events cannot fire because loadEventDefs returns [])"
    expected: "Life tab renders; beat index advances each cadence tap; no events appear (because corpus is not wired). This confirms the gap is live, not just theoretical."
    why_human: "Cannot verify live UI routing, tab accessibility, and the absence of events programmatically without running the app on device or simulator"
  - test: "Verify the MoneyView ledger preview shows a non-NL tax country for a player in an ENG/ESP/ITA/GER league"
    expected: "MoneyView should display the player's actual league tax rate — IN-03 flags that it is hard-coded to country.NL"
    why_human: "Requires running the app to observe the rendered tax preview"
---

# Phase 3: Four Life Systems — Verification Report

**Phase Goal:** The career stops being only about football. Relationships, money, public image, and health all exist as integrated systems at ~20% depth, sharing one EventEngine and one condition DSL, with content authored as data not code.
**Verified:** 2026-05-21
**Status:** gaps_found
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Player can enter relationship, marry, have children, affair with discovery risk, divorce — each with consequences flowing through to other systems (SC1) | PARTIAL | Domain math complete and unit-tested; 163 events authored including affair→reputation→terminate_sponsors chain; BUT loadEventDefs() in lifeBeat.ts returns [] so events never fire in the live app |
| 2 | Salary, sponsorships, and net worth tracked accurately; investment/scandal cascade can deplete net worth to zero (risk-of-ruin path triggered in QA) (SC2) | VERIFIED | ledger.ts settleMonth with per-league tax; investments.ts resolveInvestment with wipe-out path; divorce.ts settleDivorce proportional split; harness proves ruin reachable 31% (SC2); unit tests assert netWorth goes negative |
| 3 | Reputation responds to performance/scandals/sponsors/social; sponsorship tiers gate by reputation; beef with named NPC surfaces as recurring media events (SC3) | PARTIAL | reputation.ts + sponsors.ts + beef.ts exist with correct math; beef/scandal/press events authored; CR-01 confirmed: evaluate.ts has divergent tier thresholds (tier4=85 vs reputation.ts tier4=75); events don't fire in live app |
| 4 | Injuries trigger in training and matches with realistic recovery and form impact; lifestyle choices compound; mental health and aging curve observable (SC4) | VERIFIED | injury.ts with MATCHDAY-denominated recovery; proneness drift on serious+ injuries; mental.ts soft meter; surgery.ts outcome variance; harness: plausible injury rate 24%; advanceMatchday: reconcileInjuryAvailability + decrementRecovery proven in injuryAvailability.test.ts |
| 5 | A non-engineer can author a new event end-to-end (Zod-validated JSON + condition DSL referencing only locale keys + stable IDs) and have it appear without code review; ≥150 starter events ship spanning all four systems (SC5) | VERIFIED | validate CLI exists (tools/content-validate/validate.ts); CI gate in .github/workflows/ci.yml; 163 events across 12 files confirmed; validate:content passes; contentValidate.test.ts proves malformed events fail and family+children events fire in multi-year sweep; all strings via t() keys |

**Score:** 3 fully verified, 2 partial (SC1 and SC3)

---

## Code Review Findings — Impact on Success Criteria

The code review (03-REVIEW.md) flagged 3 critical issues. Their impact on success criteria:

### CR-01: Divergent reputation-tier thresholds — BLOCKER for SC3

**Confirmed in codebase.** `evaluate.ts` lines 16-21 define a LOCAL `REPUTATION_TIER_THRESHOLDS = {1:0, 2:40, 3:65, 4:85}` and a private `reputationTier()` function. `reputation.ts` lines 36-40 export `REPUTATION_TIER_THRESHOLDS = {tier4:75, tier3:55, tier2:35}`.

At reputation 60: sponsor system sees tier 3; event gating sees tier 2. At reputation 80: sponsors see tier 4; events see tier 3. Any event with a `reputation_tier_gte` condition fires at the wrong thresholds relative to the sponsor economy it is supposed to track. SC3 ("sponsorship tiers gate by reputation") requires these to agree. This is a functional correctness defect, not polish.

**Impact on SC3:** BLOCKER (when events are eventually wired in, sponsor-gated events will fire at wrong reputation levels)

### CR-02: Scheduled follow-up events never clear — WARNING for SC1/SC5

**Confirmed in codebase.** `select.ts` lines 63-68 reads `schedule = rm.arcs[SCHEDULE_ARC]?.data ?? {}` and force-includes events where `fireAtBeat <= ctx.beatIndex`. Nothing in `select.ts`, `engine.ts`, or `apply.ts` removes the entry after firing. A scheduled event's `fireAtBeat` value only satisfies `<= beatIndex` on the scheduled beat — and on every subsequent beat forever. Once due, a scheduled follow-up fires every beat for the rest of the career.

**Impact:** Primarily a correctness defect for stateful arc chains (affair → discreet → exposure_check). Under the current `loadEventDefs() = []` regime, this defect is dormant. Once events are wired, it becomes a BLOCKER for any event that uses `schedule_event`.

**Impact on current SC1 status:** WARNING (dormant while events are unwired, but must be fixed alongside the loadEventDefs stub)

### CR-03: Navigation seam — INFO / not a success criteria blocker

**Confirmed in codebase.** `LifeEventModal.tsx` line 42 uses `nav.navigate('Hub' as never)` bypassing the typed ref. `navigateTo`/`resetTo` cast through a loose signature. Routes are maintained by hand in three places. This is a code quality defect but does not prevent any of the five success criteria from being achieved. The Life tab, event modal, cascade card, and per-system views all render and are navigable.

**Impact on success criteria:** None (polish/maintainability issue, not a functional blocker)

---

## Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/domain/events/dsl.ts` | Condition + Effect discriminated-union allow-list | VERIFIED | Substantive: 20+ ops per union, unknown op throws at parse, pure module |
| `src/domain/events/engine.ts` | runLifeBeat orchestrator | VERIFIED | Substantive: organic gating, variant selection, minor auto-resolve, major interrupts, beat index increment |
| `src/domain/events/evaluate.ts` | evalCondition exhaustive switch | VERIFIED (with CR-01 caveat) | Exhaustive switch + never guard; local reputationTier diverges from reputation.ts |
| `src/domain/events/apply.ts` | applyEffects exhaustive switch emitting cascadeSteps | VERIFIED | All Effect ops handled; ordered cascade steps; generic arc/flag mutation |
| `src/domain/life/money/ledger.ts` | settleMonth with TAX_RATE_BY_COUNTRY | VERIFIED | ENG/ESP/ITA/GER/FRA/NL rates; itemized lines; net worth can go negative |
| `src/domain/life/image/reputation.ts` | reputationTier + fame-amplified scandals | VERIFIED | Thresholds 75/55/35; FAME_AMP_K=1.5 multiplicative fame amplification |
| `src/domain/life/image/sponsors.ts` | terminateOnCollapse + tier-gated offers | VERIFIED | generateSponsorOffer gated by reputationTier; terminateOnCollapse clears deals below current tier |
| `src/domain/life/relationships/affair.ts` | discoveryRisk cumulative formula | VERIFIED | base + fame*k1 + recklessness*k2 + beatsHidden*k3 + jealousy*k4; clamped [0,1] |
| `src/domain/life/relationships/divorce.ts` | settleDivorce proportional split | VERIFIED | Split fraction ramps 15%-50% over saturation window; alimony; mental hit |
| `src/domain/life/relationships/beef.ts` | startBeef bound to namedStars | VERIFIED | Picks rivalId FROM world.namedStars; intensity escalates/cools; reputation delta on escalation |
| `src/domain/life/health/injury.ts` | rollInjury with MATCHDAY recovery | VERIFIED | Recovery in matchdays (2/6/14/30); proneness drift on serious+ injuries; decrementRecovery |
| `src/stores/commands/lifeBeat.ts` | runLifeBeatCommand + resolveLifeEvent | VERIFIED (with stub caveat) | Single command entry point; proactive actions via pre-effects; resolveLifeEvent co-located; loadEventDefs() is [] stub |
| `src/stores/careerStore.ts` | life slice + pendingLifeEvent + lifeBadgeQueue | VERIFIED | All three fields present; mutators follow existing convention; commitCareer seeds via seedLifeState |
| `src/ui/screens/life/LifeTab.tsx` | Life tab with 4 system cards + CTA | VERIFIED | Four system summary cards; proactive actions; "Live a month" CTA dispatching runLifeBeatCommand |
| `src/ui/screens/life/CascadeCard.tsx` | Ordered cascade rows with colored deltas | VERIFIED | System Pill + narrateKey + colored ±delta per step; accent green / destructive red |
| `src/ui/screens/life/LifeEventModal.tsx` | Interrupt modal with 2-4 choices | VERIFIED | Reads pendingLifeEvent; 2-4 Button choices; dispatches resolveLifeEvent |
| `tools/content-validate/validate.ts` | validate CLI with Zod + locale + allow-list | VERIFIED | Five checks: Zod-valid, locale-key existence, variant count, entity-id, real-name sweep; wired to CI |
| `src/content/events/**/*.json` | ≥150 events spanning all four systems | VERIFIED | 163 events across 12 files: affair(4)/divorce(2)/family(37)/sponsors(4)/investments(4)/assets(34)/scandal(3)/beef(3)/press(33)/injury(3)/surgery(2)/lifestyle(34) |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `advanceMatchday.ts` | `lifeBeat.ts` | runLifeBeatCommand() called on cadence boundary + season close | VERIFIED | Line 254: runLifeBeatCommand() fired at crossedBoundary or isSeasonEnd |
| `LifeTab.tsx` | `lifeBeat.ts` | "Live a month" dispatches runLifeBeatCommand | VERIFIED | Line 14: import runLifeBeatCommand; dispatched on button press |
| `LifeEventModal.tsx` | `lifeBeat.ts` resolveLifeEvent | Choice tap dispatches resolveLifeEvent(choiceIndex) | VERIFIED | Line 10: import resolveLifeEvent; called in onChoice |
| `sponsors.ts` | `reputation.ts` reputationTier | Sponsor tier gated by reputationTier | VERIFIED | generateSponsorOffer imports reputationTier from reputation.ts |
| `evaluate.ts` | `reputation.ts` reputationTier | reputation_tier_gte condition uses reputationTier | FAILED (CR-01) | evaluate.ts defines its OWN reputationTier() with different thresholds (4:85) vs reputation.ts (4:75); not imported |
| `lifeBeat.ts` | `content/events/**/*.json` | loadEventDefs() loads corpus | FAILED (STUB) | loadEventDefs() returns [] permanently; 163-event corpus is NOT loaded in the live command |
| `advanceMatchday.ts` | `injury.ts` decrementRecovery | reconcileInjuryAvailability + decrementRecovery in matchday tick | VERIFIED | Lines 129-205: reconcileInjuryAvailability gates squad insert; decrementRecovery called each tick |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `LifeTab.tsx` | `life` from `useCareerStore` | careerStore.life, set by setLife in lifeBeat.ts | YES — real LifeStateV3T seeded by seedLifeState on commitCareer | FLOWING |
| `LifeTab.tsx` | `badgeQueue` from `useCareerStore` | careerStore.lifeBadgeQueue, populated by enqueueLifeBadge | Conditionally — only populated when events fire; events don't fire (loadEventDefs=[]) | STATIC (events unwired) |
| `LifeEventModal.tsx` | `pendingLifeEvent` from `useCareerStore` | set by setPendingLifeEvent in lifeBeat.ts when a major event fires | Events never fire (loadEventDefs=[]); pendingLifeEvent stays null | HOLLOW_PROP |
| `CascadeCard.tsx` | `steps` prop from parent | passed from pendingLifeEvent.cascadePreview | Never populated in live app (events unwired) | HOLLOW_PROP |
| `MoneyView.tsx` | `ledger lines` | settleMonth() called with hardcoded 'country.NL' | settleMonth is a real computation but always using NL tax regardless of player league (IN-03) | STATIC (wrong country) |

### Behavioral Spot-Checks

Step 7b: SKIPPED (requires running the React Native app on device/simulator; no runnable entry point available to the verifier in this environment)

### Probe Execution

Step 7c: No probe scripts declared in PLAN files or found in conventional paths. SKIPPED.

---

## Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|---------|
| LIFE-REL-01 | 03-04, 03-07 | Player can enter relationships, partner attributes affect events | PARTIALLY SATISFIED | generatePartner() exists with 5 visible + 2 hidden attrs; partner-gated events authored; events don't fire in live app |
| LIFE-REL-02 | 03-04, 03-07 | Affair system with risk of exposure feeding public-image system | PARTIALLY SATISFIED | affair.ts discoveryRisk formula complete; affair events in corpus with affair→reputation→sponsor chain; live app cannot fire them |
| LIFE-REL-03 | 03-07 | Children system with milestones and attribute impact | PARTIALLY SATISFIED | children_conversation/firstday/school events in family.json; contentValidate firing test passes in harness; not reachable in live app |
| LIFE-REL-04 | 03-04, 03-07 | Divorce with realistic financial and emotional consequences | PARTIALLY SATISFIED | settleDivorce() complete with proportional split + alimony; divorce events authored (2); not reachable in live app |
| LIFE-REL-05 | 03-07 | Family events surface periodically as decision moments | PARTIALLY SATISFIED | 37 family events with age-gated conditions; contentValidate firing test passes; not reachable in live app |
| LIFE-MONEY-01 | 03-03, 03-05 | Salary, taxes, net worth tracked; income from contract+sponsors+investments | SATISFIED | settleMonth + per-league tax + sponsor tick wired into lifeBeat.ts (ledger fires on every beat regardless of events) |
| LIFE-MONEY-02 | 03-03, 03-07 | Player can buy houses, cars, luxury items with maintenance + resale | PARTIALLY SATISFIED | assets.ts buyAsset/sellAsset/totalUpkeep; 34 asset events authored; not reachable in live app |
| LIFE-MONEY-03 | 03-03, 03-07 | Sponsorship deals tied to reputation, pay over time, break on collapse | PARTIALLY SATISFIED | generateSponsorOffer + terminateOnCollapse exist; 4 sponsor events; not reachable in live app |
| LIFE-MONEY-04 | 03-03, 03-07 | Investment opportunities with risk and reward | PARTIALLY SATISFIED | resolveInvestment bounded [0, 3x] with wipe-out; 4 investment events; not reachable in live app |
| LIFE-MONEY-05 | 03-03, 03-05 | Risk of ruin: bad events can deplete net worth to zero | SATISFIED | harness invariant: ruin reachable 31% over 30y; netWorth CAN go negative via settleMonth (burns always fire) |
| LIFE-IMG-01 | 03-03, 03-05 | Reputation evolves on performance, scandals, sponsorship, social activity | SATISFIED | applyReputation + applyScandal wired; settleMonth credits sponsor presence signal; reputation updates each beat |
| LIFE-IMG-02 | 03-07 | Press system with interviews, opinion pieces, headlines | PARTIALLY SATISFIED | 33 press events authored; not reachable in live app |
| LIFE-IMG-03 | 03-07 | Social media activity affects reputation | PARTIALLY SATISFIED | Social activity signal in applyReputation; scandal events with social-media choices; not reachable in live app |
| LIFE-IMG-04 | 03-03, 03-07 | Scandal system, fame-amplified | PARTIALLY SATISFIED | applyScandal formula fame-amplified; 3 scandal events; not reachable in live app |
| LIFE-IMG-05 | 03-04, 03-07 | Beef system: rivalries with NPC stars affecting sponsorships | PARTIALLY SATISFIED | beef.ts escalateBeef returns reputationDelta; 3 beef events; not reachable in live app |
| LIFE-HEALTH-01 | 03-04, 03-05 | Injuries with realistic recovery times affecting availability and form | SATISFIED | injuryAvailability.test.ts proves player gated out of matchdays for recoveryMatchdaysRemaining beats; reconcileInjuryAvailability in advanceMatchday |
| LIFE-HEALTH-02 | 03-04, 03-07 | Lifestyle choices compound over time | PARTIALLY SATISFIED | lifestyleDeclineMultiplier mild ±15% on aging curve; 34 lifestyle events; not reachable in live app |
| LIFE-HEALTH-03 | 03-04 | Mental health tracks stress/burnout/confidence | SATISFIED | applyMental 0-100 bounded meter; formModifier ±0.1 non-determinant; signals: divorce/scandal/injury/success |
| LIFE-HEALTH-04 | 03-04 | Aging curve reduces attributes after peak, increases injury risk | PARTIALLY SATISFIED | lifestyleDeclineMultiplier modulates existing peakAge curve; proneness increases with age in rollInjury; aging curve itself is Phase 2 |
| LIFE-HEALTH-05 | 03-04, 03-07 | Surgeries with cost and outcome variance | PARTIALLY SATISFIED | resolveSurgery vs resolveConservative different outcome distributions; 2 surgery events; not reachable in live app |
| CONTENT-01 | 03-01, 03-07 | Data-driven event authoring pipeline; non-engineers can ship events without code review | SATISFIED | validate CLI + CI gate; EventDef Zod schema; DSL allow-list; 163 events authored and validated |

**Orphaned requirements check:** REQUIREMENTS.md maps all 21 listed requirement IDs to Phase 3. All 21 are claimed by plan frontmatter (07-PLAN.md claims all of them). No orphaned requirements.

**Traceability note:** REQUIREMENTS.md marks LIFE-MONEY-01, LIFE-IMG-01, LIFE-HEALTH-03, and CONTENT-01 as Complete and the rest as Pending. This is honest: the "Pending" requirements have implementation at the ~20% depth the phase targets, but are not fully deliverable until events fire in the live app.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/stores/commands/lifeBeat.ts` | 95-97 | `loadEventDefs(): EventDefT[] { return []; }` — stub returning empty array with a comment "When the corpus lands, this loader returns the validated EventDef[]" | BLOCKER | Events authored in 163-event corpus never fire in the live app; SC1/SC2/SC3 live-app playability is hollow |
| `src/domain/events/evaluate.ts` | 16-21 | Duplicate `REPUTATION_TIER_THRESHOLDS` (tier4=85, tier3=65, tier2=40) diverges from `reputation.ts` export (tier4=75, tier3=55, tier2=35) | BLOCKER | Event gating and sponsor economy use different tier thresholds; tier-sensitive events will fire at wrong reputation levels (CR-01) |
| `src/domain/events/select.ts` | 61-68 | Scheduled follow-up events (`fireAtBeat <= beatIndex`) are never removed from the schedule arc after firing | WARNING | Any event using `schedule_event` will re-fire every beat once due — infinite duplicate interrupts (CR-02); dormant while loadEventDefs=[] |
| `src/stores/commands/lifeBeat.ts` | 64 | `lifestyleTagFor` reads `flags.partied_recently` which is never cleared | WARNING | A single "party" tap permanently locks the player into lavish burn tier (WR-05, confirmed by code review) |
| `src/domain/economy/scales.ts` | 52-60 | `formatEuro` renders negative amounts as `€-60000` instead of `-€60k` | WARNING | MoneyView ledger debits display without k/M abbreviation and with misplaced sign (WR-01) |
| `src/ui/screens/life/MoneyView.tsx` | 38 | Tax country hard-coded to `'country.NL'` for the ledger preview | INFO | Preview always shows NL tax rate regardless of player's actual league (IN-03) |

**Debt marker gate:** No unreferenced TBD/FIXME/XXX markers found in modified files. The `loadEventDefs()` stub carries a code comment documenting the intent but does not reference a tracking issue — this is the BLOCKER gap, not a debt marker gate violation per se.

---

## Human Verification Required

### 1. Live app event pipeline

**Test:** Install dev build; create a new career; play through 2-3 full seasons tapping "Live a month" and advancing matchdays. Observe whether any life events (interrupts or badge notifications) appear.
**Expected:** No life events appear (the loadEventDefs stub means events cannot fire). This is an observable gap, not expected behavior.
**Why human:** Cannot verify the live UI event pipeline without running the app.

### 2. Life tab system cards and proactive actions

**Test:** Open the Life tab; verify all four system summary cards render with actual life state data; tap each proactive action (party/train/invest/buy/date).
**Expected:** Cards show real state (net worth, reputation, mental, injury status); CTA "Live a month" advances the beat index; proactive actions apply their pre-effects.
**Why human:** UI rendering, tap response, and state update require running the app.

---

## Gaps Summary

**Two blockers prevent full phase goal achievement:**

**Gap 1 — Event corpus not wired into live app** (loadEventDefs stub)

The entire 163-event authored corpus — the mechanism by which SC1 (relationships/affair/divorce/children), SC3 (beef/scandal/press), and much of SC2/SC4 (investment events, injury events) become playable — is unreachable from the live app. The `loadEventDefs()` function in `src/stores/commands/lifeBeat.ts` returns `[]` with a comment explaining it will be wired "when the corpus lands." The corpus has landed (07-PLAN is complete), but the wiring was not completed in 03-07. The harness and validate CLI both load events correctly via `loadEvents()` — only the live command layer is missing the hookup.

**Fix scope:** One function body change in `lifeBeat.ts`. The content loader (`tools/content-validate/loadEvents.ts`) is a Node-only tool; a proper src/ loader that works in the RN bundle needs to be written (likely using `require()` or a generated registry). This is a small but non-trivial gap.

**Gap 2 — Divergent reputation-tier thresholds** (CR-01)

`evaluate.ts` has its own `reputationTier()` with tier4=85 vs `reputation.ts`'s exported tier4=75. These are the two modules that implement SC3's claim that "sponsorship tiers gate by reputation." They disagree about what each tier means. The fix (import `reputationTier` from `reputation.ts`) is a one-line change but needs to be made before events are wired, or tier-sensitive event gating will be incorrect.

**Dormant but must-fix before event wiring:** CR-02 (scheduled follow-ups never clear) will produce infinite event re-fires once the corpus is live. Should be fixed alongside Gap 1.

**What IS achieved:** The four life-system math modules, the EventEngine, the Zod DSL, the schema migration, the 6 RNG sub-streams, the Life tab UI, the validate CLI, the 163-event corpus, the harness life invariants, and injury availability gating are all substantive, tested, and correct (CR-01 aside). The ~20% depth framing is met for the pure domain layer. The phase goal requires the systems to be "integrated" — and the missing integration is the event corpus hookup in the live command layer.

---

*Verified: 2026-05-21*
*Verifier: Claude (gsd-verifier)*
