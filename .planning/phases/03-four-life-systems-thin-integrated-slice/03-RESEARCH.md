# Phase 3: Four Life Systems — Thin Integrated Slice - Research

**Researched:** 2026-05-21
**Domain:** Data-driven event engine + condition/effect DSL + four integrated life systems (relationships, money, image, health) atop an existing deterministic Expo/RN/TS/Zustand/expo-sqlite/Zod/prando football-sim core
**Confidence:** HIGH (the entire phase is architecture + pure-TS domain work on a codebase I read directly; no novel external libraries are introduced — this is the highest-confidence research class)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

Guiding principles:
- **D-00 (REALISM OVER ARCADE):** plausible magnitudes, organic gating, balanced effects, never over-determinant. The lens for ALL balancing.
- **D-00b (SYSTEMS-FIRST, EVENTS-SECOND):** build + validate the four systems' mechanics (state, math, cross-system cascades, match-loop integration) so they work on their own FIRST; THEN author the ≥150 events on top. Events layer on working systems, never the reverse.
- **D-00c (TESTS AS NEEDED):** systems are pure deterministic TS — unit-test + headless-harness them where it adds confidence (especially net-worth ledger, injury engine, affair-discovery risk, cross-system cascades).

Event engine — rhythm, agency, cascade:
- **D-01:** Life events fire on a MONTHLY life clock (~9-10 beats/season), anchored to the real calendar. Football stays weekly (matchday tap). NOT a per-matchday life tick.
- **D-02:** MIXED AGENCY — reactive interrupt events + a proactive "Life" tab. Image is reactive-only (D-10); proactive actions concentrate in Money, Health, Relationships.
- **D-03:** Cross-system cascades are EXPLICIT and NARRATED step-by-step. The integration is the centerpiece (SC1).
- **D-04:** Engine supports STATEFUL ARCS — events set flags/variables + schedule follow-ups (affair/divorce slow-burn). The big chain corpus is Phase 6; the CAPABILITY is built here.
- **D-05 (ORGANIC, NOT ARCADE):** events are state-grounded / conditioned on real entities. A partner event fires only if you HAVE a partner; a sponsor event only if that sponsor exists + reputation justifies it; an injury arises from real physical state/load. No context-free arcade popups. Drives the condition DSL (D-07) + the selection model.
- **D-06:** Presentation mixed by severity — big events INTERRUPT (modal that must be resolved); minor events ACCUMULATE with a badge in the "Life" tab.
- **D-06b:** Anti-repetition WITHOUT hard cooldowns — freshness from (a) organic state-gating + (b) many locale-key text variants per event type. Engine deterministically picks a variant per firing.

Content authoring & DSL (CONTENT-01 / SC5):
- **D-07:** Authoring = JSON in the repo + Zod schema + a `validate` command. No external CMS, no GUI, no extra build step.
- **D-08:** The DSL is a FIXED, TYPED ALLOW-LIST of conditions and effects (NOT a free expression mini-language). Conditions e.g. `has_partner`, `stat_gte(reputation,50)`, `flag_set(x)`, `age_between`; effects e.g. `modify(stat,±)`, `set_flag`, `schedule_event`, `grant_entity`, `end_arc`. Zod-validated, deterministic, impossible to inject arbitrary logic.
- **D-09:** ≥150 events distributed by MECHANIC COVERAGE, not a per-system quota — each SC mechanic (affair, divorce, scandal, beef, injury, ruin, etc.) gets its minimum viable arc; total lands ≥150.
- **D-09b (SC5 boundary):** Authors compose existing allow-list verbs freely WITHOUT code review; a brand-new verb is a separate ENGINEER task. Ship Phase 3 with an allow-list rich enough to cover ALL SC mechanics. No "free-effect needing review" escape hatch.

Relationships & Public Image:
- **D-10:** Public Image is REACTIVE — NO proactive "post anytime" menu. Social/press surface as reactive event choices (respond/ignore/apologise). Scandals are FAME-AMPLIFIED.
- **D-11:** Reputation = a single 0-100 score moving with performance, scandals, sponsor presence, reactive social activity; GATES sponsorship tiers. Multi-faceted reputation deferred to Phase 6.
- **D-12:** Partners are PROCEDURAL with a small attribute set (from the existing name pool under dual-name discipline). VISIBLE: (1) affection/relationship level, (2) fame/public profile, (3) spend level/lifestyle cost, (4) personality archetype tag (homebody/party-lover/ambitious/jealous), (5) wants children (y/n). HIDDEN: (6) jealousy/suspicion (modulates affair-discovery risk), (7) loyalty/fidelity (chance SHE leaves/cheats). Schema gender-neutral for a future orientation choice.
- **D-13:** Children are mostly FLAVOR/LEGACY in v1 (small recurring cost, occasional milestone decisions). Deepened in Phase 6.
- **D-14:** Affair discovery = CUMULATIVE EXPOSURE RISK — each monthly beat rolls a discovery risk rising with fame + frequency/recklessness + duration hidden + partner's hidden jealousy. Player can be discreet or end it to lower risk. Deterministic via rng.
- **D-15:** Beef = a STATEFUL ARC with a NAMED rival from the persistent D-31 star roster. Arises organically (after a match, a press jab), recurring media events move reputation + affect sponsorships, escalates/cools on choices. Reuses world rivals.
- **D-16:** Divorce = proportional asset split + alimony, scaled by marriage length / no prenup, + child support. A real risk-of-ruin path (SC2). Temporary emotional (mental/form) hit. Deterministic.
- **D-17:** Family events (parents aging, sibling milestones, deaths) are LIGHT periodic decision moments — emotional + occasional financial cost. NOT a per-relative sub-system.

Money & Health:
- **D-18:** Net worth = a LEAN-but-REAL ledger: income (wages + sponsorships + investments) minus expenses (PER-LEAGUE tax rate; lifestyle burn; asset upkeep; family/divorce costs), settled per month/season. Earning a lot does NOT guarantee solvency → risk-of-ruin. Few parameters, deterministic.
- **D-19:** Assets + investments are REAL but BOUNDED — houses/cars/luxury with upkeep + resale; risk/reward investments that multiply OR wipe out net worth. Both proactive "Life"-tab actions. Few types, deterministic.
- **D-20:** Sponsorships = reputation-gated tiers that pay over time and break on reputation collapse. Offers arrive as organic events scaled by reputation tier + performance; a scandal terminates active deals. Core of Image→Sponsors→Money cascade (SC3).
- **D-21:** Injuries = real temporary absence + form/fitness hit + recovery timer. Removes the player from N matchdays (→ D-19 minutes fall → form + call-ups suffer). Serious injuries drop attributes temporarily + rarely a lasting effect. Arise from load/age/bad luck in BOTH training and matches. Integrates with the existing engine.
- **D-22 (HIDDEN INJURY-PRONENESS):** each player carries a HIDDEN injury-proneness attribute set at creation (varies per player) and DYNAMIC — a serious injury with bad luck can PERMANENTLY raise it. Modulates the injury-roll probability.
- **D-23:** Lifestyle = compounding habits/proactive actions, PRIMARILY an aesthetic/social sandbox NOT an athletic min-max lever. Partying mainly drives the LIFE side (amantes, paparazzi → reputation loss, scandal risk → cascade). Athletic/aging effects MILD/SUBTLE only.
- **D-24:** Mental health = a stress/confidence METER with SOFT effects. Moves with life events; softly modulates form/performance; opens events (burnout, rest/therapy). Closes the cascade without being athletically determinant.
- **D-25:** Surgery = a DECISION with outcome variance — surgery (€ cost, longer recovery, better prognosis, success/complication variance) vs conservative (cheaper/faster, higher recurrence/lasting-effect risk). Connects injury ↔ money ↔ proneness. Deterministic via rng.

Phase-3 UI seam & content tone:
- **D-26:** Minimal FUNCTIONAL UI now; polished shell is Phase 4. Build a functional "Life" tab + event/cascade modals reusing existing primitives (Card/ListRow/Pill/Bar). Enough to play + test the slice.
- **D-27 (CONTENT TONE):** Mature & tasteful, consequence-driven, with SUBTLE/SUGGESTIVE sexual content permitted (innuendo, implied — never graphic). 17+ store-safe. No gambling. Flag for Phase-7 PLAT-05 audit.

