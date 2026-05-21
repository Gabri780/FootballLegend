# Phase 3: Four Life Systems — Thin Integrated Slice - Context

**Gathered:** 2026-05-21
**Status:** Ready for planning

<domain>
## Phase Boundary

The career stops being only about football. **Relationships, money, public image, and health all launch together at ~20% depth**, sharing **one EventEngine + one condition DSL**, with content authored as **data (Zod-validated JSON), not code**. The four systems are **tightly integrated** — events read/write across systems and consequences cascade between them (Image→Sponsors→Money, Relationships→Scandal→Image, Health→Form). The phase ships **≥150 starter events** spanning all four systems and a pipeline where **a non-engineer authors a new event end-to-end without code review** (CONTENT-01 / SC5).

**What this phase delivers (from ROADMAP.md success criteria):**
1. Enter a relationship, marry, have children, have an affair with discovery risk, divorce — each with realistic financial + reputational consequences flowing to the other systems.
2. Salary, sponsorships, and net worth tracked accurately; an investment or scandal cascade can deplete net worth to zero ("risk of ruin").
3. Reputation visibly responds to performance, scandals, sponsor presence, social-media activity; sponsorship tiers gate by reputation; a beef with a named NPC star surfaces as recurring media events.
4. Injuries trigger in training + matches with realistic recovery and form impact; lifestyle choices compound over time; mental health and the aging curve (~28–30 peak) are observable.
5. A non-engineer authors a new event end-to-end (Zod-validated JSON + condition DSL referencing only locale keys + stable IDs) and it appears in a career without code review; ≥150 starter events ship across all four systems.

**Requirements in scope:** LIFE-REL-01..05, LIFE-MONEY-01..05, LIFE-IMG-01..05, LIFE-HEALTH-01..05, CONTENT-01.

**Carried forward from Phases 1–2 (locked — not re-litigated):**
- **Deterministic domain core** `(state, input, rng) → (state, events[])`; ALL randomness from seeded `prando` named streams (INFRA-02). Each new subsystem (relationships, money, image, health, life-event roll, affair-risk, injury-roll) takes a dedicated named sub-stream so it does not perturb existing deterministic streams.
- **Save = Zod-checksummed `SaveEnvelope`**; forward-only migrations. The four systems are **net-new state** — current `PlayerV1` has NO money/reputation/health/relationship fields. Additive fields stay v2; new required structures need a v2→v3 migration (planner/researcher to decide the seam).
- **Existing decision-surfacing pattern** is the substrate to generalize: `careerStore.transferInbox` (batch interrupt) + `careerStore.pendingCallup` (accept/decline modal interrupt). Life events extend this pattern.
- **Loop cadence:** matchday tap (~34/season, per the per-league `matchdaysPerSeason`) + transfer/intl window interrupts + EOS gala. €-economy *seeded* (`TIER_SCALES`, wages €/wk) but **no net-worth ledger exists yet**. "Form" is a rating-streak signal with **no injuries yet**. Per-player peak/decline curve exists (`peakAge.ts`, D-32/33); lifestyle now *modulates* it.
- **ID-only content + dual-name build flag + CI real-name sweep (INFRA-04)** and **every player-visible string through `t()` (INFRA-03)**. Life-system content, procedural partner names, and any named rivals (D-31) follow the tracked-stub + gitignored `*.private.json` sidecar pattern; events reference ONLY locale keys + stable IDs.

**NOT in this phase (delegated, do not absorb):**
- The polished BitLife UI shell, final navigation depth (≤3 taps), accessibility (large-text, screen-reader), low-end Android validation — **Phase 4** (UI-01/02/03). Phase 3 builds only **minimal functional life UI** (see D-26).
- Multi-slot saves + virtualized career-history *view* — **Phase 4** (PERS-01/02).
- Live match-by-match dramatization + penalty shootouts — **Phase 5** (CAR-03/04/05).
- Player retirement, post-retirement life, final summary, coaching, and the **≥800-event corpus** (CONTENT-02) — **Phase 6** (POST-01/02). Phase 3 ships the ≥150 starter corpus only.
- Ads, IAP, consent, cloud save, observability, store metadata, the **PLAT-05 sensitive-content audit** — **Phase 7**.

