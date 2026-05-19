# Project Research Summary

**Project:** FootballLegend
**Domain:** Mobile life-simulation game (BitLife-style, football career focus)
**Researched:** 2026-05-19
**Confidence:** MEDIUM-HIGH

## Executive Summary

FootballLegend is a cross-platform mobile game (iOS + Android) where the player controls the life and professional career of a footballer through text + icon menus only — a BitLife-format game specialized for the football fantasy. Default play loop is season-by-season simulation, with match-by-match drill-down only for late knockout rounds of major tournaments (Champions League, World Cup, Euros), all matches presented spectator-only. Four life systems must ship for v1: relationships+family, money+sponsorships, public image, health+body. F2P with ads + premium ad-removal. English-only at launch.

The convergent recommendation across all four research dimensions is unambiguous: **React Native + Expo (SDK 55, RN 0.83) with a deterministic seeded-RNG domain core, data-driven JSON content authoring, split-file save format with forward-only migrations, ID-only content scheme from day one, and i18n discipline baked into Phase 1**. The single highest design risk is **spectator-match presentation** (how to make watching feel dramatic without interaction); the single highest existential risk is **content scale** (a v1 with too few life events will be uninstalled). The single highest release-blocking risk is **legal/IP exposure from real names** — a rename pass at the end is too late; the codebase must use ID-only references and a dual-name build flag from Phase 1.

Phase 1 carries 7 of 12 documented critical pitfalls and is therefore the most leveraged moment in the project. The roadmap should reflect this with a deliberate Foundations phase that locks in: save schema + Zod validation + schemaVersion field, seeded RNG (`prando`), ID-only content scheme with build flag, i18next + locale-key discipline, content authoring pipeline (Zod-validated JSON), low-end Android performance budget, and dev-client native build path (for AdMob/RevenueCat/Sentry later).

## Key Findings

### Recommended Stack

React Native + Expo is the decisive choice for this specific game: text + icons UI removes the area where Unity/Flutter would have advantages, while RN's ecosystem (AdMob, RevenueCat, Sentry, Firebase, PostHog, EAS Update OTA) is the strongest possible match for the non-rendering concerns of an F2P life-sim. New Architecture + Hermes close the historical low-end Android performance gap.

**Core technologies:**