### Claude's Discretion (planner / researcher to resolve)
- **CD-01:** Exact save-schema seam — additive (stay v2) vs the v2→v3 migration shape (relationships roster, money ledger, image/reputation, health/injury state, event flags/arcs store). Honor "persistence = single source of truth; domain types inferred FROM the Zod schema."
- **CD-02:** Exact condition/effect verb vocabulary + JSON syntax (D-08); content file organization (per-system? per-arc? locale-key namespaces); how `validate` + CI enforce Zod-valid + locale-key existence (INFRA-03) + ID existence (INFRA-04) + allow-list-only verbs + real-name sweep.
- **CD-03:** Event SELECTION model per monthly beat — how many fire; how the eligible pool is weighted/picked deterministically from a named rng sub-stream (honoring D-05 + D-06b variant selection).
- **CD-04:** Exact formulas + weights/constants for: net-worth ledger (per-league tax, lifestyle burn, upkeep), asset/investment risk-reward, reputation movement, affair-discovery risk curve, injury-roll + proneness drift, lifestyle compounding, mental-meter coupling, divorce settlement. Tune CONSTANTS against the harness; magnitudes realistic.
- **CD-05:** How the monthly life clock interleaves with the matchday tap + transfer/intl interrupts (queueing/priority; football-first vs life-first on collision).
- **CD-06:** Whether the headless harness gains life-system invariants (risk-of-ruin reachable but not ubiquitous; reputation/sponsor coupling stable over 30y; injury rates plausible; no NaN/OOB). Extend `tools/balance-sim`.
- **CD-07:** Concrete "Life" tab UI shape + how events/cascades render in modals using existing primitives.

### Deferred Ideas (OUT OF SCOPE)
- Prenuptial agreement as a marriage-time decision (Phase 6 depth).
- Multi-faceted reputation (separate fan/media/sponsor sub-scores) — Phase 6.
- Light child-raising sim (children with own mini-state) — Phase 6.
- Fictional named sponsor brands (dual-name + sweep) — deferred from v1.
- Premium clinic surgery upgrade (money buys better odds) — deferred.
- Force-an-early-return injury decision (risk a relapse) — deferred.
- Proactive social-media posting menu — cut in favor of reactive event choices (D-10).
- Mental-health meter with strong (athletically determinant) effects — cut.
- Creation-time partner orientation choice — schema kept gender-neutral to allow later; not built in v1.
- The polished BitLife shell + accessibility (Phase 4), live match dramatization (Phase 5), retirement + post-retirement + ≥800-event corpus (Phase 6), ads/IAP/cloud-save/PLAT-05 audit (Phase 7).
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LIFE-REL-01 | Enter relationships (dating, marriage) with partner attributes affecting long-term events | RelationshipState + procedural partner (5 visible / 2 hidden attrs, §State Shapes); `has_partner` / `partner_attr_gte` DSL verbs (§Condition DSL); partner generated from the existing `randomName.ts` pool under dual-name discipline |
| LIFE-REL-02 | Affair system with risk of exposure feeding public image | Affair arc = stateful arc (§Stateful Arcs); cumulative exposure-risk formula (§Pitfalls / §Cascade Map); `affairRisk` rng sub-stream |
| LIFE-REL-03 | Children: birth, growing up, milestones, light attribute impact | Light/flavor model (D-13) — children array on RelationshipState; recurring cost line in the ledger; milestone events; deep sim deferred |
| LIFE-REL-04 | Divorce/breakup with financial + emotional consequences | Divorce settlement formula → MoneyLedger debit + mental-meter hit (§Cascade Map); a primary risk-of-ruin path (SC2) |
| LIFE-REL-05 | Periodic family events (parents aging, deaths) | Light periodic decision events; no per-relative tracking — drives an event-pool, not new state |
| LIFE-MONEY-01 | Salary, taxes, net worth tracked; income from contract + sponsors + investments | MoneyLedger (§State Shapes); per-league tax via `leagueProvider`'s existing `country` field; reuses `TIER_SCALES` wages |
| LIFE-MONEY-02 | Buy houses/cars/luxury with upkeep + resale | Assets array on MoneyLedger; proactive "Life"-tab actions; upkeep feeds monthly burn |
| LIFE-MONEY-03 | Sponsorships tied to reputation + performance; pay over time; break on reputation collapse | Sponsorship tiers gated by `reputation` (D-11/D-20); active-deal list on MoneyLedger; reputation-collapse → termination cascade (SC3) |
| LIFE-MONEY-04 | Investment/business opportunities with risk + reward | Investments array; deterministic risk/reward roll via `investment` rng sub-stream; bounded multipliers |
| LIFE-MONEY-05 | Risk of ruin: bad investments/divorces/scandals deplete net worth to zero | Monthly settlement can drive `netWorth` negative; harness invariant "ruin reachable but not ubiquitous" (CD-06) |
| LIFE-IMG-01 | Reputation evolves on performance, scandals, sponsor presence, social activity | Single 0-100 `reputation` score (D-11); reputation-movement formula (§CD-04); reactive social events (D-10) |
| LIFE-IMG-02 | Press surfaces interviews/headlines responding to player events | Reactive press events authored as content; scheduled by arcs / triggered by flags (D-04) |
| LIFE-IMG-03 | Social media (post/ignore/respond) affects reputation/engagement | Satisfied via REACTIVE event choices (D-10) — a headline arrives → respond/ignore/apologise; effects modify reputation |
| LIFE-IMG-04 | Scandal system fame-amplified | Scandal severity scales with `reputation`/fame (requirement-locked, D-10); routed through the cascade engine |
| LIFE-IMG-05 | Beef with named NPC stars surfaces as media events, sponsorship-affecting | Beef = stateful arc bound to a `world.namedStars` rival id (D-15); recurring media events; reputation + sponsor effects |
| LIFE-HEALTH-01 | Injuries in training + matches; recovery times affect availability + form | InjuryState (§State Shapes); injury-roll at monthly beat + matchday; recovery timer gates matchday availability (integrates `advanceMatchday`) |
| LIFE-HEALTH-02 | Lifestyle choices compound to affect attributes + injury risk | Lifestyle fields on HealthState; MILD athletic effect (D-23); modulates injury-roll + `peakAge` decline |
| LIFE-HEALTH-03 | Mental health tracks stress/burnout/confidence; impacted by relationships/image/form | `mental` 0-100 meter with SOFT effects (D-24); coupling formula (§CD-04) |
| LIFE-HEALTH-04 | Aging curve reduces physicals after ~28-30 peak; raises injury risk | Reuses existing `peakAge.ts` + EOS delta; lifestyle/injury-proneness modulate it (no re-implementation) |
| LIFE-HEALTH-05 | Surgery/medical interventions with cost + outcome variance | Surgery-vs-conservative decision event (D-25); deterministic outcome roll via `surgery`/`injury` sub-stream; connects to MoneyLedger + proneness drift |
| CONTENT-01 | Data-driven event authoring: Zod-validated JSON + condition DSL; non-engineers ship events without code review | The whole §Architecture Patterns + §Condition DSL + §Content Authoring Pipeline; `validate` command + CI gate (SC5) |
</phase_requirements>

---

## Summary

This phase introduces no new external libraries. It is built **entirely on the existing locked stack** (Zod 4.4.3, prando 6.0.1, date-fns 4.2.1, i18next 26.2.0, Zustand 5.0.13, expo-sqlite, react-native-mmkv) and the patterns Phases 1–2 already proved in production: a deterministic domain core `(state, input, rng) → (state, events[])`, persistence as the single source of truth (domain types inferred FROM the Zod schema), name-derived RNG sub-streams that consume zero base-stream draws, the `transferInbox`/`pendingCallup` interrupt-decision store pattern, and the `tools/balance-sim` headless harness. The single biggest risk is **NOT a library choice — it is determinism discipline**: every new subsystem (life-roll, affair-risk, injury-roll, investment, sponsor, mental) MUST take its own name-derived prando sub-stream exactly as the 8 Phase-2 sub-streams do, or the SC5 golden test breaks and every career bug becomes unreproducible.

