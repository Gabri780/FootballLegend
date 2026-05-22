# Requirements: FootballLegend

**Defined:** 2026-05-19
**Core Value:** Make the player genuinely feel they ARE a footballer — living a realistic, detailed life on and off the pitch, where their career decisions matter.

## v1 Requirements

### Infrastructure

Architectural choices that cannot be retrofitted cheaply. Locking these in early prevents the most expensive class of rework documented in `.planning/research/PITFALLS.md`.

- [x] **INFRA-01**: All save reads validate against a Zod schema and every save file includes a `schemaVersion` field; forward-only migration framework ships in v1 with at least one no-op migration registered
- [x] **INFRA-02**: All randomness in domain logic uses a seeded PRNG (`prando`-equivalent); a given seed + input always produces the same outcome (verified by golden tests)
- [x] **INFRA-03**: All player-visible text is resolved through `t('locale.key')`; a lint/CI rule fails the build on hard-coded user-facing strings; English locale file is complete at launch but Spanish-ready
- [x] **INFRA-04**: Football world entities (clubs, leagues, competitions, NPC stars) are referenced by stable IDs throughout the codebase; a dual-dictionary build flag swaps between internal (real names, dev-only) and public (fictional names, store builds); CI sweep fails the public build on any real-name leakage
- [ ] **INFRA-05**: Headless multi-decade simulation harness runs in CI with hard invariants (no players >40 years old active, top-league average age in [24,30], plausible Ballon d'Or rotation, league strength ordering preserved, no Liechtenstein-wins-Champions outcomes)
- [x] **INFRA-06**: Cross-platform build pipeline (Expo dev-client) produces signed artifacts for both iOS and Android from a single codebase; runs on every PR

### Football World

The football universe the career lives inside. Real-shaped structure during development, fictional names before public release.

- [ ] **WORLD-01**: Game ships with 5 top European leagues fully modeled (clubs, table, calendar, domestic cup) plus rest-of-world leagues represented at lower fidelity to provide transfer-market depth (FIFA-style)
- [x] **WORLD-02**: Football calendar models domestic seasons, transfer windows (summer + winter), and international fixture dates accurately enough to feel real
- [ ] **WORLD-03**: National team system supports FIFA World Cup, UEFA Euros, and Copa América with realistic qualification and tournament structure
- [ ] **WORLD-04**: Awards and rankings engine produces realistic outcomes each season: Ballon d'Or, league MVPs, Golden Boot, FIFA-style national team ranking
- [ ] **WORLD-05**: WorldSim (hybrid) — every club has an evolving "overall" rating that ages plausibly; the ~80–150 named NPC stars (3–5 per top club + international standouts) age, transfer between tier-appropriate clubs, win awards, and retire; results must satisfy plausibility invariants from INFRA-05

### Career

The footballer's professional life on the pitch.

- [x] **CAR-01**: Player creates a character with origin, position, starting attributes, and starting club; sub-2-minute time-to-first-choice
- [x] **CAR-02**: Default time loop simulates season-by-season, producing an end-of-season summary with the player's stats, awards, transfers, and headline events
- [ ] **CAR-03**: Match-by-match live simulation triggers for late knockout rounds of major tournaments (Champions League from R16, World Cup KO, Euros KO) — exact trigger ruleset locked during planning
- [ ] **CAR-04**: Live matches present a persistent header (scoreline, minute, player rating) plus 8–15 dramatized key-moment "beats" in second-person around the player; spectator-only during open play, no in-match decisions (sole exception in CAR-05)
- [ ] **CAR-05**: Penalty shootouts run as a dedicated micro-mode with their own presentation; on the player's OWN penalty the player chooses corner + power — the single in-match input of the entire game (outcome blends choice + penalty/composure stat + keeper; not a guaranteed goal), never generalized to open play (Phase 5 D-16)
- [ ] **CAR-06**: Transfer market produces realistic offers based on player form, age, contract status, and club tier; player can accept, negotiate, or reject
- [ ] **CAR-07**: Contracts include salary, length, signing bonus, release clause, and performance clauses; expiring contracts trigger an end-of-season decision flow
- [ ] **CAR-08**: Agent system mediates transfers; agent quality affects offer quality
- [ ] **CAR-09**: National team call-up logic responds to player form, manager preferences, and competition windows

### Life — Relationships & Family

One of four integrated life systems. Must launch together with money, image, and health.

- [ ] **LIFE-REL-01**: Player can enter relationships (dating, marriage), with partner attributes that affect long-term events
- [ ] **LIFE-REL-02**: "Amantes" / affair system runs alongside committed relationships, with risk of exposure that feeds the public-image system
- [ ] **LIFE-REL-03**: Children system supports birth, growing up, milestones, and impact on player attributes (sleep, focus, finances)
- [ ] **LIFE-REL-04**: Divorce and breakup flows resolve with realistic financial and emotional consequences
- [ ] **LIFE-REL-05**: Family events (parents aging, sibling milestones, deaths) surface periodically as decision moments

### Life — Money & Sponsorships

- [x] **LIFE-MONEY-01**: Salary, taxes, and net worth tracked accurately; income flows from contract + sponsors + investments
- [ ] **LIFE-MONEY-02**: Player can buy houses, cars, and luxury items, with maintenance costs and resale value
- [ ] **LIFE-MONEY-03**: Sponsorship system signs deals tied to player reputation and on-pitch performance; deals pay over time and break on reputation collapse
- [ ] **LIFE-MONEY-04**: Investment / business / endorsement opportunities surface with risk and reward
- [ ] **LIFE-MONEY-05**: Risk of ruin: bad investments, divorces, addictions, or scandals can deplete the player's net worth to zero

### Life — Public Image

Sandbox-style BitLife public image: balanced, realistic, feeds back into other systems. No gambling/casino content (Family Policy disqualifier).

- [x] **LIFE-IMG-01**: Reputation score evolves based on on-pitch performance, scandals, sponsorship presence, and social-media activity
- [ ] **LIFE-IMG-02**: Press system surfaces interviews, opinion pieces, and headlines that respond to player events
- [ ] **LIFE-IMG-03**: Social media activity (post / ignore / respond) affects reputation and fan engagement
- [ ] **LIFE-IMG-04**: Scandal system can trigger from infidelity, partying, on-pitch incidents, family events — fame-amplified
- [ ] **LIFE-IMG-05**: Beef system: rivalries with other named NPC stars surface as media events, sponsorship affecting

### Life — Health & Body

- [ ] **LIFE-HEALTH-01**: Injuries occur in training and matches, with realistic recovery times that affect availability and form
- [ ] **LIFE-HEALTH-02**: Lifestyle choices (diet vs partying, training intensity, sleep) compound over time to affect attributes and injury risk
- [x] **LIFE-HEALTH-03**: Mental health system tracks stress, burnout, and confidence; can be impacted by relationships, image, and form
- [ ] **LIFE-HEALTH-04**: Aging curve realistically reduces physical attributes after peak years (~28–30) and increases injury risk
- [ ] **LIFE-HEALTH-05**: Surgeries and medical interventions available for serious injuries, with cost and outcome variance

### Persistence & UI

- [x] **PERS-01**: Multiple save slots are supported; each save survives app updates via the migration framework
- [x] **PERS-02**: Career history view renders a virtualized list of all past events / seasons / decisions for unlimited scroll-back
- [x] **UI-01**: Entire UI is text + icons + menus (no avatars, no 2D/3D characters); menu depth ≤ 3 from any common task
- [x] **UI-02**: Accessibility: large-text mode supported; screen-reader labels on all interactive elements
- [x] **UI-03**: Runs smoothly on a representative low-end Android device (defined during Phase 1 as the target validation device) — _SC5 PARTIAL: cold start (2525ms ≤3s) + low scroll jank measured on the Pixel_4 emulator proxy (04-08); a true ≥50fps verdict is device-pending on physical low-end hardware (Galaxy A14-tier) per D-18._

### Post-Retirement

- [ ] **POST-01**: After career retirement, player continues to live (BitLife-style) until death; ongoing events cover health, family, finances, legacy
- [ ] **POST-02**: Final career summary screen presents lifetime stats, achievements, family, and a legacy verdict

### Monetization

- [ ] **MONEY-01**: F2P with AdMob interstitial ads between events at a frequency that respects flow; rewarded ads available where they do NOT alter game state (per the monetization charter — no boosts, no skip-injuries, no skip-scandals)
- [ ] **MONEY-02**: One-time premium upgrade ("remove ads") delivered via RevenueCat with cross-platform restore
- [ ] **MONEY-03**: Monetization charter is documented and enforced: rewarded ads never modify attributes, injuries, scandals, results, or relationships; premium = ad removal only; no betting/casino content

### Platform & Release Readiness

- [ ] **PLAT-01**: GDPR + iOS ATT consent flow runs in the correct order (GDPR first in EEA, then ATT, no rewards-for-opt-in messaging)
- [ ] **PLAT-02**: Crash reporting (Sentry, with source maps), product analytics (PostHog), and remote config (Firebase) integrated and tested
- [ ] **PLAT-03**: Cloud save: iCloud on iOS, Google Play Games Services on Android; conflict resolution defined and tested
- [ ] **PLAT-04**: Store metadata, screenshots, age rating, and privacy labels prepared and validated for both stores
- [ ] **PLAT-05**: Final pre-submission audit confirms zero real-name leakage in public build (CI sweep + manual spot check), and all sensitive content (drugs/affairs/etc.) cleared against current store policies

### Content

- [x] **CONTENT-01**: Data-driven event authoring pipeline: events authored as Zod-validated JSON with a small condition DSL; non-engineers can ship new events without code review
- [ ] **CONTENT-02**: v1 ships with ≥ 800 unique life events, authored as chains where appropriate, integrated across all four life systems

## v2 Requirements

Deferred. Tracked but not in current roadmap.

### Coaching

- **COACH-01**: Post-retirement coaching career: contracts, promotions/relegations, tactical setup, manager-level decisions

### Achievements & Prestige

- **ACH-01**: 50–100 launch achievements unlockable across career milestones
- **ACH-02**: Prestige / new-game-plus system that carries unlocks between careers

### Match Presentation Extras

- **MATCH-EXT-01**: Optional Hattrick-style commentary feed sidebar during live matches
- **MATCH-EXT-02**: Pre-match mentality selection and post-match press declarations as agency hooks

### Localization

- **LOC-01**: Spanish localization shipped as v1.1
- **LOC-02**: Additional languages (Portuguese, French, German, Italian, Arabic) prioritized by market signal

### Monetization Maturity

- **MON-EXT-01**: AppLovin MAX mediation migration once DAU exceeds ~10k for better rewarded eCPM
- **MON-EXT-02**: Localized premium pricing across major App Store / Play Console price tiers

## Out of Scope

Explicitly excluded for v1. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| In-match interactive decisions (dribble/pass cards) | Player is a spectator during matches by design; agency lives in life + career layers |
| Player-controlled avatars (2D or 3D) | Visual style is intentionally BitLife (text + icons); scope and pace require this constraint |
| Multiplayer / online social features | Single-player only for v1; complexity reserved for later |
| Real licensed club / league / player names at launch | Trademark and likeness exposure is a release blocker; ID-only with fictional naming layer at submission |
| Manager-only / club-management gameplay | Coaching exists only as a v2 post-retirement extension, not a primary mode |
| Gambling / casino / betting content | Family Policy disqualifier in many markets; explicit charter exclusion |
| Real-world live data / fixture mirroring | Out of scope — snapshot world only, simpler legal posture |
| Banner ads | Worse UX trade-off than interstitial + rewarded; defer |
| Languages beyond English at launch | v1 ships English-only; Spanish queued as v1.1 |
| Server backend for save / leaderboards | Single-player offline; cloud save is platform-native, no custom server |
| Full WorldSim with thousands of named NPCs | Hybrid (overall + ~80–150 named stars) is the agreed midpoint |
| Detox / Maestro E2E testing infrastructure | Unit + integration + golden tests sufficient for v1 |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| INFRA-01 | Phase 1 | Complete |
| INFRA-02 | Phase 1 | Complete |
| INFRA-03 | Phase 1 | Complete |
| INFRA-04 | Phase 1 | Complete |
| INFRA-05 | Phase 2 | Pending |
| INFRA-06 | Phase 1 | Complete |
| WORLD-01 | Phase 2 | Pending |
| WORLD-02 | Phase 1 | Complete |
| WORLD-03 | Phase 2 | Pending |
| WORLD-04 | Phase 2 | Pending |
| WORLD-05 | Phase 2 | Pending |
| CAR-01 | Phase 1 | Complete |
| CAR-02 | Phase 1 | Complete |
| CAR-03 | Phase 5 | Pending |
| CAR-04 | Phase 5 | Pending |
| CAR-05 | Phase 5 | Pending |
| CAR-06 | Phase 2 | Pending |
| CAR-07 | Phase 2 | Pending |
| CAR-08 | Phase 2 | Pending |
| CAR-09 | Phase 2 | Pending |
| LIFE-REL-01 | Phase 3 | Pending |
| LIFE-REL-02 | Phase 3 | Pending |
| LIFE-REL-03 | Phase 3 | Pending |
| LIFE-REL-04 | Phase 3 | Pending |
| LIFE-REL-05 | Phase 3 | Pending |
| LIFE-MONEY-01 | Phase 3 | Complete |
| LIFE-MONEY-02 | Phase 3 | Pending |
| LIFE-MONEY-03 | Phase 3 | Pending |
| LIFE-MONEY-04 | Phase 3 | Pending |
| LIFE-MONEY-05 | Phase 3 | Pending |
| LIFE-IMG-01 | Phase 3 | Complete |
| LIFE-IMG-02 | Phase 3 | Pending |
| LIFE-IMG-03 | Phase 3 | Pending |
| LIFE-IMG-04 | Phase 3 | Pending |
| LIFE-IMG-05 | Phase 3 | Pending |
| LIFE-HEALTH-01 | Phase 3 | Pending |
| LIFE-HEALTH-02 | Phase 3 | Pending |
| LIFE-HEALTH-03 | Phase 3 | Complete |
| LIFE-HEALTH-04 | Phase 3 | Pending |
| LIFE-HEALTH-05 | Phase 3 | Pending |
| PERS-01 | Phase 4 | Complete |
| PERS-02 | Phase 4 | Complete |
| UI-01 | Phase 4 | Complete |
| UI-02 | Phase 4 | Complete |
| UI-03 | Phase 4 | Complete (SC5 PARTIAL — ≥50fps device-pending, D-18) |
| POST-01 | Phase 6 | Pending |
| POST-02 | Phase 6 | Pending |
| MONEY-01 | Phase 7 | Pending |
| MONEY-02 | Phase 7 | Pending |
| MONEY-03 | Phase 7 | Pending |
| PLAT-01 | Phase 7 | Pending |
| PLAT-02 | Phase 7 | Pending |
| PLAT-03 | Phase 7 | Pending |
| PLAT-04 | Phase 7 | Pending |
| PLAT-05 | Phase 7 | Pending |
| CONTENT-01 | Phase 3 | Complete |
| CONTENT-02 | Phase 6 | Pending |

**Coverage:**
- v1 requirements: 57 total
- Mapped to phases: 57
- Unmapped: 0 ✓

---
*Requirements defined: 2026-05-19*
*Last updated: 2026-05-19 after roadmap creation (traceability filled)*