</domain>

<decisions>
## Implementation Decisions

### Guiding principles (apply to the whole phase)
- **D-00 (REALISM OVER ARCADE):** The game must feel **realistic, not arcade**. Every system uses plausible magnitudes, organic gating, and balanced effects that are **not over-determinant**. This is the lens for all balancing decisions.
- **D-00b (SYSTEMS-FIRST, EVENTS-SECOND build order):** Build and validate the four systems' mechanics (state, math, cross-system cascades, integration with the match loop) so they **work well on their own FIRST**; *then* author the ≥150 events on top as organic, balanced, realistic consequences of those solid systems. Events are layered on working systems, never the reverse.
- **D-00c (TESTS AS NEEDED):** The systems are pure deterministic TypeScript — cover them with unit tests + the headless harness where it adds confidence (especially the net-worth ledger, the injury engine, affair-discovery risk, and the cross-system cascades) before/while hanging content on them. *(User: "Si hace falta hacer tests hazlos.")*

### Event engine — rhythm, agency & cascade
- **D-01:** **Life events fire on a coarser MONTHLY life clock** (~9–10 beats per season), anchored to the real calendar (consistent with the fixed-base world clock, D-25 from Phase 2). Football stays weekly (the matchday tap); life is monthly. NOT a per-matchday life tick.
- **D-02:** **Mixed agency:** reactive interrupt events ("this happens to you") **+** a proactive **"Life" tab** with per-system actions ("you choose to do it": party, extra training, invest, buy, date, etc.). Note the per-system nuance: **Image is reactive-only** (D-10); proactive actions concentrate in Money, Health, and Relationships.
- **D-03:** **Cross-system cascades are EXPLICIT and NARRATED step-by-step** (e.g., "Affair discovered → Reputation −15 → sponsor X terminates → −€2M"). The integration is the centerpiece; the player sees *why* their world moves (SC1).
- **D-04:** **The engine supports STATEFUL ARCS** — events can set flags/variables and schedule follow-ups, so an affair or divorce is a slow-burn multi-beat storyline, not an isolated popup. The big *chain corpus* is Phase 6; the **capability** is built here (required by SC1).
- **D-05 (USER PRINCIPLE — ORGANIC, NOT ARCADE):** Events are **state-grounded / conditioned on real entities** — a partner event only fires if you *have* a partner (and depends on that relationship's state); a sponsor event only if that sponsor exists and your reputation justifies it; an injury arises from your real physical state/load. **No context-free arcade popups.** Event *eligibility* is anchored to concrete entities and values; this drives the condition DSL (D-07) and the selection model.
- **D-06:** **Presentation = mixed by severity:** big events (affair discovery, serious injury, a huge sponsor offer) **interrupt** like a call-up (modal that must be resolved); minor events **accumulate with a badge in the "Life" tab** and are handled when the player wants.
- **D-06b:** **Anti-repetition WITHOUT hard cooldowns:** freshness comes from (a) organic state-gating + (b) **many locale-key text variants per event type** — an event = conditions + a *pool of copy variants* + effects; the engine deterministically picks a variant per firing. "Go party" can fire often yet read differently each time. *(User idea.)*

### Content authoring & condition DSL (CONTENT-01 / SC5)
- **D-07:** **Authoring = JSON in the repo + Zod schema + a `validate` command** (aligned with CLAUDE.md: no external CMS, no GUI, no extra build step). Author writes a `.json` following a schema + examples, runs validation, the event appears; CI blocks malformed content.
- **D-08:** **The DSL is a FIXED, TYPED ALLOW-LIST** of conditions and effects (NOT a free expression mini-language). Conditions e.g. `has_partner`, `stat_gte(reputation,50)`, `flag_set(x)`, `age_between`; effects e.g. `modify(stat,±)`, `set_flag`, `schedule_event`, `grant_entity`, `end_arc`. Zod-validated, deterministic, impossible to inject arbitrary logic or break a career — safe for non-engineers. *(Exact verb vocabulary + syntax → planner/researcher.)*
- **D-09:** **≥150 events distributed by MECHANIC COVERAGE, not a fixed per-system quota:** each SC mechanic (affair, divorce, scandal, beef, injury, ruin, etc.) gets its minimum viable arc; the total lands ≥150 wherever coverage requires.
- **D-09b (SC5 boundary):** Authors **compose existing allow-list verbs freely without code review**; if an event needs a brand-new condition/effect verb, an **engineer adds it to the allow-list** as a separate task. Start Phase 3 with an allow-list **rich enough to cover ALL SC mechanics**, so authors rarely need a new verb. (No "free-effect needing review" escape hatch — it would erode the SC5 guarantee.)

### Relationships & Public Image (the social pair)
- **D-10:** **Public Image is REACTIVE** — there is NO proactive "post anytime" social-media menu. Social media / press surface as **reactive event choices** (a headline/controversy arrives → *respond / ignore / apologize*), which still satisfies LIFE-IMG-03 (post/ignore/respond). **Scandals are FAME-AMPLIFIED** (LIFE-IMG-04, requirement-locked): the bigger the star, the bigger the reputation hit and the higher the sponsor-termination risk.
- **D-11:** **Reputation = a single 0–100 score** that moves with performance, scandals, sponsor presence, and (reactive) social activity, and **gates sponsorship tiers**. Legible, cascade-friendly, harness-balanceable. (Multi-faceted reputation deferred to Phase 6.)
- **D-12:** **Partners are PROCEDURAL with a small attribute set** (generated from the existing name pool under dual-name discipline). Attributes — **visible:** (1) *Affection / relationship level* (gates marriage; sets emotional hit + divorce settlement), (2) *Fame / public profile* (a famous partner amplifies media/reputation events + sponsor appeal), (3) *Spend level / lifestyle cost* (feeds the money ledger's lifestyle burn), (4) *Personality archetype* (a tag — homebody / party-lover / ambitious / jealous — that gates which organic events fire + flavors text), (5) *Wants children (yes/no)* (organically feeds children events). **Hidden:** (6) *Jealousy / suspicion* (modulates affair-discovery risk — a jealous partner catches you sooner; user idea), (7) *Loyalty / fidelity* (chance SHE has an affair or leaves — mirrors the player's own risk). Few attributes by design (LIFE-REL-01), not a 20-stat character. *(Schema keeps "partner" gender-neutral so a future creation-time orientation choice is possible — planner's call.)*
- **D-13:** **Children are mostly FLAVOR / LEGACY in v1** (minimal numeric impact). LIFE-REL-03's "impact on attributes (sleep/focus/finances)" is interpreted **light** here (e.g., a small recurring cost, occasional milestone decisions) and deepened in Phase 6.
- **D-14:** **Affair discovery = CUMULATIVE EXPOSURE RISK:** while an affair runs, each monthly beat rolls a discovery risk that rises with the player's fame + frequency/recklessness + how long it has stayed hidden + the partner's hidden *jealousy*. The player can choose to be discreet or end it to lower the risk. Discovery triggers the consequence arc (reputation, possible divorce with financial cost, press scandal). Deterministic via rng.
- **D-15:** **Beef = a STATEFUL ARC with a NAMED rival from the persistent D-31 star roster.** It arises organically (after a match against him, a press jab), surfaces as recurring media events (taunts, responses) that move reputation and can affect sponsorships, and escalates or cools based on the player's choices. Reuses the rivals already aging/transferring/retiring in the world.
- **D-16:** **Divorce = proportional asset split + alimony, scaled** by marriage length / absence of prenup, plus child support when applicable. A bad divorce is a **real risk-of-ruin path** (SC2). Includes a temporary emotional (mental/form) hit. Deterministic.
- **D-17:** **Family events** (parents aging, sibling milestones, deaths) are **light periodic decision moments** with mostly emotional + occasional financial cost (LIFE-REL-05) — not a tracked per-relative sub-system.

### Money & Health (the resource pair)
- **D-18:** **Net worth = a LEAN-but-REAL ledger:** income (wages + sponsorships + investments) minus expenses (a **per-league tax rate** — playing in England vs Spain differs; a *lifestyle burn rate*; asset upkeep; family/divorce costs), settled per month/season. Earning a lot does NOT guarantee solvency → a clear path to risk-of-ruin (SC2). Few parameters, deterministic — not an accounting sim. *(User: per-league tax.)*
- **D-19:** **Assets + investments are REAL but BOUNDED:** buy houses/cars/luxury with upkeep cost + resale value (LIFE-MONEY-02); enter risk/reward investments/businesses that can multiply OR wipe out net worth (LIFE-MONEY-04). Both are proactive "Life" tab actions. Few types, deterministic; they feed the lifestyle burn + risk-of-ruin.
- **D-20:** **Sponsorships = reputation-gated tiers that pay over time and break on reputation collapse** (LIFE-MONEY-03). Offers arrive as organic events scaled by reputation tier + performance; a scandal/reputation crash terminates active deals. This is the core of the Image→Sponsors→Money cascade (SC3).
- **D-21:** **Injuries = real temporary absence + form/fitness hit + recovery timer.** An injury removes the player from N matchdays (he doesn't play → D-19 minutes fall → form + call-ups suffer); serious injuries drop attributes temporarily and, rarely, leave a lasting effect. Injuries arise from load/age/bad luck in **both training and matches**. Integrates directly with the existing engine (squad-role minutes D-19, form, call-ups).
- **D-22 (USER IDEA — HIDDEN INJURY-PRONENESS):** Each player carries a **hidden injury-proneness attribute**, set at creation (varies per player — some are "glass," others nearly injury-free for a whole career), and **DYNAMIC**: a serious injury with bad luck can **permanently raise** proneness ("became injury-prone after that knee"). It modulates the injury-roll probability. (Mirrors the hidden partner-jealousy attribute — hidden modulators are a deliberate design motif.)
- **D-23:** **Lifestyle = compounding habits/proactive actions, but PRIMARILY an aesthetic/social sandbox, NOT an athletic min-max lever.** Diet vs partying, training intensity, sleep are "Life" tab choices. **Partying mainly drives the LIFE side**: meeting *amantes*, paparazzi photos → reputation loss, scandal risk → cascade into Image/Money. Athletic/aging-curve effects are **mild/subtle** only (no "always eat clean = strictly optimal"). Realistic & balanced (LIFE-HEALTH-02/04). *(User steer.)*
- **D-24:** **Mental health = a stress/confidence METER with SOFT effects.** It moves with the player's life (divorce, scandal, bad run lower it; success + a good relationship raise it), softly modulates form/performance, and opens events (burnout, needs rest/therapy). Closes the cascade to/from the other systems without being athletically determinant (LIFE-HEALTH-03; consistent with D-00 realism, not over-determinant).
- **D-25:** **Surgery = a DECISION with outcome variance:** on a serious injury, choose surgery (€ cost, longer recovery, better prognosis, with success/complication variance) vs conservative treatment (cheaper/faster but higher recurrence/lasting-effect risk). Connects injury ↔ money ↔ proneness and gives real agency (LIFE-HEALTH-05). Deterministic via rng.

### Phase-3 UI seam & content tone
- **D-26:** **Minimal FUNCTIONAL UI now; the polished shell is Phase 4.** Build a functional **"Life" tab** (proactive actions + visible state of the four systems) + event/cascade modals, reusing the existing primitives (Card / ListRow / Pill / Bar). Enough to play and test the slice (MVP mode = a playable slice); BitLife polish, final navigation, and accessibility are Phase 4 (UI-01/02/03).
- **D-27 (CONTENT TONE):** **Mature & tasteful, consequence-driven (not gratuitous), with SUBTLE/SUGGESTIVE sexual content permitted** (innuendo, implied — never graphic/explicit). Fits 17+ store-safe (suggestive is within Apple/Google bounds; explicit is not); no gambling (charter-locked). **Flag for the Phase-7 PLAT-05 audit:** keep the suggestive content within the 17+ line. *(User: "con cosas sexuales sutiles sugerentes.")*

### Claude's Discretion (planner / researcher to resolve)
- **CD-01:** Exact **save-schema seam** for the four systems — which fields are additive (stay v2) vs the v2→v3 migration shape (new required structures: relationships roster, money ledger, image/reputation, health/injury state, event flags/arcs store). Honor the "persistence is the single source of truth; domain types inferred FROM the Zod schema" pattern.
- **CD-02:** Exact **condition/effect verb vocabulary + JSON syntax** of the DSL (D-08), and the **content file organization** (per-system? per-arc? namespaces for locale keys), and how the `validate` command + CI enforce: Zod-valid, all referenced locale keys exist (INFRA-03), all referenced IDs exist (INFRA-04), only allow-list verbs used, real-name sweep passes.
- **CD-03:** The **event SELECTION model** at each monthly beat — how many events may fire, and how the eligible (condition-passing) pool is weighted/picked deterministically from a named rng sub-stream (must honor D-05 organic gating + D-06b text-variant selection).
- **CD-04:** Exact **formulas + weights/constants** for: net-worth ledger (tax bands per league, lifestyle burn, upkeep), market/asset/investment risk-reward, reputation movement, affair-discovery risk curve, injury-roll probability + proneness drift, lifestyle compounding, mental-meter coupling, divorce settlement. Tune the CONSTANTS against the harness; keep magnitudes realistic (D-00).
- **CD-05:** How the **monthly life clock interleaves** with the existing matchday tap + transfer/intl window interrupts (queueing/priority; football-first vs life-first when they coincide).
- **CD-06:** Whether the **headless harness gains life-system invariants** (e.g., risk-of-ruin reachable but not ubiquitous; reputation/sponsor coupling stable over 30y; injury rates plausible; no NaN/OOB on the new meters) — extend `tools/balance-sim` per D-00c.
- **CD-07:** The concrete **"Life" tab UI shape** + how life events/cascades render in modals using existing primitives (D-26) — exact layout is a planner/UI-phase call.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project plan & scope
- `.planning/ROADMAP.md` §"Phase 3: Four Life Systems — Thin Integrated Slice" — Goal, dependencies, the 5 success criteria, requirement list.
- `.planning/REQUIREMENTS.md` — Phase 3 owns LIFE-REL-01..05, LIFE-MONEY-01..05, LIFE-IMG-01..05, LIFE-HEALTH-01..05, CONTENT-01. Per-requirement acceptance text lives here. Note the "no gambling" image-system constraint and the deferral of CONTENT-02 (≥800 corpus) to Phase 6.
- `.planning/PROJECT.md` — Core value, constraints (legal real-name blocker, low-end Android target, no predatory monetization), out-of-scope table.
- `.planning/STATE.md` — Current status + locked roadmap decisions.

### Prior-phase context (decisions to honor, not re-derive)
- `.planning/phases/02-living-football-world-career-backbone/02-CONTEXT.md` — Phase-2 decisions, esp. the **Phase-3 seams it explicitly planted**: €-economy magnitudes (D-37), "request transfer" image cost (D-03), the persistent named-star roster for beef/rivalry (D-31), "form" as a rating-streak signal (no injuries yet), the per-player peak/decline curve (D-32/33) that lifestyle now modulates, and the deferred-to-Phase-3 list (injuries/health/lifestyle/money/image/relationships + the EventEngine + condition DSL).
- `.planning/phases/01-foundations-first-playable-career/01-CONTEXT.md` — Phase-1 attribute model, creation funnel, save resilience, EOS delta hook.
- `.planning/phases/01-foundations-first-playable-career/01-LEARNINGS.md` — Critical landmines: static imports bundle regardless of runtime flags (INFRA-04 resolver pattern), unit tests can pass while the live app bypasses the tested path (verify the WIRED runtime path), gitignored content breaks clean checkouts, "compute non-determinism out of both the render path and the deterministic stream".
- `.planning/phases/01-foundations-first-playable-career/01-PATTERNS.md` — Established patterns (domain types inferred FROM the persistence Zod schema; build-time resolver redirect; goal-backward verification).

### Tech stack & architecture
- `CLAUDE.md` (root) — **Content authoring decision is here:** JSON-in-repo, Zod-validated, no external CMS for v1, Ink deferred to Phase 3+ (do NOT adopt Ink now); stack guidance; the seeded-RNG / no-`Math.random()` rule; i18next `t()`-from-day-one; ID-only + dual-name + sweep; the "what NOT to use" list.
- `.planning/research/ARCHITECTURE.md` — Layered architecture, the deterministic domain core `(state, input, rng) → (state, events[])`, split-file save format.
- `.planning/research/STACK.md` — Version pinning (Zod 4.x for content/save schemas; expo-sqlite 16.x already in use for closed-season history).
- `.planning/research/FEATURES.md` — Feature taxonomy (must/should/defer) confirming the Phase-3 20% slice.
- `.planning/research/PITFALLS.md` — Pitfall 5 (save brittleness → the v2→v3 migration), Pitfall 1 (real-name leakage → procedural partner names + named rivals + sponsors follow the dual-name pattern), Pitfall 12 (scope creep → the NOT-in-this-phase list above), and content/sensitive-topic store-policy risk (→ D-27, PLAT-05).

### Existing code to extend (single source of truth = the Zod schema)
- `src/persistence/schema.ts` — `PlayerV1` (NO life-system fields yet — add them here), `SaveEnvelopeV2` payload (`player`, `world`, `careerLog`, `currentDate`), the discriminated-union migration framework (the v2→v3 seam, CD-01).
- `src/stores/careerStore.ts` — the `transferInbox` (batch) + `pendingCallup` (modal interrupt) pattern that life events generalize; the persistence breakpoints (`persistCareerNow`, D-13/D-14 debounce + backup).
- `src/stores/commands/advanceMatchday.ts` — the matchday-tap loop + EOS season-close seam where the monthly life clock interleaves (CD-05) and injuries gate availability.
- `src/domain/career/peakAge.ts` — the per-player peak/decline curve (D-32/33) that lifestyle (D-23) and aging (LIFE-HEALTH-04) modulate.
- `src/domain/economy/scales.ts` — `TIER_SCALES` (the €-economy seed) the net-worth ledger (D-18) builds on.
- `src/domain/rng/index.ts` — the named-stream RNG system; add dedicated sub-streams for the new subsystems.
- `src/content/contentProvider.ts`, `src/content/leagueProvider.ts`, `src/content/randomName.ts` — dual-name content pipeline + the name pool that procedural partners (D-12) and any named entities reuse.
- `src/i18n/locales/en/` — locale namespaces; all event text + UI strings are keys here (INFRA-03).
- `tools/balance-sim/run.ts` + `invariants.ts` — the headless harness to extend with life-system invariants (CD-06, D-00c).
- `tools/realname-sweep/sweep.ts` — the CI sweep all new content must pass.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **The interrupt-decision pattern** (`careerStore.transferInbox` + `pendingCallup`, surfaced as modals) is the direct template for life-event interrupts (D-06). The "Life" tab badge-queue is the new sibling for minor events.
- **The named-stream seeded RNG** — each new subsystem (life-roll, affair-risk, injury-roll, investment outcome, sponsor offers) takes its own named sub-stream so determinism + the golden tests stay intact (Phase-1 pattern: isolate aux/cosmetic RNG).
- **The dual-name content pipeline** (tracked stub + gitignored `*.private.json` sidecar + build-time resolver redirect) is the template for any named life-system entities (rivals reused from D-31, sponsor brands if added later).
- **`peakAge.ts` + the EOS aging delta** already model decline; lifestyle (D-23) and the injury system (D-21/D-22) plug into this seam rather than re-implementing aging.
- **`TIER_SCALES`** seeds realistic € magnitudes for the net-worth ledger (D-18) so the money system starts plausible.
- **The four UI primitives (Card/ListRow/Pill/Bar)** are sufficient to build the minimal functional "Life" tab + event modals (D-26) without new components.

### Established Patterns
- **Persistence is the single source of truth:** define every new entity (Relationship/Partner, MoneyLedger, Reputation/Image, Health/Injury, EventDef, EventFlag/Arc state, Sponsorship, Investment, Asset) as a Zod schema in `schema.ts`; the domain layer infers types FROM it.
- **Compute aux/branching randomness in the command layer from a dedicated RNG sub-stream**, write the resolved outcome into state, never sample RNG during render.
- **Goal-backward verification of the WIRED runtime path** — a green unit suite did NOT catch in Phase 1 that the live app bypassed the validated save path; verify the app-boot→tick→life-beat→save path end to end.
- **Content authored as data validated at build/CI AND load time** (INFRA-01 Zod-on-read + CONTENT-01 CI validation) — a broken event must fail the build, never reach a career.

### Integration Points
- **`PlayerV1` / `SaveEnvelopeV2` payload** gain the four systems' state + the event flag/arc store (CD-01; likely a v2→v3 migration).
- **`advanceMatchday` / the season-close seam** is where the monthly life clock ticks (CD-05) and where injuries gate the player out of matchdays (D-21 → D-19 minutes).
- **The reputation score (D-11) ↔ sponsorships (D-20) ↔ money ledger (D-18)** form the Image→Money cascade; **affairs (D-14) → scandal → reputation**; **health/mental (D-21/D-24) → form** — all routed through the explicit-cascade engine (D-03).
- **The named-star roster (D-31 from Phase 2)** is the source of beef rivals (D-15).

</code_context>

<specifics>
## Specific Ideas

- **Organic, never arcade (D-05):** events must be grounded in real entity/system state — the single most-repeated user principle this phase. The condition DSL exists to enforce it.
- **Hidden modulating attributes as a design motif:** partner *jealousy* (D-12/D-14) and player *injury-proneness* (D-22) are both hidden, both modulate a risk roll, and proneness can drift permanently after a bad injury. *(User ideas.)*
- **Lifestyle is a social/aesthetic sandbox, not an athletic min-max (D-23):** partying's main payoff/penalty lives on the LIFE side (amantes, paparazzi, scandal), with only subtle athletic effect — explicitly to avoid a "clean-living is strictly optimal" meta. *(User steer.)*
- **Per-league tax (D-18):** where you play changes your take-home — a realism touch reusing league/country data. *(User idea.)*
- **Anti-repetition via many text variants per event, not cooldowns (D-06b).** *(User idea.)*
- **Build systems first, then hang events on them (D-00b); realism over arcade (D-00); write tests where they help (D-00c).** *(User directives.)*
- **Tasteful-mature tone with subtle suggestive content (D-27), 17+ store-safe.** *(User steer.)*

</specifics>

<deferred>
## Deferred Ideas

- **Prenuptial agreement as a marriage-time strategic decision** — considered for divorce (D-16), cut from v1; possible Phase 6 depth.
- **Multi-faceted reputation** (separate fan / media / sponsor sub-scores) — considered for D-11, cut for legibility/balance; Phase 6 depth.
- **Light child-raising sim** (children grow with their own mini-state + recurring decisions) — considered for D-13, cut as scope; Phase 6 depth.
- **Fictional named sponsor brands** (dual-name + sweep) for extra color — considered for D-20, deferred from v1.
- **Premium clinic surgery upgrade** (money buys better odds) — considered for D-25, deferred.
- **Force-an-early-return injury decision** (risk a relapse to play a final) — considered for D-21, deferred (kept the model to absence + recovery timer for v1).
- **Proactive social-media posting menu** — considered for Image, cut in favor of reactive event choices (D-10).
- **Mental-health meter with strong (athletically determinant) effects** — considered for D-24, cut to keep it soft per the realism/non-determinant principle.
- **Multi-eligibility / creation-time partner orientation choice** — schema kept gender-neutral to allow it later; not built in v1 (planner's call).

The polished BitLife UI shell + accessibility (Phase 4), live match dramatization (Phase 5), retirement/post-retirement + the ≥800-event corpus (Phase 6), and ads/IAP/cloud-save/PLAT-05 audit (Phase 7) are all named later-phase scope, not dropped.

### Reviewed Todos (not folded)
None — no pending todos matched this phase (`todo.match-phase` returned 0).

</deferred>

---

*Phase: 3-four-life-systems-thin-integrated-slice*
*Context gathered: 2026-05-21*