The EventEngine is the load-bearing new component. The recommended architecture is a **pure-TS deterministic evaluator** in `src/domain/events/` with a Zod-validated, discriminated-union allow-list for both conditions and effects (D-08). `events.json` is currently `{}` — a clean slate. The DSL leverages Zod's `z.discriminatedUnion` (already the mechanism behind the existing `SaveEnvelope` and `TournamentV2`), which gives a typed, exhaustive, injection-proof verb set for free [VERIFIED: zod.dev — discriminatedUnion]. The engine reads conditions against a flattened **read-model** of game state, selects from the eligible weighted pool using a dedicated `lifeRoll` sub-stream, applies effects as a batch, and emits an ordered list of narrated cascade steps (D-03). Stateful arcs (D-04) are modeled as a small `arcs` store keyed by arc id, with `set_flag`/`schedule_event`/`end_arc` effects — no bespoke per-arc code.

The four life systems are **net-new save state** (`PlayerV1` has no money/reputation/health/relationship fields). This requires a **v2→v3 forward-only migration** (the framework already exists and was exercised v1→v2). The recommendation (CD-01) is a single new top-level `life` payload key holding all four systems + the arcs/flags store, defaulted so a v2 save migrates by stamping a fresh empty `life` block. Life runs on a **MONTHLY clock derived from the existing football week** (no second persisted clock): ~9-10 life beats per season mapped deterministically off matchday count, processed at a season-relative cadence so the two clocks never desync (CD-05).

**Primary recommendation:** Build `src/domain/events/` (engine + DSL schema + read-model + selector) and four `src/domain/life/<system>/` modules as pure deterministic TS FIRST (D-00b), each with its own named rng sub-stream and unit tests; add a `life` payload key behind a v2→v3 migration; wire one life beat into `advanceMatchday`'s season cadence; author the ≥150-event corpus + locale variants LAST against the proven systems; extend `tools/balance-sim` + the `validate` CLI + CI to gate content (SC5).

## Architectural Responsibility Map

This is a **single-tier, client-only, offline** mobile app (confirmed in CLAUDE.md: "100% client-side, no server"). The relevant tiers are the project's own internal layers (the `boundaries/element-types` eslint rule enforces them).

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Event eligibility evaluation (condition DSL) | `src/domain/events` (pure) | — | Deterministic, RNG-free read of state; must run headless in the harness (no React/stores/persistence imports) |
| Event selection (weighted pick) | `src/domain/events` (pure) | — | Consumes a passed-in `Rng` sub-stream; deterministic given (eligible pool, rng) |
| Effect application | `src/domain/events` (pure) | — | `(lifeState, effects[]) → lifeState'` — pure transform, no I/O |
| Cascade narration | `src/domain/events` (pure) | `src/ui` (render) | Domain emits ordered `{systemId, causeKey, delta}[]`; UI renders the cascade card (D-03) |
| Monthly life-beat orchestration | `src/stores/commands` | `src/domain` | Command layer resumes the Rng, calls the pure beat, writes results to the store + persists (mirrors `advanceMatchday`) |
| Life-system state (relationships/money/image/health/arcs) | `src/persistence/schema` (Zod = source of truth) | `src/domain/entities` (inferred types) | Single-source-of-truth pattern (01-PATTERNS.md L300) |
| Interrupt-decision surfacing (big events) | `src/stores/careerStore` | `src/ui` | Generalizes the existing `transferInbox`/`pendingCallup` pattern |
| Minor-event badge queue | `src/stores/careerStore` | `src/ui` | New sibling field to the interrupt pattern (D-06) |
| Content authoring + validation | `src/content` (data) + `tools/` (CLI) | CI | `validate` command + real-name sweep + locale-key check (SC5) |
| Procedural partner names | `src/content/randomName.ts` (reuse) | — | Dual-name discipline already established |
| Named-rival source (beef) | `src/domain/world` (`world.namedStars`) | — | Reuse the persistent ~120-star roster (D-31) |

**Misassignment guard:** the four life-system math modules MUST live in `src/domain/life/*` (pure), NOT in `src/stores` or `src/ui`. The eslint `boundaries` rule forbids `domain → stores/ui/persistence/platform`. RNG is consumed only in the command layer and PASSED INTO the pure functions (the established 01-PATTERNS pattern), never sampled in render.

## Standard Stack

### Core (ALL already installed — versions verified against package.json 2026-05-21)
| Library | Version (installed) | Purpose in Phase 3 | Why Standard |
|---------|--------------------|--------------------|--------------|
| zod | ^4.4.3 | Condition/effect DSL allow-list (discriminated unions), event-def schema, the new `life` save schema, content validation | Already the source of truth for every persisted shape; `z.discriminatedUnion` is the exact mechanism for a typed allow-list [VERIFIED: zod.dev] |
| prando | ^6.0.1 | New named sub-streams: `lifeRoll`, `affairRisk`, `injuryRoll`, `investment`, `sponsor`, `mental` (+ any per CD-03/04) | Seeded determinism is mandated (INFRA-02); name-derived sub-streams consume zero base draws (existing pattern in `rng/index.ts`) |
| date-fns | ^4.2.1 | Monthly-beat calendar math if a real-date model is wanted (the football clock is season/week ints; date-fns already anchors `worldClock` to BASE_YEAR 2024) | Already used by `worldClock.ts`; tree-shakeable |
| i18next / react-i18next | ^26.2.0 / ^17.0.8 | Every event body + choice label + cascade narration string is a locale key (INFRA-03); D-06b text variants are sibling keys | Established; the `no-literal-string` lint already fails the build on raw JSX text |
| zustand | ^5.0.13 | `careerStore` gains life interrupt + badge-queue fields, mirroring `transferInbox`/`pendingCallup` | Established |
| react-native-mmkv | ^4.3.1 | The `life` block persists in the same MMKV `SaveEnvelope` blob | Established; `life` state is small (a few KB) — stays in MMKV, NOT SQLite |
| expo-sqlite | ~55.0.16 | NOT needed for live `life` state; only relevant if a life-event LOG is later flushed to history (Phase 4/6) | Established; live `life` block belongs in the MMKV save |

### Supporting
No new libraries. **CLAUDE.md explicitly defers Ink to Phase 3+ but says do NOT adopt it now** ("Don't adopt at v1 — it adds a build step and a language to learn"); CONTEXT.md canonical_refs reaffirm "do NOT adopt Ink now." The hand-authored JSON + Zod + condition DSL IS the chosen pipeline (D-07).

### Alternatives Considered
| Instead of | Could Use | Tradeoff / Verdict |
|------------|-----------|--------------------|
| Hand-rolled Zod allow-list DSL | Ink (Inkle), Yarn Spinner, Twine | All add a build step + a second language; Ink is the future upgrade if authoring volume explodes (Phase 6+), but D-07/CLAUDE.md lock JSON+Zod for now. REJECTED for v1. |
| Discriminated-union effect list | A free expression mini-language (e.g. JSONLogic, expr-eval) | D-08 explicitly forbids a free expression language (injection/career-corruption risk; un-typeable; un-auditable). The allow-list is the SC5 safety guarantee. REJECTED by decision. |
| `life` as one new payload key (v2→v3) | Spreading additive fields onto `PlayerV1` (stay v2) | The four systems are large NEW REQUIRED structures, not a couple of optional scalars; a clean `life` namespace + one migration is auditable and matches CD-01's "new required structures need a migration". RECOMMENDED. |
| Monthly clock derived from football week | A second persisted real-date clock | A second clock is a desync hazard (Pitfall below) + extra migration surface. Deriving beats from the existing season/week int is determinism-safe and migration-free. RECOMMENDED (CD-05). |

**Installation:** None. `npm install` adds nothing this phase. (Verified: every dependency above is already in `package.json`.)

## Package Legitimacy Audit

**Not applicable — this phase installs ZERO external packages.** All work uses libraries already present and vetted in Phases 1–2 (the package-legitimacy checkpoint ran in 01-01a). slopcheck/registry verification is moot: no `npm install` occurs. If the planner later decides a new package IS warranted (none is anticipated), it must run the Package Legitimacy Gate and gate the install behind a `checkpoint:human-verify` task.