- **Expo SDK 55 + React Native 0.83 + TypeScript** — cross-platform delivery, fast iteration, mature ecosystem
- **Zustand** — in-memory store; lightweight, idiomatic, plays well with persistence
- **MMKV + expo-SQLite** — MMKV for hot state (settings, save pointers), SQLite for career history and content library
- **Zod** — runtime schema validation on all save reads, with `schemaVersion` field per file
- **`prando`** — seeded PRNG; non-negotiable for reproducibility, balance work, golden tests
- **i18next + expo-localization** — localization layer; v1 English-only but locale-key discipline from day 1
- **AdMob (start) → AppLovin MAX (post-10k DAU)** — interstitial + rewarded ads
- **RevenueCat** — IAP / premium ad-removal upgrade, cross-platform restore parity
- **Sentry + PostHog + Firebase Remote Config** — observability stack (Sentry's source-map support is decisive over Crashlytics)
- **EAS Build + GitHub Actions** — CI/CD for both stores

**Anti-recommendations** (call out — do not use): Unity (wrong tool for menu game), Capacitor/Ionic (WebView text scroll is terrible on low-end Android), CodePush (EOL), Crashlytics-as-primary (no source maps), AsyncStorage on hot paths, `Math.random()` in sim layer, inline JSX strings, real player/club names in any store build, Expo SDK 56 (still beta as of 2026-05-19).

Full details: `.planning/research/STACK.md`.

### Expected Features

**Must have (table stakes):**

- Career creation flow (origin, position, attributes, starting club) — sub-2-minute time-to-first-choice
- Season loop and football calendar (training, matches, transfers, awards, off-season)
- Match outcome engine with two tiers (aggregate season-stat sim + play-by-play live mode)
- Transfers, contracts, and agents (offers, signing bonuses, release clauses, national team call-ups)
- Real-shaped football world: leagues, clubs, calendar, cups, national teams
- All four life systems integrated (relationships+family, money+sponsorships, public image, health+body)
- Post-retirement life continuation (BitLife-style) + simple coaching career extension
- Save slots, settings, virtualized event history
- F2P monetization (interstitial + rewarded ads, premium upgrade to remove ads)
- Onboarding ending on a high-stakes transfer fork by minute 10

**Should have (differentiators):**

- Cinematic spectator-match presentation: persistent scoreline+rating header, 8–15 dramatized key-moment cards per match, optional commentary feed sidebar
- Penalty shootouts as a dedicated micro-mode
- Pre/post-match agency hooks: mentality picks, press quotes — provides "control feel" without in-match input
- 50–100 launch achievements / prestige hooks
- Rich life-event chains (not atomic events) with conditions, weights, and consequences

**Defer (v2+):**

- In-match interactive decisions (anti-feature for v1 by design)
- Player-controlled avatars (anti-feature — BitLife-style UI is the chosen lane)
- Multiplayer / online social features
- Languages beyond English
- Real licensed names at launch
- Manager-only / club-management as a primary mode
- Live data / real-world fixture mirroring
- AppLovin MAX mediation, Ink scripting language, Detox/Maestro E2E, server backend, banner ads

Full details: `.planning/research/FEATURES.md`.

### Architecture Approach

A deterministic, pure-domain core where every state transition is `(state, input, rng) -> (state, events[])` with no side effects. The match engine is two-tier: aggregate season-stat sim for the default loop, play-by-play for the late-knockout drama, both sharing attribute-weight tables for distributional consistency. Career history is event-sourced — every domain change is appended to an immutable log; current state = snapshot + replay. Life events are authored as data (Zod-validated JSON) with a small condition DSL so writers ship content without engineering review. The save format is split into multiple files (meta, career, world, log) with forward-only migrations and golden-test save corpora committed to the repo.

**Major components:**

1. **Domain Core** — entities, pure transition functions, seeded RNG, deterministic by construction
2. **WorldSim** — runs other clubs, transfers, NPC careers, awards in the background so the world ages plausibly
3. **MatchEngine (aggregate + live)** — outcomes for season simulation; play-by-play for late knockouts
4. **Career & Contracts** — player history, offers, agents, national team call-ups
5. **Life Layer** — four life systems sharing a common EventEngine and condition DSL
6. **EventEngine** — drives the data-driven event content; weights, conditions, consequences
7. **Persistence Layer** — split-file saves, schemaVersion migrations, golden-test corpora
8. **UI Shell** — text/icon menus, virtualized event history, modal flows, accessibility
9. **Platform Adapters** — ads (AdMob), IAP (RevenueCat), analytics (PostHog), crash (Sentry), cloud-save (iCloud / Play Games)
10. **Content Build Layer** — ID-only content + dual-name build flag (internal real names ↔ public fictional names) + CI sweep

Full details: `.planning/research/ARCHITECTURE.md`.

### Critical Pitfalls

1. **Real names as a release blocker** — Manchester United v. Sports Interactive shows even names without badges trigger trademark litigation. The codebase must use ID-only references from Phase 1, with a dual-name build flag, CI sweep against the real-name dictionary, and a documented PES-style fictional naming convention (city + kit color, not Spotify-style "Royal Madrid"). Not a "rename pass at the end."

2. **Spectator-match boredom** — Pure stat dumps for 90 minutes feel like an Excel spreadsheet. Solve with cinematic compression: 6–12 dramatized "beats" per match framed in second-person around the player, with 1-line filler for uneventful stretches. Pre/post-match agency hooks (mentality, press) deliver "control feel."

3. **Content scale, not engine features, is the existential risk** — Target ≥ 800 unique events at v1, authored as chains (not atomic events) via a data-driven pipeline non-engineers can use. BitLife took 7 years; FootballLegend cannot ship with 200 events.

4. **World-model drift after year 10** — NPC careers, transfers, retirements quietly become nonsense unless a headless 30-year no-player simulation harness with hard invariants (top-league avg age in [24,30], no >40-year-olds active, Ballon d'Or rotation) is part of CI.

5. **Save schema brittleness** — Shipping v1 with no `schemaVersion` field, then breaking saves with v1.1, is the canonical 1-star-review path for life-sims. Forward-only migrations + golden-test save corpora are Phase-1 architectural decisions.

6. **iOS ATT consent order** — GDPR consent FIRST (EEA only), THEN ATT. No "explainer modal" promising rewards-for-opt-in immediately before ATT — Apple rejects this. AppLovin MAX bundles UMP+ATT orchestration and is the safer pick when this is wired up.

7. **Monetization charter must precede design** — Rewarded ads must NEVER alter attributes, injuries, scandals, results, or relationships; premium = ad removal only; no betting/casino content (Family Policy disqualifier in many markets). Lock this before content authoring begins.

8. **Localization debt** — Hard-coded strings in event logic make the v1.1 Spanish add a project-wide refactor. `t('events.affair.caught.headline')` discipline from Phase 1 prevents this.

Full details: `.planning/research/PITFALLS.md`.

## Implications for Roadmap

Three of four research docs converged on a similar phase shape. The synthesis below reconciles ARCHITECTURE's build-order recommendation with PITFALLS's risk-driven phasing.

### Phase 1: Foundations & Football World Skeleton
**Rationale:** Phase 1 carries 7 of 12 critical pitfalls. The architectural decisions made here (save schema, seeded RNG, i18n discipline, ID-only content scheme, dev-client builds) cannot be retrofitted cheaply. Domain core also unblocks every later phase.
**Delivers:** Expo dev-client project shell with TypeScript + Zustand + MMKV + Zod; seeded PRNG; domain entities (Player, Club, League, Calendar, Season, Match, Contract); ContentProvider interface; ID-only content scheme + dual-name build flag (real internal / fictional public dictionaries) + CI sweep; i18next layer with locale-key lint rule; save schema with `schemaVersion`; first migration written even if a no-op.
**Addresses:** Career creation primitives, football world data model, calendar logic
**Avoids:** Pitfalls #1 (real names), #5 (save brittleness), #8 (localization debt), #3 (no content pipeline yet but the schema unlocks it)
**Research flag:** YES — Expo dev-client + native module setup is the first place native build pain shows up.

### Phase 2: World Simulation + Aggregate Match Engine
**Rationale:** WorldSim and the season-level match engine are the next-most-foundational systems; they need to exist before contracts/transfers make sense, and before life systems can hang off them.
**Delivers:** WorldSim (NPC careers, transfers, retirements, awards aging through the years); aggregate match outcome engine; headless 30-year no-player simulation harness with hard invariants in CI.
**Uses:** Seeded RNG and domain core from Phase 1
**Implements:** WorldSim + MatchEngine (aggregate tier only)
**Avoids:** Pitfall #4 (world-model drift caught in CI, not by users)
**Research flag:** YES — match math model needs a focused balance pass with 1k simulated seasons before locking values.

### Phase 3: Career & Contracts
**Rationale:** With a simulated world, the player career layer can plug in: contracts, transfers, agents, national team call-ups, awards. This is the "career mode" backbone before life-layer drama is added.
**Delivers:** Contracts and transfer market, agents, signing bonuses, release clauses, national team call-ups, awards / Ballon d'Or system, retirement event
**Uses:** WorldSim outputs, calendar
**Implements:** Career & Contracts component

### Phase 4: Life Systems — Thin Slice
**Rationale:** The four life systems must launch tightly integrated, not as silos (Public Image gates Sponsorships gates Money; Relationships feed Scandals which feed Public Image; Health feeds Form and is fed by Family/Image stressors). Build all four in a thin 20%-depth pass first so the integration shape is correct.
**Delivers:** EventEngine + condition DSL + ~150 starter events; thin slice of all four life systems (relationships+family, money+sponsorships, public image, health+body); locked monetization charter (no ads change game state).
**Uses:** Domain core, career layer, i18n discipline
**Implements:** Life Layer + EventEngine
**Avoids:** Pitfalls #3 (content pipeline exists), #7 (charter ratified before content authoring scales)

### Phase 5: Persistence Hardening + UI Shell
**Rationale:** With most domain layers in place, save/restore can be hardened with full migration tests, and the BitLife-style UI shell can land with virtualized history, modal events, and accessibility.
**Delivers:** Split-file save format finalized; golden-test save corpora; multiple save slots; UI shell with hub, event modal, virtualized event history; accessibility (large text, screen reader), menu depth ≤ 3.
**Avoids:** Pitfalls #5 (save brittleness, second pass), #11 (BitLife UX traps)

### Phase 6: Spectator Drama — Live Match Engine
**Rationale:** Live play-by-play matches for late knockout rounds depend on UI shell and a stable aggregate engine. This is the highest design-risk system; isolating it in its own phase lets it get the playtesting attention it needs.
**Delivers:** Play-by-play match engine (sharing weight tables with aggregate tier); late-knockout gating logic; match-day UI with 8–15 key-moment beats, scoreline+rating header, optional commentary sidebar; penalty shootout micro-mode; pre/post-match agency hooks (mentality, press).
**Avoids:** Pitfall #2 (spectator-match boredom)
**Research flag:** YES — match dramatization patterns are sparsely documented for the pure-spectator format; expect a playtest cycle.

### Phase 7: Endgame + Platform Adapters
**Rationale:** Post-retirement loop and coaching extension complete the BitLife "play until death" hook. Platform adapters (ads, IAP, cloud save, analytics) come last among features so they don't pollute earlier integration testing.
**Delivers:** Post-retirement life continuation; lightweight coaching career; AdMob integration with GDPR + ATT consent flow in correct order; RevenueCat premium upgrade; Sentry; PostHog; Firebase Remote Config; cloud save (iCloud + Google Play Games).
**Avoids:** Pitfall #6 (consent order), reinforces #7 (charter compliance in ad placement)

### Phase 8: Content Build-Out + Release Prep
**Rationale:** Long-tail content production happens against a stable engine. Rename pass and store metadata are last because they are submission-blocking and fragile.
**Delivers:** Content corpus expanded to ≥ 800 events with chains; rename-pass validation (CI sweep confirms zero real names in public build); store metadata, screenshots, privacy labels, data safety form; soft launch in 1–2 markets; performance regression check on low-end Android; beta repeat-rate telemetry.
**Avoids:** Pitfall #1 (real names verified out), #3 (content scale verified), #12 (scope freeze upheld)

### Phase Ordering Rationale

- **Architectural dependencies drive the bottom of the stack:** domain core → world sim → match engine (aggregate) → career → life systems. This is what ARCHITECTURE.md recommends and PITFALLS.md endorses.
- **Risk frontloading:** Phase 1 deliberately absorbs the architectural decisions that are 10× harder to retrofit. PITFALLS.md explicitly warns this phase will feel "overloaded" — that is by design.
- **Integration shape before depth:** Phase 4 builds all four life systems at 20% depth so they integrate correctly. Deep authoring happens in Phase 8 once shape is locked.
- **Highest-risk UI work isolated:** Phase 6 (live match drama) is the design-risk hotspot and gets its own phase so playtesting can drive it.
- **Submission-fragile work last:** Phase 7 (platform adapters with consent flow) and Phase 8 (rename pass, store metadata) are deliberately late, after the game is fun and stable, so submission rejections don't compound with content bugs.

### Research Flags

Phases likely needing deeper research during planning:

- **Phase 1:** Expo dev-client + native module setup for low-end Android (first pain point for any RN project; needs hands-on validation)
- **Phase 2:** Match math model — attribute weighting and distribution shaping; needs a focused balance-prototyping pass with 1k seasons of simulated data
- **Phase 4:** Event condition DSL design — the DSL is effectively a small product, deserves a deliberate design pass and prior-art comparison (Ink, Yarn, Twine, RenPy)
- **Phase 6:** Spectator-match dramatization patterns — sparsely documented for pure-spectator format, expect prototype + playtest cycle
- **Phase 7:** iOS ATT + GDPR consent order — official policy docs change frequently; recheck within 30 days of integration
- **Phase 8:** Legal review for rename pass + privacy labels + age rating — specialist input, not generic research

Phases with standard patterns (lighter research):

- **Phase 3:** Career & contracts — well-trodden ground from football/management sim genre
- **Phase 5:** UI shell — BitLife reference is direct and accessible

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Expo SDK 55 changelog, RN 0.83 release notes, all packages verified current and on New Architecture |
| Features | MEDIUM-HIGH | Football world structure HIGH (primary sources), BitLife mechanics MEDIUM-HIGH (multi-source verification), spectator-match patterns MEDIUM (partly novel territory) |
| Architecture | MEDIUM-HIGH | Layered architecture HIGH (standard patterns), deterministic RNG HIGH (verified across multiple sim references), event-sourcing MEDIUM-HIGH (sound but applied from first principles) |
| Pitfalls | HIGH for legal/IP, store policy, ads/consent, save migration, performance, localization, monetization; MEDIUM for spectator-match design and exact content-count benchmarks |

**Overall confidence:** MEDIUM-HIGH. The stack and pitfall guidance are HIGH-confidence. The feature/architecture guidance is well-grounded but contains opinionated synthesis where prior art is sparse (especially spectator-match drama, where FootballLegend is partly novel).

### Gaps to Address

- **Engine selection final confirmation** — RN + Expo is the strong recommendation but a Phase-1 spike with the actual ad SDK on a low-end Android device should validate before committing the full content pipeline
- **Exact match-by-match trigger ruleset** — research recommends "CL R16 onwards + WC/Euros KO + domestic cup finals at top tier", but the cup-finals threshold needs gameplay-design validation
- **Event count target** — 800 is a defensible estimate but only beta repeat-rate telemetry can confirm
- **Cloud save backend choice** — iCloud + Play Games (native) vs custom backend; decide in Phase 1 before persistence layer hardens
- **Tone calibration for sensitive content** (affairs, gambling, mental health) — Phase-0 / Phase-4 content-design call, needs explicit charter
- **Premium upgrade price point** — $3.99 BitLife-comparable anchor; needs localized pricing pass in Phase 7
- **Achievement count and shape at launch** — 50–100 range, but specific list is a launch-prep task

## Sources

### Primary (HIGH confidence)

- Expo SDK 55 documentation and changelog
- React Native 0.83 release notes
- Apple App Review Guidelines and Family Policy
- Google Play Developer Program Policy
- Google AdMob official developer docs (IDFA, ATT message ordering)
- AppLovin MAX terms & privacy flow (iOS)
- React Native Performance Overview (official docs)
- Football Manager Guru — Match engine internals
- Rust Rand Book — RNG seeding semantics
- ManiSkill — RNG reproducibility guidance
- react-i18next official documentation

### Secondary (MEDIUM confidence)

- Manchester United v. Sports Interactive trademark litigation coverage (Sky Sports, Mishcon, Pinsent Masons)
- EA Sports class action — image rights (Fordham IPLJ)
- PES generic team naming conventions (Goal.com)
- GDPR + ATT compliance guidance (SecurePrivacy)
- Tenjin / Adapty rewarded-ad industry benchmarks
- BitLife reviews and player-feedback aggregations (Common Sense Media)
- Football Manager regen drift community reports
- New Star Soccer / Football Heroes / Soccer Star design references
- Scope-creep solo-indie practitioner blogs (Wayline)

### Tertiary (LOW confidence)

- BitLife-internal mechanics — derived from third-party guides, not primary documentation
- "800 events at v1" — practitioner estimate, not measured benchmark

---
*Research completed: 2026-05-19*
*Ready for roadmap: yes*
