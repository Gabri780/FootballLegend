# Roadmap: FootballLegend

**Created:** 2026-05-19
**Granularity:** standard
**Mode:** mvp (vertical slices — every phase ends with the player able to do something they could not do before)
**Coverage:** 57/57 v1 requirements mapped

## Core Value

Make the player genuinely feel they ARE a footballer — living a realistic, detailed life on and off the pitch, where their career decisions matter.

## Roadmap Philosophy

Seven phases, each delivering a *playable* vertical slice that adds depth or a new system to the game. Infrastructure (save schema, seeded PRNG, i18n discipline, ID-only content + dual-name flag, CI sweep, headless harness scaffold, dev-client builds) is bundled into Phase 1 because the research is unambiguous: these decisions cannot be retrofitted cheaply, and Phase 1 carries 7 of 12 documented critical pitfalls.

The four life systems (relationships, money, image, health) launch together in Phase 3 at thin depth, because they are tightly integrated (Image gates Sponsorships gates Money; Relationships feed Scandals feed Image; Health feeds Form and is fed by Family/Image stressors). They deepen together in Phase 6 via the content corpus.

Spectator-only live matches (the project's highest design risk) get a dedicated phase (5) so playtesting can drive them. Submission-fragile work (ads, consent, cloud save, rename-pass verification, store metadata, soft launch) lives in the last phase (7).

## Phases

- [x] **Phase 1: Foundations & First Playable Career** - Player creates a footballer and lives one full season-by-season career on hardened infrastructure (save schema, seeded RNG, i18n, ID-only content + dual-name CI sweep, headless harness scaffold). (completed 2026-05-20)
- [x] **Phase 2: Living Football World & Career Backbone** - Career deepens with a breathing world: transfers, contracts, agents, awards, national teams, all 5 top leagues, WorldSim invariants enforced in CI. (completed 2026-05-21)
- [x] **Phase 3: Four Life Systems — Thin Integrated Slice** - Career stops being only about football. Relationships, money, image, and health launch together at ~20% depth, driven by a data-driven event pipeline with condition DSL. (completed 2026-05-21)
- [x] **Phase 4: Persistence Hardening & BitLife UI Shell** - Game becomes shippable shape: multiple save slots survive updates, virtualized career history, full menu-driven UI, accessibility, low-end Android validated. (completed 2026-05-22; 10/10 plans, 5/5 must-haves; gap closure 04-09/04-10 closed all 3 verification blockers — CR-01 multi-slot write isolation, CR-03 checksum-on-read, CR-02 history scroll-guard. SC5 ≥50fps device-pending per D-18, tracked in 04-HUMAN-UAT.md.)
- [x] **Phase 5: Spectator Drama — Live Match Engine** - Late-knockout matches transform from one-line results into 8–15 dramatized beats with persistent header and a kick-by-kick penalty-shootout micro-mode (the player's corner + power on their own penalty is the single in-match input, D-16). (completed 2026-05-22)
- [ ] **Phase 6: Endgame, Coaching & Content Depth** - Career ends meaningfully: post-retirement life, lightweight coaching, final summary; life systems deepened via ≥800 authored events.
- [ ] **Phase 7: Monetization, Platform Integration & Submission Readiness** - Build is store-ready: ads with correct consent order, premium upgrade, cloud save, observability, rename-pass verified zero real-name leakage, sensitive content audited, soft launch in 1–2 markets.

## Phase Details

### Phase 1: Foundations & First Playable Career
**Goal:** Player can create a footballer and play one season-by-season career to completion on a save that survives an app restart — all atop the infrastructure that cannot be retrofitted.
**Mode:** mvp
**Depends on:** Nothing (first phase)
**Requirements:** INFRA-01, INFRA-02, INFRA-03, INFRA-04, INFRA-06, WORLD-02, CAR-01, CAR-02
**Success Criteria** (what must be TRUE):
  1. Player can create a footballer (origin, position, attributes, starting club) in under 2 minutes from app launch and immediately see their first decision.
  2. Player can advance season-by-season through at least one full season and see an end-of-season summary card (stats, headline events) at low fidelity (single league, lowest-detail match outcomes).
  3. Player can close the app, relaunch it, and resume their save at the exact same state (Zod-validated, schemaVersion present, one no-op migration registered).
  4. CI on every PR produces signed iOS + Android artifacts from the single Expo codebase, runs a no-raw-strings i18n lint, runs a real-name sweep against the public build (fails on any leak), and runs the headless multi-decade harness scaffold (even with minimal invariants — full invariants tighten in Phase 2).
  5. Two seeded careers with identical seed + identical choices produce byte-identical outcomes (golden test passes).
**Plans:** 8/8 plans complete
  - [x] 01-01a-PLAN.md (Wave 1) — Foundation trunk: bootstrap Expo SDK 55 project, Zod save envelope + migration framework + MMKV SaveStore + Zustand+MMKV adapter, seeded prando RNG with named streams + snapshot/fromSnapshot RESUME contract, i18next + ESLint no-raw-strings rule, dual-name contentProvider, theme tokens (INFRA-01..04)
  - [x] 01-01b-PLAN.md (Wave 2, depends 01-01a) — Walking Skeleton UI: four UI primitives, Origin funnel screen + SaveUnreadable screen, App.tsx boot/hydrate path, eas.json profiles, first dev-client APK (INFRA-03/04/06) — **CODE COMPLETE; EAS provisioning (eas.json triplet + first dev-client APK + on-device verification) DEFERRED pending the user's Expo account. INFRA-03/04 done; INFRA-06 PARTIAL — phase verification must flag it incomplete. Resume steps in 01-01b-SUMMARY.md.**
  - [x] 01-02-PLAN.md (Wave 3, depends 01-01b) — CI + EAS + Real-Name Sweep: GitHub Actions ci.yml + build.yml + harness.yml workflows, real-name sweep CLI, Dependabot config, package.json scripts (sweep:realnames, lint:i18n, harness:smoke stub, ci) — **CODE-COMPLETE (Tasks 1-3 built + locally validated). Task 4 DEFERRED (push to GitHub + set EXPO_TOKEN secret + smoke-PR validation — same root cause as the 01-01b EAS deferral; needs the user's GitHub remote + Expo account). HIGH-PRIORITY REPAIR FLAGGED: the sweep caught a real-name leak — contentProvider.ts static-imports realNames.json into the release Hermes .hbc, so INFRA-04 is NOT satisfied and ci.yml will be RED until a dedicated repair lands. Phase verification must flag both. Details + resume steps in 01-02-SUMMARY.md.**
  - [x] 01-03a-PLAN.md (Wave 3, depends 01-01b) — Domain math + content: CAR-01 attribute generation (28 FIFA sub-stats + position weights + specialty boost + OVR), deterministic generatePlayer, tightened PlayerV1 schema, Eredivisie 18-club roster (real + fictional, red-kit disambiguation), ~35-country origin list, leagueProvider, funnel i18n copy
  - [x] 01-03b-PLAN.md (Wave 4, depends 01-03a) — Character creation funnel screens: full 5-screen funnel (Origin / Position / Specialty / Starting Club / Confirm), 4 primitives (Card/ListRow/Pill/Bar), createCareer command, RawPlayerName regex validation, random-name pool
  - [x] 01-04a-PLAN.md (Wave 4, depends 01-03a) — Pure-domain match engine: calendar (double round-robin), Poisson resolver, NPC squad generator, end-of-season delta, ticks, world init; WorldStateV1 schema expansion with tableState backward-compat for the 01-01a golden fixture + acceptance test; SC5 per-match golden
  - [x] 01-04b-PLAN.md (Wave 5, depends 01-04a + 01-03b) — Season loop UI: career hub + matchday + EOS + contract renewal + settings screens, worldStore, advanceMatchday (Rng fromSnapshot/setRngState resume) / renewContract commands, flavor.json corpus 60+ lines (CD-09), full-season + relaunch round-trip integration tests
  - [x] 01-05-PLAN.md (Wave 6, depends 01-04b + 01-02) — Headless Harness + Golden Determinism: tools/balance-sim CLI + three smoke invariants (CD-05), full-career SC5 golden test, save-round-trip determinism test (RNG resume across MMKV), wire harness:smoke to real CLI, ci.yml test:golden step
**UI hint:** yes

### Phase 2: Living Football World & Career Backbone
**Goal:** The football world around the player breathes plausibly across decades, and the career layer feels real: real transfers, contracts, agents, awards, and national-team call-ups.
**Mode:** mvp
**Depends on:** Phase 1
**Requirements:** INFRA-05, WORLD-01, WORLD-03, WORLD-04, WORLD-05, CAR-06, CAR-07, CAR-08, CAR-09
**Success Criteria** (what must be TRUE):
  1. Player experiences a transfer window each season with realistic offers based on form, age, contract status, and club tier, mediated by an agent; can accept, negotiate, or reject; release clauses can be triggered by AI clubs.
  2. Player can be called up to a national team and play in qualifiers + a tournament (World Cup / Euros / Copa América) following the real biennial/quadrennial cycle.
  3. End-of-season produces realistic award outcomes (Ballon d'Or, league MVPs, Golden Boot) that rotate across NPC stars over time — no single NPC monopolizes Ballon d'Or for >3 consecutive seasons in a 20-year sim.
  4. The headless harness fast-forwards 30 in-game years with no player input and the CI invariants all pass: top-league average age in [24,30], no players >40 active (except rare named exceptions), Ballon d'Or rotation plausible, league strength ordering preserved, no implausible-minnow continental wins.
  5. Game ships with 5 top European leagues fully modeled (clubs, table, calendar, domestic cup) plus rest-of-world leagues at lower fidelity providing transfer-market depth.
**Plans:** 5/5 plans complete
  - [x] 02-01-PLAN.md (Wave 1) — Foundational: v1→v2 multi-league save migration, 8 name-derived RNG sub-streams, N-league createWorld/tickSeason, 5 Big-5 leagues + ROW pool (dual-name) (INFRA-05 migration, WORLD-01, INFRA-02 resume)
  - [x] 02-02-PLAN.md (Wave 2, depends 02-01) — Transfer window slice: offer inbox, market value, agent, single-counter negotiation, release clause, extended contract schema, creation league→club step (CAR-06, CAR-07, CAR-08, WORLD-05 value)
  - [x] 02-03-PLAN.md (Wave 3, depends 02-02) — National teams slice: world clock, tournaments + continental cup (bracket trees for Phase 5), call-ups + qualifiers (WORLD-03, CAR-09)
  - [x] 02-04-PLAN.md (Wave 4, depends 02-03) — Living world slice: per-position aging, ~120 named stars + newgens, awards engine with rotation, hybrid club-overall, EOS gala card (WORLD-04, WORLD-05)
  - [x] 02-05-PLAN.md (Wave 5, depends 02-04) — Persistence split (MMKV↔SQLite HistoryStore) + tightened full 7-invariant INFRA-05 30y harness + multi-league golden (INFRA-05, D-35/D-36)

### Phase 3: Four Life Systems — Thin Integrated Slice
**Goal:** The career stops being only about football. Relationships, money, public image, and health all exist as integrated systems at ~20% depth, sharing one EventEngine and one condition DSL, with content authored as data not code.
**Mode:** mvp
**Depends on:** Phase 2
**Requirements:** LIFE-REL-01, LIFE-REL-02, LIFE-REL-03, LIFE-REL-04, LIFE-REL-05, LIFE-MONEY-01, LIFE-MONEY-02, LIFE-MONEY-03, LIFE-MONEY-04, LIFE-MONEY-05, LIFE-IMG-01, LIFE-IMG-02, LIFE-IMG-03, LIFE-IMG-04, LIFE-IMG-05, LIFE-HEALTH-01, LIFE-HEALTH-02, LIFE-HEALTH-03, LIFE-HEALTH-04, LIFE-HEALTH-05, CONTENT-01
**Success Criteria** (what must be TRUE):
  1. Player can enter a relationship, marry, have children, have an affair with discovery risk, and divorce — each with realistic financial and reputational consequences flowing through to the other systems.
  2. Player's salary, sponsorships, and net worth are tracked accurately; an investment or scandal cascade can plausibly deplete net worth to zero ("risk of ruin" path triggered in QA).
  3. Player's reputation score visibly responds to on-pitch performance, scandals, sponsor presence, and social-media activity; sponsorship tiers gate by reputation; a beef with a named NPC star surfaces as recurring media events.
  4. Injuries trigger in training and matches with realistic recovery and form impact; lifestyle choices (diet vs partying, training intensity, sleep) compound over time; mental health and the aging curve (~28–30 peak) are observable.
  5. A non-engineer can author a new event end-to-end (Zod-validated JSON + condition DSL referencing only locale keys and stable IDs) and have it appear in a career without code review; at least 150 starter events ship spanning all four systems.
**Plans:** 9/9 plans complete
  - [x] 03-01-PLAN.md (Wave 1) — Foundation contracts: LifeStateV3 + SaveEnvelopeV3 + v2→v3 migration, the typed condition/effect DSL allow-list, 6 name-derived RNG sub-streams (CONTENT-01 substrate)
  - [x] 03-02-PLAN.md (Wave 2, depends 03-01) — EventEngine pure core: read-model, exhaustive evaluator, effect applier with narrated cascades, deterministic selector, runLifeBeat + stateful arcs (CONTENT-01)
  - [x] 03-03-PLAN.md (Wave 2, depends 03-01) — Money + Image systems: per-league-tax ledger, assets, risk/reward investments, fame-amplified reputation, reputation-gated sponsorships breaking on collapse (LIFE-MONEY-01..05, LIFE-IMG-01..05)
  - [x] 03-04-PLAN.md (Wave 2, depends 03-01) — Relationships + Health systems: procedural partners, cumulative affair-discovery risk, divorce settlement, beef arc, injury engine (hidden proneness, matchday recovery), mental meter, surgery variance (LIFE-REL-01..05, LIFE-HEALTH-01..05)
  - [x] 03-05-PLAN.md (Wave 3, depends 03-02/03/04) — Wiring slice: careerStore life slice + interrupt/badge, lifeBeat command, advanceMatchday life-clock interleave + injury-availability gating, WIRED-path test + additive golden re-freeze (LIFE-HEALTH-01, LIFE-MONEY-01, CONTENT-01)
  - [x] 03-06-PLAN.md (Wave 4, depends 03-05) — Life-tab UI + per-system views + interrupt modal + signature narrated cascade card, composing the four existing primitives (LIFE-REL/MONEY/IMG/HEALTH display)
  - [x] 03-07-PLAN.md (Wave 5, depends 03-05/06) — ≥150-event corpus + validate CLI + CI gate + harness life invariants (ruin reachable, no NaN/OOB, plausible injury rate) (CONTENT-01 + all LIFE-* content)
  - [x] 03-08-PLAN.md (Wave 1, gap closure) — Close SC1+SC3 live-playability blockers: fix divergent reputation-tier thresholds (CR-01), consume fired scheduled follow-ups (CR-02), provide an RN-safe corpus loader and wire it into loadEventDefs() so the 163-event corpus fires in the live app; live-path integration test proves events fire / schedule fires once / affair→reputation→sponsor cascade observable (LIFE-REL/MONEY/IMG/HEALTH content + CONTENT-01)
  - [x] 03-09-PLAN.md (Wave 1, gap closure) — Make the life layer reachable: add a minimal Life entry affordance on the Hub that navigate('Life')s, surface the lifeBadgeQueue as an accent count Pill; component tests prove navigation + badge visibility. UI/navigation only (sim/store/engine/corpus untouched); polished BitLife shell deferred to Phase 4 (LIFE-REL/MONEY/IMG/HEALTH reachability + CONTENT-01)

### Phase 4: Persistence Hardening & BitLife UI Shell
**Goal:** The game takes its shippable shape: BitLife-style menus, virtualized history, multiple save slots that survive updates, accessibility, and validated smoothness on a real low-end Android device.
**Mode:** mvp
**Depends on:** Phase 3
**Requirements:** PERS-01, PERS-02, UI-01, UI-02, UI-03
**Success Criteria** (what must be TRUE):
  1. Player can run multiple concurrent careers in separate save slots; a save written by v1.0 still loads cleanly in a build with a newer schemaVersion (golden-test corpus passes on every PR).
  2. Player can scroll back through every past event, season, decision and match summary of their career in a virtualized list that stays smooth past hundreds of seasons of history.
  3. The entire UI is text + icons + menus (no avatars, no 2D/3D characters) and any common task (advance, view stats, view contract, settle a decision) is reachable in ≤3 menu taps from the hub.
  4. Player can enable large-text mode and complete a full session using screen-reader labels on every interactive element.
  5. The build runs smoothly (cold start ≤3s, ≥50fps menu/scroll, no major-event jank) on the agreed low-end Android validation device, verified weekly.
**Plans:** 10/10 plans complete (8 original + 2 gap-closure: 04-09 CR-01/CR-03, 04-10 CR-02 — all 3 review/verification blockers closed; ready for re-verification)
  - [x] 04-01-PLAN.md (Wave 1) — Install the 6 UI deps + expo-font (bottom-tabs/flash-list/reanimated+worklets/gesture-handler/vector-icons), worklets babel plugin, fresh dev-client build (package-legitimacy checkpoint; autonomous:false)
  - [x] 04-02-PLAN.md (Wave 1) — Theme-through-context (dark+light, OS-follow), lucide→@expo/vector-icons migration (15 files), a11y ESLint gate
  - [x] 04-03-PLAN.md (Wave 1) — Persistence hardening: slot-keyed MmkvSaveStore + slotIndex + hydrateSlot, deleteCareer + life_beat table + flush, versioned golden-save corpus (PERS-01/02)
  - [x] 04-04-PLAN.md (Wave 2, depends 04-01/02) — Bottom-tab shell (5 tabs) + AppTabBar + PersistentHeader + InterruptLayer + BackHandler (UI-01)
  - [x] 04-05-PLAN.md (Wave 3, depends 04-03/04) — Slot-picker boot entry + rich SlotCard + destructive slot-delete + Carrera FlashList feed + pinned AVANZAR (PERS-01/UI-01)
  - [x] 04-06-PLAN.md (Wave 4, depends 04-05) — Unified virtualized history timeline + sticky season groups + jump-by-season + match drill-down + paging regression (PERS-02/UI-03)
  - [x] 04-07-PLAN.md (Wave 5, depends 04-06) — Equipo-Mundo (Liga/Copas/Selección) + forward-filling Palmarés + real-name-safety test (UI-01/PERS-02)
  - [x] 04-08-PLAN.md (Wave 6, depends 04-07) — Composite a11y labels + full screen-reader session + SC5 emulator-proxy perf (PARTIAL flag) (UI-02/UI-03)
  - [x] 04-09-PLAN.md (Wave 1, gap closure) — CR-01+CR-03: repoint the durable save writer to the active slot (setActiveSlot + new-career funnel slot assignment) so playing slot N no longer clobbers slot 0; verify the checksum on read in validateAndMigrate so value corruption engages the D-16 backup path (PERS-01) (completed 2026-05-22 — slotWriteIsolation A/B/C + checksumVerify D/E/F green; 516 tests)
  - [x] 04-10-PLAN.md (Wave 1, gap closure) — CR-02: guard HistoryTimeline scrollToIndex (try/catch + retain pendingJump for retry) and make loadGroupsUpTo race-safe (in-flight guard + season de-dupe, no duplicate keys) (UI-03/PERS-02) (completed 2026-05-22 — scroll-guard + idempotency tests green; 518 tests; tsc 0, lint 0, sweep leak=0)
**UI hint:** yes

### Phase 5: Spectator Drama — Live Match Engine
**Goal:** Late knockout matches transform from one-line summaries into the most dramatic moments of the game — spectator-only during open play, with one bounded exception: the player chooses corner + power on their own penalty in a shootout (Phase 5 D-16, the single in-match input of the entire game).
**Mode:** mvp
**Depends on:** Phase 4
**Requirements:** CAR-03, CAR-04, CAR-05
**Success Criteria** (what must be TRUE):
  1. When the player reaches a Champions League knockout (R16+), a World Cup KO match, or a Euros KO match, the game switches from aggregate sim to a live match-by-match presentation; the trigger ruleset is locked, documented, and verified in tests.
  2. Live matches present a persistent header (scoreline, minute clock, live player rating that climbs/drops with contributions) plus 8–15 dramatized key-moment beats in second-person framed around the player, with a skip-to-result option always available; the player gives no in-match input during open play — the sole exception is choosing corner + power on their own penalty kick (D-16), and even then the outcome is gated by the penalty/composure stat + keeper.
  3. Penalty shootouts run as a dedicated micro-mode with their own slower pacing and beat templates — kick by kick.
  4. At least 3 outside playtesters rate ≥3 of 5 late-knockout matches as "exciting" (the project's documented playtest bar for this phase).
  5. Aggregate-mode and live-mode match outcomes share the same underlying attribute-weight tables and produce statistically consistent distributions over a 1k-match simulated comparison.
**Plans:** 4/4 plans complete
  - [x] 05-01-PLAN.md (Wave 1) — Live domain core + trigger + minimal live screen: liveMatch RNG sub-stream (zero base draws), liveTrigger predicate (locked CAR-03 ruleset), buildLiveTimeline (8–15 beats from the aggregate scoreline), synthesizeLine (PlayerLineV1, D-09), watchLive command + acceptCallup auto-live wiring (D-01/D-04), dedicated LiveMatch route + LiveHeader/BeatRow/SkipControl + live.json (CAR-03, CAR-04)
  - [x] 05-02-PLAN.md (Wave 2, depends 05-01) — Live rating + richer beats + opt-in: LiveRatingIndicator (0–10 band + D-07 flash), big-moment beat tier, KeyMomentsRecap (Skip→recap→Continue, D-07), WatchLiveButton opt-in on matchday (D-02/CD-05) (CAR-03, CAR-04)
  - [x] 05-03-PLAN.md (Wave 3, depends 05-01/05-02) — Penalty shootout micro-mode + the sole in-match input: penalty math (corner+power vs penalties/composure+keeper, balanced, D-16), shootout kick-by-kick (player's-turn detection D-15), PenaltyChooser + ShootoutScreen + ShootoutTally, structural single-input guard test (CD-06) (CAR-05)
  - [x] 05-04-PLAN.md (Wave 4, depends 05-01/05-03) — SC5 aggregate-vs-live 1k-match distribution comparison in tools/balance-sim (CD-07) + harness:long wiring + ROADMAP D-13 stale-phrasing cleanup (CAR-03, CAR-04, CAR-05)
**UI hint:** yes

### Phase 6: Endgame, Coaching & Content Depth
**Goal:** The career ends meaningfully and the long tail of content lands: BitLife-style life-after-retirement, a lightweight coaching path, a real final-summary moment, and the ≥800-event corpus that prevents Day-30 repetition burnout.
**Mode:** mvp
**Depends on:** Phase 5
**Requirements:** POST-01, POST-02, CONTENT-02
**Success Criteria** (what must be TRUE):
  1. After career retirement, the player continues to live in BitLife-style, year by year, with ongoing health, family, finance, and legacy events until death.
  2. Player can optionally choose a lightweight coaching career path post-retirement (season-summary fidelity only — no tactical setup, no match-by-match), with promotions/relegations across tiers.
  3. A final career summary screen presents lifetime stats, achievements, family, and a legacy verdict that feels earned.
  4. The shipped event corpus contains ≥800 unique life events authored as chains where appropriate, integrated across all four life systems; in a 15-year career, < 15% of event firings are repeats of an event the player has seen before (verified via repeat-rate telemetry in QA).
**Plans:** TBD

### Phase 7: Monetization, Platform Integration & Submission Readiness
**Goal:** The build is store-ready: ads land with correct consent order, premium upgrade restores cross-platform, cloud save preserves careers across devices, observability is live, the rename pass is CI-verified, sensitive content is audited, and the app soft-launches in 1–2 markets.
**Mode:** mvp
**Depends on:** Phase 6
**Requirements:** MONEY-01, MONEY-02, MONEY-03, PLAT-01, PLAT-02, PLAT-03, PLAT-04, PLAT-05
**Success Criteria** (what must be TRUE):
  1. Player sees interstitial ads between events at a tunable frequency (Remote Config) that respects flow, plus rewarded ads that never alter attributes, injuries, scandals, results, or relationships (monetization charter documented and design-reviewed against).
  2. Player can purchase the one-time premium ad-removal upgrade via RevenueCat and restore the purchase on a fresh install or a different platform with the same store account.
  3. On a device in the EEA, the consent flow runs in the correct order — GDPR consent first via a certified CMP, then ATT on iOS — with no rewards-for-opt-in messaging, no pre-ATT explainer modal that violates Apple policy.
  4. Player's save syncs via iCloud (iOS) or Google Play Games Services (Android); divergence between two devices triggers a user-facing conflict dialog, never a silent overwrite.
  5. The public build passes a final pre-submission audit: CI sweep + manual spot check confirm zero real-name leakage; sensitive content (drugs, affairs, alcohol, mental-health) is reviewed against current Apple/Google store policies and the 17+ rating; Sentry (with source maps), PostHog, and Firebase Remote Config are integrated and emitting from a soft-launch build in 1–2 markets.
**Plans:** TBD

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundations & First Playable Career | 8/8 | Complete   | 2026-05-20 |
| 2. Living Football World & Career Backbone | 5/5 | Complete   | 2026-05-21 |
| 3. Four Life Systems — Thin Integrated Slice | 9/9 | Complete   | 2026-05-21 |
| 4. Persistence Hardening & BitLife UI Shell | 8/8 | Complete   | 2026-05-22 |
| 5. Spectator Drama — Live Match Engine | 4/4 | Complete   | 2026-05-22 |
| 6. Endgame, Coaching & Content Depth | 0/0 | Not started | - |
| 7. Monetization, Platform Integration & Submission Readiness | 0/0 | Not started | - |

## Coverage Audit

| Category | Count | Phases |
|----------|-------|--------|
| INFRA (6) | 5 in P1, 1 in P2 | P1, P2 |
| WORLD (5) | 1 in P1, 4 in P2 | P1, P2 |
| CAR (9) | 2 in P1, 4 in P2, 3 in P5 | P1, P2, P5 |
| LIFE-REL (5) | all in P3 | P3 |
| LIFE-MONEY (5) | all in P3 | P3 |
| LIFE-IMG (5) | all in P3 | P3 |
| LIFE-HEALTH (5) | all in P3 | P3 |
| PERS (2) | all in P4 | P4 |
| UI (3) | all in P4 | P4 |
| POST (2) | all in P6 | P6 |
| MONEY (3) | all in P7 | P7 |
| PLAT (5) | all in P7 | P7 |
| CONTENT (2) | 1 in P3 (pipeline), 1 in P6 (corpus) | P3, P6 |
| **Total** | **57** | 7 phases |

All 57 v1 requirements mapped. No orphans. No duplicates.

---
*Roadmap defined: 2026-05-19*
*Phase 1 plans created: 2026-05-19 — 5 plans across 4 execution waves (Plan 01 = Wave 1 walking skeleton; Plans 02 + 03 = Wave 2 parallel; Plan 04 = Wave 3 season loop; Plan 05 = Wave 4 harness + golden test)*
*Phase 3 plans created: 2026-05-21 — 7 plans across 5 waves (Wave 1 = 03-01 foundation contracts; Wave 2 = 03-02/03/04 engine + four systems in parallel; Wave 3 = 03-05 wiring slice; Wave 4 = 03-06 Life-tab UI; Wave 5 = 03-07 content corpus + validate CLI + harness invariants). SYSTEMS-FIRST per D-00b: engine/DSL → systems → wiring → UI → content corpus LAST.*
*Phase 3 gap closure: 2026-05-21 — 03-08-PLAN added (gap closure, 1 wave) after verification scored 4/5: closes the SC1+SC3 live-playability blockers (loadEventDefs stub returning [], CR-01 divergent reputation-tier thresholds, CR-02 scheduled follow-ups never clearing). RN-safe static-import corpus loader wires the 163-event corpus into the live runtime; non-life golden fixtures stay byte-identical.*
*Phase 3 gap closure (2): 2026-05-21 — 03-09-PLAN added (gap closure, 1 wave) after on-device UAT found the life layer UNREACHABLE in the running app: Life route registered but nothing calls navigate('Life'), and the Hub never surfaced lifeBadgeQueue. Minimal functional Life entry + badge Pill on the Hub; UI/navigation only; polished shell stays Phase 4.*
*Phase 5 plans created: 2026-05-22 — 4 plans across 4 waves (vertical MVP slices). Wave 1 = 05-01 live domain core + trigger + minimal live screen (a continental KO plays live end-to-end). Wave 2 = 05-02 live rating + richer beats + Skip recap + matchday opt-in. Wave 3 = 05-03 penalty shootout micro-mode + the sole in-match input (D-16) + structural single-input guard. Wave 4 = 05-04 SC5 1k-match aggregate-vs-live harness (CD-07) + ROADMAP D-13 cleanup. HYBRID model (D-05): one outcome engine, SC5 by construction; new liveMatch named sub-stream consumes zero base draws so goldens stay byte-identical.*
*Mode: mvp — every phase delivers a vertical playable slice*