## Architecture Patterns

### System Architecture Diagram

```
                       ┌─────────────────────────────────────────────┐
   Hub: "Advance        │  src/stores/commands/advanceMatchday.ts     │
   matchday" tap   ───► │  (existing) resolves 1 football week         │
                       │   • at season-relative beats → fire 1 life    │
                       │     beat (CD-05: derived monthly cadence)     │
                       └───────────────┬─────────────────────────────┘
                                       │ resume Rng.fromSnapshot(rngState)
                                       ▼
   Life tab: "Live a    ┌─────────────────────────────────────────────┐
   month" / proactive   │  src/stores/commands/lifeBeat.ts (NEW)       │
   action tap      ───► │  command layer — owns RNG + store writes     │
                       └───────────────┬─────────────────────────────┘
                                       │ build read-model from life state + player + world
                                       ▼
        ┌──────────────────── src/domain/events/ (PURE, RNG passed in) ────────────────────┐
        │  buildReadModel(life, player, world) → ReadModel                                   │
        │            │                                                                       │
        │            ▼                                                                       │
        │  selectEvents(eventDefs, readModel, rng.lifeRoll)                                  │
        │     1. filter: every condition in def.when passes against ReadModel (D-05 organic) │
        │     2. weight + pick N (CD-03) from rng.lifeRoll                                    │
        │     3. pick a text variant per firing from rng.lifeRoll (D-06b)                    │
        │            │                                                                       │
        │            ▼                                                                       │
        │  applyEffects(life, def.effects, rng.<substream>) → { life', cascadeSteps[] }      │
        │     • modify(stat,±) set_flag schedule_event grant_entity end_arc … (allow-list)   │
        │     • cross-system writes cascade (Image→Sponsor→Money, Affair→Image, Health→Form) │
        │            │                                                                       │
        │   ┌────────┴──────────┬───────────────┬──────────────┬──────────────┐             │
        │   ▼                   ▼               ▼              ▼              ▼             │
        │ relationships/      money/          image/        health/        arcs/            │
        │ (affair-risk,      (ledger,        (reputation,  (injury-roll,  (flags,           │
        │  divorce,          tax, assets,    sponsor       proneness,     scheduled         │
        │  partner)          investments)    tiers)        mental,        follow-ups)       │
        │                                                  surgery)                          │
        └───────────────────────────────────┬───────────────────────────────────────────────┘
                                             │ returns { life', interrupts[], minorEvents[], cascadeSteps[] }
                                             ▼
        ┌─────────────────────────────────────────────────────────────────┐
        │  careerStore (Zustand): write life', enqueue interrupts +         │
        │  minor-event badge; persistCareerNow() → MMKV SaveEnvelope (v3)   │
        └───────────────────────────────┬─────────────────────────────────┘
                                        │ render data (runtime)
                                        ▼
        ┌─────────────────────────────────────────────────────────────────┐
        │  src/ui: Life tab • interrupt modal (call-up family) •            │
        │  narrated cascade card (D-03) • per-system views                   │
        └─────────────────────────────────────────────────────────────────┘

   Headless: tools/balance-sim imports src/domain/events + src/domain/life ONLY
   (NEVER stores/ui/persistence) — runs life beats for 30y, asserts CD-06 invariants.
```

### Recommended Project Structure
```
src/
├── domain/
│   ├── events/                # NEW — the shared EventEngine (pure, headless-safe)
│   │   ├── dsl.ts             #   Zod discriminated-union allow-list: Condition + Effect
│   │   ├── eventDef.ts        #   EventDef schema (id, systemId, when[], effects[], weight, variantCount)
│   │   ├── readModel.ts       #   buildReadModel(life, player, world) → flat queryable record
│   │   ├── evaluate.ts        #   evalCondition(cond, readModel) → boolean (RNG-free)
│   │   ├── select.ts          #   selectEvents(defs, readModel, rng) — eligibility + weighted pick + variant pick
│   │   ├── apply.ts           #   applyEffects(life, effects, rng) → { life', cascadeSteps[] }
│   │   └── engine.ts          #   runLifeBeat(life, player, world, rng) — orchestrates the above (still pure)
│   ├── life/                  # NEW — the four systems' math (pure; built FIRST per D-00b)
│   │   ├── relationships/     #   partner generation, affair-risk curve, divorce settlement
│   │   ├── money/             #   ledger settlement, per-league tax, assets, investments
│   │   ├── image/             #   reputation movement, sponsor-tier gating
│   │   └── health/            #   injury-roll, proneness drift, mental coupling, surgery outcome
│   └── ... (existing: attributes, career, competitions, economy, match, time, world, rng)
├── content/
│   └── events/                # NEW — authored event corpus (JSON, per-system files)
│       ├── relationships/*.json
│       ├── money/*.json
│       ├── image/*.json
│       └── health/*.json
├── i18n/locales/en/
│   └── events.json            # EXISTS (currently {}) — event bodies + choice labels + variants live here
├── persistence/
│   ├── schema.ts              # add LifeStateV3 + SaveEnvelopeV3; bump CURRENT_SCHEMA_VERSION → 3
│   └── migrations/003_life_v3.ts   # NEW v2→v3 migration (stamp empty life block)
├── stores/
│   ├── careerStore.ts         # add life slice + interrupt/badge fields + rehydrate
│   └── commands/lifeBeat.ts   # NEW — command-layer life-beat orchestrator (owns RNG)
└── ui/                        # Life tab + modals + cascade card (per 03-UI-SPEC.md)

tools/
├── content-validate/          # NEW — the `validate` CLI (CONTENT-01 / SC5)
└── balance-sim/               # EXTEND — life-system invariants (CD-06)
```

### Pattern 1: Typed allow-list DSL via Zod discriminated unions (D-08, CD-02)
**What:** Conditions and effects are each a `z.discriminatedUnion` keyed by an `op` field. The union is the entire allow-list — a JSON file referencing an unknown `op` fails Zod parse at validate-time AND load-time. TypeScript exhaustiveness on the `op` switch guarantees an engineer cannot forget to handle a verb.
**When to use:** For both the `when` (conditions) and `effects` arrays of every EventDef.
**Example:**
```typescript
// Source: pattern matches existing src/persistence/schema.ts SaveEnvelope discriminatedUnion + zod.dev
import { z } from 'zod';

// --- CONDITIONS (allow-list — D-08). Authors compose these freely (D-09b). ---
export const Condition = z.discriminatedUnion('op', [
  z.object({ op: z.literal('has_partner') }),
  z.object({ op: z.literal('is_married') }),
  z.object({ op: z.literal('has_active_affair') }),
  z.object({ op: z.literal('stat_gte'), stat: z.enum(['reputation', 'mental', 'netWorth', 'age', 'form']), value: z.number() }),
  z.object({ op: z.literal('stat_lt'),  stat: z.enum(['reputation', 'mental', 'netWorth', 'age', 'form']), value: z.number() }),
  z.object({ op: z.literal('flag_set'), flag: z.string() }),
  z.object({ op: z.literal('age_between'), min: z.number(), max: z.number() }),
  z.object({ op: z.literal('partner_attr_gte'), attr: z.enum(['affection', 'fame', 'spend']), value: z.number() }),
  z.object({ op: z.literal('has_sponsor_tier'), tier: z.number().int().min(1).max(4) }),
  z.object({ op: z.literal('is_injured') }),
  z.object({ op: z.literal('arc_active'), arc: z.string() }),
  z.object({ op: z.literal('has_beef') }),
  // ... the FULL set must cover EVERY SC mechanic before authoring starts (D-09b)
]);
export type ConditionT = z.infer<typeof Condition>;

// --- EFFECTS (allow-list — D-08). ---
export const Effect = z.discriminatedUnion('op', [
  z.object({ op: z.literal('modify'), stat: z.enum(['reputation', 'mental', 'netWorth', 'form']), delta: z.number(), narrateKey: z.string().optional() }),
  z.object({ op: z.literal('set_flag'), flag: z.string(), value: z.boolean().default(true) }),
  z.object({ op: z.literal('schedule_event'), eventId: z.string(), inBeats: z.number().int().positive() }),
  z.object({ op: z.literal('start_arc'), arc: z.string() }),
  z.object({ op: z.literal('end_arc'), arc: z.string() }),
  z.object({ op: z.literal('grant_entity'), kind: z.enum(['partner', 'child', 'asset', 'sponsor', 'investment', 'beef']) }),
  z.object({ op: z.literal('terminate_sponsors'), narrateKey: z.string().optional() }),
  z.object({ op: z.literal('apply_injury'), severity: z.enum(['minor', 'moderate', 'serious']) }),
  // ...
]);
export type EffectT = z.infer<typeof Effect>;

// Exhaustive switch — TS errors if a new union member is added without a handler.
function evalCondition(c: ConditionT, rm: ReadModel): boolean {
  switch (c.op) {
    case 'has_partner':       return rm.relationships.partner !== null;
    case 'stat_gte':          return rm.stats[c.stat] >= c.value;
    case 'flag_set':          return rm.flags[c.flag] === true;
    // ... every op handled; default: const _x: never = c; throw new Error(...)
    default: { const _exhaustive: never = c; throw new Error(`unknown op ${(_exhaustive as ConditionT).op}`); }
  }
}
```
This is the single most important pattern in the phase: it makes the DSL **typed AND data-authored AND injection-proof** simultaneously, satisfying D-08 + SC5.

### Pattern 2: EventDef as data, validated at build AND load (INFRA-01 + CONTENT-01)
```typescript
// Source: matches the existing "Zod-on-read" pattern (01-PATTERNS.md content authoring)
export const EventDef = z.object({
  id: z.string().regex(/^evt\.[a-z]+\.[a-z0-9_]+$/),   // stable id; namespaced by system
  systemId: z.enum(['relationships', 'money', 'image', 'health']),
  severity: z.enum(['minor', 'major']),                 // D-06 — major interrupts, minor queues
  when: z.array(Condition),                             // ALL must pass (D-05 organic gating)
  weight: z.number().positive().default(1),             // CD-03 selection weight
  variantCount: z.number().int().positive().default(1), // D-06b — # of locale-key variants
  bodyKey: z.string(),                                  // base locale key; engine appends .<n>
  choices: z.array(z.object({
    labelKey: z.string(),
    effects: z.array(Effect),
  })).min(1).max(4),                                    // matches the 2–4 button modal (UI-SPEC)
});
```
**Anti-pattern avoided:** never store player-visible text in the EventDef — only locale KEYS (INFRA-03). `bodyKey: 'events:affair.discovered'` + `variantCount: 4` ⇒ engine resolves `events:affair.discovered.<n>` where `n = rng.lifeRoll.nextInt(1, variantCount)`.

### Pattern 3: Stateful arcs without bespoke code (D-04)
**What:** An arc is just `{ id, flags, scheduledBeats: {eventId, fireAtBeat}[] }` in a `life.arcs` record. `start_arc`/`end_arc`/`set_flag`/`schedule_event` effects mutate it. The selector additionally surfaces any `scheduledBeats` whose `fireAtBeat` has arrived. No affair/divorce/beef-specific engine code — the affair arc is purely (a) a flag `affairActive`, (b) a per-beat exposure roll (a scheduled recurring check), (c) conditions like `arc_active('affair')`.
```typescript
// life.arcs: Record<arcId, ArcState>
export const ArcState = z.object({
  active: z.boolean(),
  startedBeat: z.number().int(),
  flags: z.record(z.string(), z.boolean()).default({}),
  data: z.record(z.string(), z.number()).default({}),   // e.g. { exposureRisk: 0.12, beefRivalIdx: 0 }
});
```
Beef binds to a rival by storing the rival's id from `world.namedStars` in `data` (D-15) — reusing the existing roster, not inventing NPCs.

### Pattern 4: Monthly clock derived from the football week (CD-05)
**What:** Do NOT add a second persisted clock. The player's league has `matchdaysPerSeason` (e.g. 34 or 38). Map ~9-10 life beats onto the season by firing a life beat every `floor(matchdaysPerSeason / LIFE_BEATS_PER_SEASON)` matchdays inside `advanceMatchday`, plus one at the season-close seam. The beat index is a pure function of `(season, week)`, so it is determinism-safe and needs no migration.
**Priority on collision (CD-05):** football resolves FIRST (the matchday tap is the football action), THEN the life beat fires, THEN any life interrupt is surfaced AFTER the matchday result screen but BEFORE returning to the Hub — slotting into the existing `routeAfterWindow`/`routeAfterIntl` chain. The "Live a month" Life-tab CTA (UI-SPEC) is an explicit alternative trigger that advances one life beat without a football week, for months with no matchday.

### Anti-Patterns to Avoid
- **Sampling RNG in render or in the read-model.** All randomness flows from a named sub-stream in the COMMAND layer and is passed into pure functions (01-PATTERNS / 01-LEARNINGS: "compute non-determinism out of both the render path and the deterministic stream").
- **A free expression DSL** (JSONLogic / eval-style). Forbidden by D-08; breaks SC5 and store-policy safety.
- **Per-arc bespoke engine branches.** Use the generic arc/flag/schedule mechanism (Pattern 3) or the corpus becomes un-authorable by non-engineers (SC5 violation).
- **Deriving a second clock from `Date.now()` or wall-clock.** Non-deterministic — breaks the golden test.
- **Putting the `life` block in SQLite.** It is small, hot, and part of the resume contract — it belongs in the MMKV `SaveEnvelope` like the rest of the live career.
- **A static `import` of any real-name content into the engine.** 01-LEARNINGS: static imports bundle regardless of runtime flags — partner/rival names route through the existing dual-name `contentProvider`/`randomName` resolver only.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Typed allow-list validation | A custom JSON-shape checker / hand-written `op` validator | `z.discriminatedUnion` (zod 4.x, installed) | Free exhaustiveness, friendly errors, runtime+compile-time safety [VERIFIED: zod.dev] |
| Seeded determinism | A new RNG / `Math.random()` / a fresh seeding scheme | The existing `Rng` class — add name-derived sub-streams | INFRA-02 mandate; the resume contract + golden test are LOCKED |
| The interrupt-decision modal flow | A new modal/routing system | Generalize `careerStore.transferInbox` + `pendingCallup` + the `routeAfter*` chain | Proven in Phase 2; UI-SPEC says the life modal IS the call-up modal family |
| Calendar / date math | Hand-rolled month arithmetic | date-fns (installed) + the existing season/week int model | `worldClock.ts` already does this; tree-shaken |
| Per-league tax data | A new country/tax table | `leagueProvider.loadLeague(id).country` already exists | The `country` field is in `LeagueMeta` today — map country→tax-rate constant (CD-04) |
| Named rivals for beef | New NPC generation | `world.namedStars` (~120-star roster, D-31) | Reuse the aging/transferring/retiring roster; bind by id |
| Procedural partner names | A new name generator | `src/content/randomName.ts` (`pickRandomName(rng)`) | Already dual-name-safe + seeded; sweep-verified |
| € magnitudes for the ledger | Inventing salary/fee numbers | `TIER_SCALES` + the player's `contract.weeklyWage` | Seeded realistic magnitudes already exist (D-37) |
| Aging / decline curve | Re-implementing decline for health | `peakAge.ts` + `endOfSeasonDelta` | LIFE-HEALTH-04 = modulate the EXISTING curve, never replace it |
| Save validation + migration | A new migration runner | The `runMigrations` framework + add `003_life_v3.ts` | Forward-only runner exists; v1→v2 already proved the pattern |

**Key insight:** Phase 3 is ~90% composition of existing primitives + new PURE domain math. The temptation to build a "mini scripting engine" is the trap — the discriminated-union allow-list is strictly more powerful (typed, safe) and far less code than a hand-rolled interpreter.

## Runtime State Inventory

> This is a **net-new save state** phase, not a rename/refactor. There is no "old string cached in a runtime system" problem. The relevant analogue is **forward migration of existing saves** and the determinism contract. Documented explicitly per the protocol:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data (existing saves) | Every existing career save is `schemaVersion: 2` (MMKV `football-legend-save` + the D-14 backup). They have NO `life` block. | **Data migration:** add `003_life_v3.ts` (from:2, to:3) that stamps a fresh empty `life` block; bump `CURRENT_SCHEMA_VERSION` to 3. The runner already walks versions forward. Existing 30y harness golden + save-round-trip golden fixtures will need ADDITIVE re-freezing (empty `life` block + new checksum), exactly as 02-GAP re-froze fixtures additively. |
| Live service config | None — this is an offline single-player app with no external services, no remote config in v1 (CLAUDE.md: Remote Config is Phase 7). | None. |
| OS-registered state | None — no Task Scheduler / launchd / cron. The app is RN/Expo only. | None. |
| Secrets / env vars | The only env var is `EXPO_PUBLIC_USE_REAL_NAMES` (dual-name flag). Phase-3 partner/rival names route through the existing resolver, which already honors it. No new env vars. | None — verified by reading `contentProvider.ts`/`leagueProvider.ts`. |
| Build artifacts | The Hermes `.hbc` bundle + the real-name sweep target. New content (`src/content/events/**`) must NOT statically import any real names; partner/rival display goes through `contentProvider.displayName`. The sweep already scans `.hbc`. | **Verify:** the new event corpus references ONLY locale keys + stable IDs (CI sweep + the new `validate` CLI enforce this — SC5). |
| RNG determinism (the real "runtime state") | The golden test pins byte-identical careers from a seed. New sub-streams MUST be name-derived (consume zero base draws) like the 8 Phase-2 sub-streams, or `baseState` semantics break and every committed golden fixture invalidates. | **Code discipline:** add new sub-streams via `hashSeed(`${numericSeed}:<name>`)` exactly as `rng/index.ts` does; the constructor's `baseState` must stay at 3. Re-freeze golden fixtures ADDITIVELY only. |

**Nothing found** in the live-service / OS-registered / secrets categories — verified by reading the persistence, content, and rng modules directly.

## Common Pitfalls

### Pitfall 1: RNG sub-stream perturbing the locked match stream
**What goes wrong:** Adding a life roll that draws from `rng.match` (or from the base stream) shifts every subsequent match outcome, breaking the SC5 golden test and making all existing careers diverge.
**Why it happens:** Naively calling `rng.next()` or reusing an existing stream for new randomness.
**How to avoid:** Each new subsystem gets its OWN name-derived sub-stream (`lifeRoll`, `affairRisk`, `injuryRoll`, `investment`, `sponsor`, `mental`), seeded `hashSeed(`${numericSeed}:<name>`)`, consuming ZERO base draws — exactly the documented `PHASE2_SUBSTREAMS` pattern. Add them to the `Rng` class + `RngBundle` type.
**Warning signs:** The `career.golden.test.ts` fixture changes when life code is added but no match logic changed; `baseState !== 3` in a snapshot.

### Pitfall 2: Injury that desyncs availability from the match loop
**What goes wrong:** An injury sets a "out for N matchdays" flag, but `advanceMatchday` still plays the player (or the recovery timer counts in months while matches count in weeks), so minutes/form/call-ups don't actually respond (LIFE-HEALTH-01 fails its acceptance).
**Why it happens:** The injury timer lives on the monthly life clock while availability gating lives on the weekly football clock.
**How to avoid:** Store injury recovery in MATCHDAYS-remaining (the football clock's unit), decrement it inside `advanceMatchday`, and gate `insertPlayerIntoSquad` / the player's match line on `recoveryMatchdaysRemaining === 0`. The monthly beat can ROLL the injury; the weekly tick must ENFORCE the absence. This is the single tightest integration seam in the phase.
**Warning signs:** Injured player still posts a normal match line; `minutesPlayed` unchanged during an injury; call-ups arrive while injured.

### Pitfall 3: Risk-of-ruin unreachable OR ubiquitous (SC2 + CD-06)
**What goes wrong:** Constants make net worth either monotonically grow (ruin never triggers → SC2 unverifiable) or crash for everyone (every career bankrupts → arcade, violates D-00).
**Why it happens:** Untuned ledger/investment/divorce magnitudes.
**How to avoid:** Add a harness invariant (CD-06): over a 30y multi-seed sweep, ruin is REACHABLE (≥1 seed/path hits ≤0 net worth via a bad divorce or investment chain) but NOT ubiquitous (most solvent careers stay solvent). Tune the CONSTANTS (per-league tax band, lifestyle burn, investment variance, divorce split %) against this oracle — never the algorithm (the `TIER_SCALES` tuning discipline).
**Warning signs:** Harness shows 0% or ~100% ruin rate across seeds.

### Pitfall 4: Affair-discovery risk that isn't grounded / is non-deterministic
**What goes wrong:** Discovery feels random/arcade (D-05 violation) or is unreproducible (INFRA-02 violation).
**How to avoid:** Make discovery a CUMULATIVE deterministic roll (D-14): `risk = base + fame*k1 + recklessness*k2 + beatsHidden*k3 + partnerJealousy*k4`, rolled each beat from `rng.affairRisk`. It is grounded (reads real fame + partner's hidden jealousy) and deterministic (seeded). Surface the risk as the inverted UI Bar (UI-SPEC: high = danger).
**Warning signs:** Same seed → different discovery beat; discovery on beat 1 with low fame.

### Pitfall 5: Save brittleness on the v2→v3 migration (PITFALLS.md #5)
**What goes wrong:** A v2 save loaded by the v3 build corrupts or fails to validate the new required `life` block.
**How to avoid:** `003_life_v3.ts` must stamp a COMPLETE valid empty `life` block (all four systems present, arcs `{}`, flags `{}`, ledger seeded from the player's current `contract.weeklyWage`). Add a `migrate_v2_v3.test.ts` proving a real v2 fixture migrates + validates against `SaveEnvelopeV3`, mirroring `migrate_v1_v2.test.ts`.
**Warning signs:** `SaveEnvelope.parse` throws on a migrated save; the boot path routes to `SaveUnreadable` for a valid old career.

### Pitfall 6: The "tested path is not the wired path" trap (01-LEARNINGS)
**What goes wrong:** A green unit suite for the engine, but the LIVE app never actually fires a life beat (e.g. the beat hook isn't wired into `advanceMatchday`, or is gated wrong).
**How to avoid:** Goal-backward verification of the WIRED runtime path: an integration test that boots → advances enough matchdays to cross a life beat → asserts the `life` state changed AND persisted AND survived a save round-trip (the pattern `livePersistenceWiring.test.ts` established).
**Warning signs:** Engine unit tests pass but the Life tab never populates in a real session.

### Pitfall 7: Scope creep into Phase 6 depth (PITFALLS.md #12)
**What goes wrong:** Authoring deep multi-relative family sims, multi-faceted reputation, child-raising, prenups — all explicitly DEFERRED.
**How to avoid:** Honor the Deferred Ideas list verbatim. Build the CAPABILITY (stateful arcs) here; the ≥800-event CORPUS is Phase 6. ≥150 events distributed by mechanic coverage (D-09), not exhaustive depth.

## Code Examples

### Adding the new RNG sub-streams (extends src/domain/rng/index.ts)
```typescript
// Source: mirrors the existing PHASE2_SUBSTREAMS block in src/domain/rng/index.ts
export const PHASE3_SUBSTREAMS = [
  'lifeRoll',    // CD-03 — event selection + D-06b variant pick
  'affairRisk',  // D-14 — cumulative exposure roll
  'injuryRoll',  // D-21/D-22 — injury occurrence + proneness drift
  'investment',  // D-19 — risk/reward outcome
  'sponsor',     // D-20 — offer arrival + terms
  'mental',      // D-24 — soft mental-meter perturbation (if any)
] as const;
// In the constructor, alongside the Phase-2 streams (zero base draws):
//   this.lifeRoll = new Prando(hashSeed(`${this.numericSeed}:lifeRoll`));
//   ... etc. baseState STAYS at 3.
```

### The v2→v3 migration shape (CD-01)
```typescript
// Source: mirrors src/persistence/migrations/002_world_v2.ts
export const migration003LifeV3: Migration<unknown, unknown> = {
  from: 2, to: 3,
  run: (payload) => {
    const p = payload as { player: { contract: { weeklyWage: number } } } & Record<string, unknown>;
    const life = {
      relationships: { partner: null, children: [], family: {} },
      money: { netWorth: 0, assets: [], investments: [], sponsors: [], weeklyWage: p.player.contract.weeklyWage },
      image: { reputation: 50 },        // neutral start; CD-04 sets the real baseline
      health: { injury: null, mental: 70, lifestyle: { diet: 'normal', training: 'normal' }, proneness: /* seeded at next beat */ 0.5 },
      arcs: {},
      flags: {},
      beatIndex: 0,
    };
    return { ...p, life };
  },
};
```

### Per-league tax wiring (reuses existing leagueProvider — CD-04)
```typescript
// Source: leagueProvider.loadLeague(id).country already exists (read directly from leagueProvider.ts)
// Map the existing `country` field to a tax-rate constant table (CD-04 tuning constant):
const TAX_RATE_BY_COUNTRY: Record<string, number> = {
  'country.ENG': 0.45, 'country.ESP': 0.47, 'country.ITA': 0.43,
  'country.GER': 0.45, 'country.FRA': 0.45, 'country.NL': 0.49,
};
// monthly take-home = wage * (1 - TAX_RATE_BY_COUNTRY[leagueOfPlayer.country])
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Free-text/eval condition scripting in data-driven games | Typed discriminated-union allow-list validated at load | Zod 4.x discriminatedUnion is the idiomatic 2025/26 pattern | Injection-proof, exhaustive, non-engineer-safe (SC5) [VERIFIED: zod.dev] |
| External narrative tool (Ink/Twine) for branching content | Hand-authored JSON + Zod for short stat-changing beats | Project decision (CLAUDE.md/D-07) | Lower iteration latency for a small team; Ink reserved for Phase 6+ if volume explodes |

**Deprecated/outdated:** Nothing new is deprecated for this phase. Reaffirm CLAUDE.md's standing "What NOT to use": no `Math.random()`, no inline JSX strings, no Ink at v1, no second clock.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Per-league tax RATES (0.43–0.49 band) | Code Examples / CD-04 | LOW — illustrative constants; CD-04 explicitly defers exact values to harness tuning. Magnitudes are realistic-ballpark, not authoritative. |
| A2 | ~9-10 life beats/season maps cleanly to 34/38 matchdays | Pattern 4 / CD-05 | LOW — D-01 states ~9-10 beats; exact divisor is a planner tuning choice. Determinism holds regardless of the chosen N. |
| A3 | `life` as ONE top-level payload key (vs per-system keys) | Architecture / CD-01 | MEDIUM — a defensible structural choice; planner may prefer per-system keys. Either way one v2→v3 migration covers it. Flagged for the planner's CD-01 decision. |
| A4 | Reputation neutral start = 50; mental = 70 | Migration example / CD-04 | LOW — illustrative defaults; CD-04 owns the real baselines. |
| A5 | The injury recovery timer should be denominated in MATCHDAYS not months | Pitfall 2 | MEDIUM — this is a strong recommendation (it's the only way LIFE-HEALTH-01 availability gating works cleanly), but the planner could choose a months+lookup approach. The desync RISK is the verified part; the unit choice is the recommendation. |

**These assumptions are illustrative defaults for sections CD-01 and CD-04 explicitly delegate to the planner.** None contradicts a locked decision. The DSL pattern, the migration necessity, the sub-stream discipline, the injury-desync risk, and the no-new-package finding are all VERIFIED (read from the codebase) — not assumed.

## Open Questions

1. **Exact verb vocabulary completeness (CD-02 / D-09b).**
   - What we know: the allow-list must cover EVERY SC mechanic before authoring starts (no escape hatch).
   - What's unclear: the complete final verb set — the example in Pattern 1 is a starting point, not exhaustive.
   - Recommendation: the planner should enumerate verbs by walking each SC mechanic (affair, divorce, scandal, beef, injury, ruin, sponsor termination, investment wipeout, surgery decision, etc.) and listing the condition + effect each needs, THEN freeze the union. Build the union BEFORE authoring (D-00b ordering).

2. **Content file organization + locale namespace strategy (CD-02).**
   - What we know: per-system files are the natural cut (`content/events/<system>/*.json`); `events.json` locale namespace exists.
   - What's unclear: per-arc vs per-system locale sub-namespacing; how the `validate` CLI cross-checks every `bodyKey`/`labelKey`/`narrateKey`/`variant` against the locale file.
   - Recommendation: per-system content files; locale keys namespaced `events:<system>.<eventslug>.<n>`; the `validate` CLI fails on any referenced key absent from `en/events.json` (an INFRA-03 extension).

3. **How many events fire per beat + weighting (CD-03).**
   - What we know: deterministic pick from `rng.lifeRoll`; organic gating first; variant pick second.
   - What's unclear: 1 vs 2 events/beat; weight formula (flat weight vs reputation/state-scaled).
   - Recommendation: start with at most 1 major + a small number of minor events per beat; flat `weight` with state-gating doing the heavy lifting (D-05). Tune via the harness (CD-06).

4. **Harness life-invariants scope (CD-06).**
   - What we know: candidate invariants — ruin reachable-but-not-ubiquitous, reputation/sponsor coupling stable, plausible injury rate, no NaN/OOB on new meters.
   - What's unclear: whether the harness drives the LIFE beat (it currently only `tickSeason`s football) — it would need to call `runLifeBeat` headlessly.
   - Recommendation: extend `tools/balance-sim/run.ts` to fire life beats per season and assert the 4 candidate invariants. This is the SC2 ruin-reachability evidence.

## Environment Availability

> This phase is pure code/content/config — no NEW external tools, runtimes, or services beyond the toolchain Phases 1–2 already validated and CI already runs.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node + tsx (harness/CLI) | `validate` CLI + `balance-sim` extension | ✓ (CI runs `harness:smoke`/`harness:long` today) | per package.json | — |
| Zod | DSL + schema | ✓ installed | ^4.4.3 | — |
| prando | sub-streams | ✓ installed | ^6.0.1 | — |
| jest + jest-expo | unit/integration tests | ✓ installed (250 tests green) | jest ^29 (pinned) | — |
| expo-sqlite (native) | NOT used by live `life` state | ✓ (used by HistoryStore) | ~55.0.16 | n/a — life lives in MMKV |
| EAS dev-client / device | On-device UAT only | deferred (same as Phase 1/2 pattern; iOS needs Apple enrollment) | — | Programmatic verification covers SC2/SC5; on-device for SC1/SC3/SC4 |

**Missing dependencies with no fallback:** None.
**Missing dependencies with fallback:** On-device UAT is deferred to a dev-client build (the standing project pattern); the playable-slice verification runs programmatically (jest + harness) in CI.

## Validation Architecture

> nyquist_validation is enabled (config.json `workflow.nyquist_validation: true`). Section included.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | jest ^29.7.0 (pinned — jest-expo@55 ships jest-29 internals) + @testing-library/react-native |
| Config file | jest config via jest-expo preset (package.json); `testPathIgnorePatterns` excludes `.claude/worktrees/` |
| Quick run command | `npx jest <path> -x` (single file, fail-fast) |
| Full suite command | `npm test` (250 tests today) + `npm run harness:long` (30y) + `npm run test:golden` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CONTENT-01 | DSL parses valid events, rejects unknown ops | unit | `npx jest tests/unit/events/dsl.test.ts -x` | ❌ Wave 0 |
| CONTENT-01 | `validate` CLI fails on missing locale key / bad id / disallowed verb (SC5) | integration | `npx jest tests/integration/contentValidate.test.ts -x` | ❌ Wave 0 |
| LIFE-REL-02 | Affair discovery is deterministic + grounded (same seed → same beat) | unit | `npx jest tests/unit/life/affairRisk.test.ts -x` | ❌ Wave 0 |
| LIFE-REL-04 | Divorce settlement debits ledger + hits mental (cascade) | unit | `npx jest tests/unit/life/divorce.test.ts -x` | ❌ Wave 0 |
| LIFE-MONEY-01/05 | Ledger settlement; ruin reachable (≤0 net worth path) | unit + harness | `npx jest tests/unit/life/ledger.test.ts -x` ; `npm run harness:long` | ❌ Wave 0 |
| LIFE-MONEY-03 | Reputation collapse terminates active sponsors | unit | `npx jest tests/unit/life/sponsorTermination.test.ts -x` | ❌ Wave 0 |
| LIFE-IMG-01 | Reputation moves on scandal/performance/sponsor | unit | `npx jest tests/unit/life/reputation.test.ts -x` | ❌ Wave 0 |
| LIFE-IMG-05 | Beef arc binds a `world.namedStars` rival + recurs | unit | `npx jest tests/unit/life/beef.test.ts -x` | ❌ Wave 0 |
| LIFE-HEALTH-01 | Injury removes player from N matchdays (availability gating) | integration | `npx jest tests/integration/injuryAvailability.test.ts -x` | ❌ Wave 0 |
| LIFE-HEALTH-05 | Surgery vs conservative outcome variance (deterministic) | unit | `npx jest tests/unit/life/surgery.test.ts -x` | ❌ Wave 0 |
| (SC5 determinism) | Career with life beats is byte-identical from a seed | golden | `npm run test:golden` (extend the existing fixture) | ⚠️ extend existing |
| (SC3 resume) | Life beat + state survives a save round-trip on the WIRED path | integration | `npx jest tests/integration/lifePersistenceWiring.test.ts -x` | ❌ Wave 0 (extend pattern) |
| (v2→v3) | A real v2 save migrates + validates against SaveEnvelopeV3 | unit | `npx jest tests/unit/migrate_v2_v3.test.ts -x` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** the relevant single-file `npx jest <file> -x`.
- **Per wave merge:** `npm test` (full jest suite) + `tsc` 0 + `npm run lint` 0 + `npm run sweep:realnames` (leak=0).
- **Phase gate:** full suite green + `npm run harness:long` exit 0 (with new life invariants) + `npm run test:golden` (re-frozen additively) before `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] `tests/unit/events/dsl.test.ts` — DSL allow-list parse/reject (CONTENT-01)
- [ ] `tests/integration/contentValidate.test.ts` — the `validate` CLI gate (SC5)
- [ ] `tests/unit/life/*.test.ts` — per-system math (affairRisk, divorce, ledger, reputation, beef, surgery, injury-roll)
- [ ] `tests/integration/injuryAvailability.test.ts` — the football-loop integration seam (Pitfall 2)
- [ ] `tests/integration/lifePersistenceWiring.test.ts` — WIRED-path verification (Pitfall 6) — extend the existing `livePersistenceWiring.test.ts`
- [ ] `tests/unit/migrate_v2_v3.test.ts` — migration safety (Pitfall 5)
- [ ] Extend `tools/balance-sim/run.ts` + `invariants.ts` — life-system invariants (CD-06)
- [ ] Extend `career.golden.test.ts` fixture additively (empty `life` block + new checksum)
- Framework install: none — jest + harness already present.

## Security Domain

> `security_enforcement` is not present in config.json. Per the protocol "absent = enabled", this section is included. Note this is an **offline single-player client app with no auth, no network, no PII transmission** (CLAUDE.md: 100% client-side, no server) — most ASVS categories are N/A by architecture.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No accounts/auth in v1 (offline single-player) |
| V3 Session Management | no | No sessions/server |
| V4 Access Control | no | No multi-user / no server resources |
| V5 Input Validation | **yes** | Two surfaces: (a) authored event JSON → Zod DSL allow-list (D-08) rejects anything outside the union AT LOAD; (b) the existing `RawPlayerName` regex on user-typed names (already enforced). The DSL allow-list is THE control that makes content "impossible to inject arbitrary logic or break a career" (D-08). |
| V6 Cryptography | partial | The save `checksum` (expo-crypto) already protects save integrity (INFRA-01); no new crypto. Never hand-roll. |

### Known Threat Patterns for this stack
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Malicious/malformed authored event corrupts a career or injects logic | Tampering | The Zod discriminated-union allow-list (D-08) — no free expression, no eval; `validate` CLI + load-time parse reject it |
| Real club/league/player name leaks into a public bundle (LEGAL release blocker) | Information Disclosure | The existing INFRA-04 dual-name resolver + the `.hbc`-scanning real-name sweep; the new event corpus must reference only IDs + locale keys; the `validate` CLI cross-checks |
| Sensitive content (affairs, suggestive material) breaching store policy (17+) | Compliance | D-27 tone discipline (suggestive, never graphic); flagged for the Phase-7 PLAT-05 audit; no gambling (charter-locked) |
| Save-file tampering / corruption | Tampering | Existing checksum + Zod validation + D-16 corruption→backup→SaveUnreadable path; the v2→v3 migration must preserve this |

## Project Constraints (from CLAUDE.md)

Actionable directives the planner MUST honor (CLAUDE.md has the authority of locked decisions):
- **Seeded RNG only — NEVER `Math.random()`** anywhere in the sim. Every life roll consumes a named prando sub-stream.
- **i18next `t()` from day one — NO inline JSX strings** (the `i18next/no-literal-string` lint fails the build). Every event body/choice/cascade string is a locale key.
- **ID-only content + dual-name build flag + CI real-name sweep.** Partner/rival names route through `contentProvider`/`randomName`; event content references IDs + keys only.
- **Content authored as data validated by Zod, no external CMS, do NOT adopt Ink at v1.**
- **100% client-side, pure-TS deterministic sim, no ML/LLM, no network.**
- **Persistence is the single source of truth; domain types inferred FROM the Zod schema** (also 01-PATTERNS.md L300).
- **Domain layer must stay pure** (eslint `boundaries`: no `domain → ui/stores/persistence/platform`).
- **Performance: low-end Android target** — keep the `life` block small (MMKV), keep beats off the render hot path.
- **No predatory monetization / no gambling** — relevant to the image/scandal content (charter-locked).

## Sources

### Primary (HIGH confidence)
- **The codebase itself** (read directly 2026-05-21): `src/persistence/schema.ts`, `src/domain/rng/index.ts`, `src/stores/careerStore.ts`, `src/stores/commands/advanceMatchday.ts`, `src/persistence/migrations/{index,002_world_v2}.ts`, `src/content/{contentProvider,leagueProvider,randomName}.ts`, `src/domain/economy/scales.ts`, `src/domain/competitions/worldClock.ts`, `src/domain/time/calendar.ts`, `src/domain/entities/index.ts`, `tools/realname-sweep/sweep.ts`, `tools/balance-sim/{run,invariants}.ts`, `eslint.config.js`, `src/i18n/locales/en/events.json` (= `{}`), `package.json`, `.planning/config.json`.
- **CLAUDE.md** — locked stack, content-pipeline decision, RNG/i18n/dual-name mandates, "What NOT to use".
- **CONTEXT.md (03)** + **03-UI-SPEC.md** + **ROADMAP.md** + **REQUIREMENTS.md** + **STATE.md** — decisions, success criteria, requirement acceptance text.
- **Zod official docs (zod.dev)** — `z.discriminatedUnion` semantics for the typed allow-list [VERIFIED].

### Secondary (MEDIUM confidence)
- WebSearch on typed allow-list DSL + Zod discriminated unions — confirmed `discriminatedUnion` is the idiomatic mechanism; cross-checked against the existing `SaveEnvelope`/`TournamentV2` usage in the codebase.

### Tertiary (LOW confidence)
- None relied upon. The assumed constants (tax rates, beat counts, baselines) are flagged in the Assumptions Log and explicitly delegated to CD-04/CD-01 tuning.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — verified directly against `package.json`; no new packages introduced.
- Architecture (engine + DSL + arcs + clock interleave): HIGH — derived from reading the actual persistence/RNG/command/migration code; the DSL pattern is the same `discriminatedUnion` already in `schema.ts`.
- Pitfalls: HIGH — every pitfall is grounded in a documented prior LEARNING (RNG perturbation, wired-vs-tested path, save brittleness) or a concrete integration seam read in the code (injury↔matchday).
- Constants/formulas (CD-04): LOW (by design) — explicitly delegated to harness tuning; illustrative values flagged in the Assumptions Log.

**Research date:** 2026-05-21
**Valid until:** ~2026-06-20 (30 days — the stack is locked and stable; the only volatility is internal codebase evolution, not external libraries)
