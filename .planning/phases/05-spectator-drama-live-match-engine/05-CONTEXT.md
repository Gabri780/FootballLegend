# Phase 5: Spectator Drama — Live Match Engine - Context

**Gathered:** 2026-05-22
**Status:** Ready for planning

> **Discussion language:** conducted in Spanish at the user's request (Phase 2/3/4 precedent); CONTEXT.md / DISCUSSION-LOG.md written in English.

<domain>
## Phase Boundary

Late knockout matches stop being a one-line aggregate result and become a **live, second-person dramatization** centered on the player: a persistent header (scoreline · minute clock · live player rating), **8–15 dramatized key-moment beats**, an always-available **skip-to-result**, a kick-by-kick **penalty-shootout micro-mode**, and consequences that flow organically through existing systems. The presentation layer hangs off the **aggregate brackets Phase 2 already built** (D-15/D-23) — there is one match-outcome engine, not two.

**What this phase delivers (from ROADMAP.md success criteria):**
1. Reaching a Champions-style continental KO (R16+), a World Cup KO, or a Euros KO switches from aggregate sim to live presentation; the trigger ruleset is **locked, documented, and verified in tests**.
2. Live matches present a persistent header (scoreline, minute clock, live player rating that climbs/drops with contributions) + 8–15 dramatized second-person beats, with **skip-to-result always available**.
3. Penalty shootouts run as a **dedicated micro-mode** with their own slower pacing and beat templates — kick by kick.
4. ≥3 outside playtesters rate ≥3 of 5 late-KO matches as "exciting" (the documented playtest bar).
5. Aggregate-mode and live-mode outcomes share the **same underlying attribute-weight tables** and produce statistically consistent distributions over a 1k-match comparison.

**Requirements in scope:** CAR-03, CAR-04, CAR-05.

⚠️ **SCOPE AMENDMENT REQUIRED BEFORE/DURING PLANNING (see D-16):** the player's penalty kick introduces the *single in-match input of the entire game*. Three locked documents currently say the opposite and MUST be amended: `PROJECT.md` (Key Decisions "Spectator-only matches (no in-match decisions)" + Out of Scope "In-match interactive decisions"), `REQUIREMENTS.md` CAR-04 ("spectator-only, no in-match decisions") and CAR-05, and `ROADMAP.md` Phase 5 Goal ("without ever giving the player an in-match input") + SC2. This is a deliberate, bounded carve-out — not silent scope creep.

**Carried forward from Phases 1–4 (locked — not re-litigated):**
- **Deterministic domain core** `(state, input, rng) → (state, events[])`; ALL randomness from seeded `prando` **named sub-streams** seeded BY NAME (`hashSeed(`${seed}:${name}`)`) so each consumes **zero base-stream draws** and every committed golden fixture stays byte-identical (the #1 determinism trap). The live textura layer adds a **new named sub-stream** (e.g. `liveMatch`) following this rule.
- **The KO brackets already exist at aggregate fidelity.** `src/domain/competitions/tournament.ts:resolveKnockout` resolves each tie as ONE `resolveAggregateMatch` Poisson scoreline (deterministic draw tiebreak: higher overall, then id). Continental (`continental.ts`, `rng.cont`) + national tournaments (`rng.intl`) run through the SAME shared bracket helpers. Phase 2 designed these specifically for Phase 5 to hang live presentation on.
- **The "same attribute-weight tables" SC5 names are the real constants** `HOME_ADVANTAGE_GOALS / BASELINE_XG / DIFF_SCALE` in `src/domain/match/oneShotResolver.ts`, already reused by `resolveAggregateMatch`.
- **BitLife UI shell (Phase 4):** persistent-header pattern (`src/ui/shell/PersistentHeader.tsx`, D-06), blocking interrupt layer (`InterruptLayer.tsx` / `interruptState.ts`, D-08), bottom-tab nav, FlashList feed, **Reanimated only for high-value gestures measured on low-end Android** (D-07), `@expo/vector-icons` (D-09), light/dark theme, the four primitives + Button/IconButton/Screen/Text.
- **Anti-repetition pattern (Phase 3 D-06b):** an event/beat = conditions + a **pool of locale-key copy variants** + effects; the engine picks a variant deterministically. **Realism over arcade (Phase 3 D-00)** is the lens for all balancing.
- **ID-only content + dual-name build flag + CI real-name sweep (INFRA-04)** and **every player-visible string through `t()` (INFRA-03)** — beat copy is locale keys only, no real names, sweep stays green.
- **Existing player match record:** league matches produce a `PlayerLineV1` (`{minutes, goals, assists, rating}`) via `resolvePlayerLine` and persist to `SqliteHistoryStore`. Continental/national matches currently carry **team overall only — NO per-player line** (the live layer must synthesize one).
- **Player's national team is derived from origin (one team, Phase 2 D-21).** Player always plays 90' in league (no rotation, Phase 1 D-14).

**NOT in this phase (delegated, do not absorb):**
- Open-play in-match decisions of ANY kind ("dribble or pass", tactics) — permanently out of scope; the penalty-kick input (D-16) is the SOLE exception and never generalizes.
- Pre/post-match flavor mini-decisions ("press declaration", "celebration") — **explicitly rejected by the user as arcade** (D-13). Match consequences flow organically through existing systems instead.
- New life-system depth, the ≥800-event corpus, retirement/coaching — Phase 6.
- Ads / rewarded-ad gating of the opt-in live view, IAP, consent, cloud save — Phase 7 (the opt-in button D-02 is a natural rewarded-ad hook *later*, not built here).

</domain>

<decisions>
## Implementation Decisions

### Trigger ruleset (CAR-03 — must be locked + test-verified)
- **D-01 (AUTO-LIVE ON LATE KO):** The game auto-switches to live presentation when the player participates in a **continental club KO from R16 onward**, a **World Cup KO**, a **Euros KO**, **or a Copa América KO** (D-03). Skip-to-result is always available.
- **D-02 (OPT-IN ELSEWHERE):** The default for every other match stays **aggregate** (pacing intact, per PROJECT.md's locked "season-by-season default"). The matchday screen offers a **"watch live" opt-in button** on any of the player's own matches, **including league**. This honors the user's instinct without reversing the pacing decision; it is also the natural future rewarded-ad hook (Phase 7).
- **D-03 (COPA AMÉRICA INCLUDED):** Copa América KO triggers live too, so a South-American-origin player also gets live international knockouts (otherwise they never would). Same bracket structure — near-free. **This minimally extends CAR-03's literal list (WC + Euros) → fold into the documented trigger ruleset.**
- **D-04 (PLAYER-MUST-PLAY GATE):** Live mode is centered on the player; if the player's team is in a qualifying KO but the player is **not playing** (injured / not called up / unused sub), the match **resolves in aggregate** as today (with its summary line). No live presentation for a match with no protagonist.

### Drama model & SC5 consistency (CAR-04 / SC5)
- **D-05 (HYBRID MODEL):** The live match is a **presentation layer over the aggregate result**. The final scoreline comes from the **same aggregate resolver** (Poisson on overall difference with the existing constants) → **SC5 holds by construction** (identical outcome distribution, the 1k-match test passes trivially; one match-outcome engine, zero divergence/maintenance debt). A lightweight layer then **distributes goals across minutes and synthesizes non-goal beats** (chances, saves, fouls/cards, injury, substitution, tension) for texture. Rejected: a full 90-tick sim (SC5 calibration risk + second resolution path) and pure score-first scripting (least emergent).
- **D-06 (AUTO-PACED BEATS):** Beats are **auto-timed — they play themselves** like a broadcast, with a dramatic pause between them; **skip-to-result always visible**. *(Planner/UI-phase flag: timers + animation cost on low-end Android per Phase 4 D-18; ensure enough read-time for OS large-text / screen-reader from Phase 4 UI-02 — consider an accessibility-driven minimum dwell.)*
- **D-07 (SKIP = QUICK KEY-MOMENTS RECAP, NOT A HARD CUT):** Pressing skip shows a **fast recap of the key moments** (goals + the climax) and then the final scoreline — never loses the whole narrative. All consequences apply identically whether watched or skipped. *(Claude's discretion — user said "confío en tu criterio".)*

### Player framing & live rating (CAR-04 / SC2)
- **D-08 (REALISTIC, EARNED PROMINENCE):** The player is **one more member of the team**, not the forced protagonist of every beat. Framing stays **second-person / player-anchored** (a teammate's goal reads from the player's POV), but the player's **share of the action is earned** by their synthesized involvement (attributes, form, position relative to the match). A quiet game has fewer player-action beats — that's realistic, not a bug.
- **D-09 (BROAD POSITION-AWARE LIVE RATING):** The live rating starts ~6.0 and moves on **broad, position-weighted contributions**: up for goals, assists, chances created, defensive actions / saves (for GK/defenders); down for clear misses, giveaways, fouls, cards. A CB or GK sees their rating move from their own actions — not only strikers. *(Synthesized line must be written in the same `PlayerLineV1` shape that persists to `SqliteHistoryStore`, and stay statistically consistent with aggregate — SC5.)*
- **D-10 (PERSISTENT HEADER VALUES):** Header shows **scoreline (with club crest glyph) + minute clock + live player rating**, plus **competition + round (R16/QF/SF/F)** as context. ≤5 elements for low-end width (mirrors Phase 4 D-06). Player goals/assists tallies surface in the beats, not the header — keep it clean. *(Exact set is a UI-phase call — Claude's discretion.)*

### Match consequences — spectator-only, organic (CAR-04)
- **D-11 (100% SPECTATOR DURING OPEN PLAY):** Zero mini-decisions surrounding the match. The live match is **watch-only** (open play); the only input anywhere is the penalty kick (D-16).
- **D-12 (ORGANIC CONSEQUENCES VIA EXISTING SYSTEMS):** What happens on the pitch **does** matter, but through systems that already exist — an injury sustained live enters the **Phase-3 injury engine**; performance feeds **form/morale**; the press can react **afterward as a normal reactive image event** (Phase 3 D-10). Consequences are NOT bolted onto the match as flavor hooks.
- **D-13 (NO PRE/POST FLAVOR HOOKS):** The roadmap's "pre/post-match agency hooks" phrasing is **dropped** — the user judged press-declaration / celebration mini-choices as **arcade**. (Note: that phrase lives only in the roadmap *description*; CAR-03/04/05 never required it, so dropping it breaks no requirement.)

### Penalty shootout micro-mode (CAR-05)
- **D-14 (SLOW KICK-BY-KICK):** A dedicated micro-mode resolved **one kick at a time** with its own **slower pacing** and beat templates; tension comes from the paced reveal.
- **D-15 (PLAYER TAKES BY ORDER):** The player takes a kick **if their turn comes up in the order** (the shootout can end before their turn, as in reality). When the player takes one, it is a **max-tension highlighted beat** that moves their rating significantly.
- **D-16 (THE SOLE IN-MATCH INPUT — PENALTY ONLY):** On the player's **own** penalty, the player **chooses corner + power** — the **single in-match input of the entire game**. The outcome **blends the choice + the player's penalty/composure stat + the keeper's reaction** — a good choice does NOT guarantee a goal; it must be **balanced and realistic**. **Never** in open play, **never** anywhere else; the codebase must structurally prevent this from generalizing. **Requires the doc amendments listed in the domain warning above.**

### Beat copy: tone & variety (SC4) — Claude's discretion (user: "confío en tu criterio")
- **D-17 (TONE):** Second-person, concise, realistic, BitLife-punchy — **no arcade hyperbole**, but **intensity rises for the big moments** (goal, penalty, red card, injury) to clear the SC4 "exciting" bar.
- **D-18 (VARIETY):** Reuse the Phase-3 D-06b pattern: each **beat category** (player goal / teammate goal / conceded / chance missed / save / foul-card / injury / substitution / tension beat / final whistle) = a **pool of locale-key copy variants**, picked deterministically. All via `t()` (INFRA-03); zero real names (INFRA-04).

### Claude's Discretion (planner / researcher to resolve)
- **CD-01:** The exact **goal-distribution-over-minutes** rule and the **non-goal beat synthesis** model (how chances/saves/cards/tension are generated from the aggregate result + the new `liveMatch` sub-stream) so totals never contradict the scoreline and the 8–15 beat count is reliably hit.
- **CD-02:** How the **player's individual live line is synthesized** for continental/national matches (which carry only team overall today), driven by the player's attributes/form/position, written as `PlayerLineV1`, and reconciled with the aggregate path so SC5's per-player distribution stays consistent.
- **CD-03:** The **penalty-resolution math** (D-16): how chosen corner + power combine with penalty/composure vs the keeper into a balanced make/miss probability; and the NPC-kick model.
- **CD-04:** The **live-match screen architecture** — whether it mounts via the Phase-4 interrupt layer (D-08) or as a dedicated route; how skip (D-07), the persistent header (D-10), and auto-pacing (D-06) compose with Reanimated within the low-end perf budget.
- **CD-05:** The **opt-in "watch live" entry point** (D-02) placement on the matchday screen and how it flags the resolver to render live without altering the outcome.
- **CD-06:** The **structural guard** that keeps D-16 the only in-match input (e.g., the live engine exposes no choice surface except the penalty path).
- **CD-07:** The **SC5 1k-match comparison harness** — extend `tools/balance-sim` to assert live-mode and aggregate-mode outcome distributions match within tolerance.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project plan & scope
- `.planning/ROADMAP.md` §"Phase 5: Spectator Drama — Live Match Engine" — Goal, depends-on Phase 4, the 5 success criteria, requirement list. **Goal line + SC2 require amendment per D-16.**
- `.planning/REQUIREMENTS.md` — Phase 5 owns **CAR-03, CAR-04, CAR-05**; per-requirement acceptance text lives here. **CAR-04 ("spectator-only, no in-match decisions") and CAR-05 require amendment per D-16; CAR-03's trigger list extends with Copa per D-03.**
- `.planning/PROJECT.md` — Core value, constraints, Out-of-Scope table, and Key Decisions. **Key Decisions "Spectator-only matches (no in-match decisions)" + Out-of-Scope "In-match interactive decisions" require amendment per D-16. Also the locked "Season-by-season default with match-by-match in late tournament knockouts" pacing decision (anchors D-01/D-02).**
- `.planning/STATE.md` — Current status + deferred-items log (low-end Android device D-18, EAS iOS).

### Prior-phase context (decisions to honor, not re-derive)
- `.planning/phases/02-living-football-world-career-backbone/02-CONTEXT.md` — D-15/D-23: continental + tournament brackets built at aggregate fidelity **specifically so Phase 5 hangs live presentation on the same bracket**; D-22 "same attribute-weight tables as the league resolver"; D-21 one national team from origin; the tournament formats (CD-07 there).
- `.planning/phases/03-four-life-systems-thin-integrated-slice/03-CONTEXT.md` — D-00 realism-over-arcade lens; D-06b anti-repetition via locale-key variant pools (drives D-18); D-10 reactive image events (the organic post-match press reaction, D-12); the injury engine that a live injury feeds (D-12).
- `.planning/phases/04-persistence-hardening-bitlife-ui-shell/04-CONTEXT.md` — D-06 persistent header pattern (drives D-10); D-07 selective Reanimated on the low-end target; D-08 blocking interrupt layer; D-18 emulator-proxy perf bar (live-match perf must respect it).
- `.planning/phases/01-foundations-first-playable-career/01-LEARNINGS.md` — Determinism traps (named sub-streams consume zero base draws; flavor split from match so cosmetics never perturb SC5 outcomes); unit tests can pass while the live app bypasses the tested path (verify the WIRED live-match path).

### Tech stack & architecture
- `CLAUDE.md` (root) — Match-engine guidance ("discrete-event simulation… output a timeline of events; the UI replays it as a text feed"), seeded-PRNG mandate, FlashList / Reanimated 4 / low-end-Android imperative, i18next `t()` discipline.
- `.planning/research/ARCHITECTURE.md` — Deterministic domain core, the WorldSim shape.
- `.planning/research/STACK.md` — Version pins (Reanimated 4.x, FlashList 2.x).
- `.planning/research/PITFALLS.md` — Pitfall 1 (determinism / real-name leakage), Pitfall 8 (low-end Android perf — bounds D-06 auto-pacing + animation).

### Existing code to extend (single source of truth = the Zod schema)
- `src/domain/competitions/tournament.ts` — the ONE shared bracket impl (`resolveAggregateMatch` / `buildGroups` / `resolveKnockout` / `resolveTournament`) + `FORMATS`; the live layer wraps a KO tie's resolution, never replaces it.
- `src/domain/competitions/continental.ts` — continental KO entry (`resolveContinental`, `rng.cont`); the club-KO trigger path (D-01).
- `src/domain/match/oneShotResolver.ts` — `HOME_ADVANTAGE_GOALS / BASELINE_XG / DIFF_SCALE` (the SC5 attribute-weight tables) + `resolveMatch`.
- `src/domain/match/playerLine.ts` — `resolvePlayerLine` / `PlayerLine` shape; the synthesized live line (D-09 / CD-02) must match it.
- `src/domain/match/poisson.ts` — `samplePoissonInt` (`rng.match`).
- `src/domain/time/tickSeason.ts` — where continental (`rng.cont`) + intl tournaments resolve at season boundary; the live trigger hooks in here / in the season-advance flow.
- `src/domain/rng/index.ts` — the named sub-stream registry (`PHASE2_SUBSTREAMS` / `PHASE3_SUBSTREAMS`); add the Phase-5 `liveMatch` stream here following the seed-by-name / zero-base-draw rule.
- `src/persistence/schema.ts` — `PlayerLineV1` (L265), `BracketTieV2`/`BracketRoundV2`/`TournamentV2` (L397+); any new live-match persisted shape + the migration seam land here.
- `src/stores/commands/advanceMatchday.ts` + `intlWindow.ts` — the advance flow that surfaces matches; the live trigger (D-01) + opt-in (D-02) wire through here.
- `src/ui/screens/career/matchday.tsx` + `tournament-summary.tsx` — the matchday surface (opt-in button D-02) and tournament view; the live-match screen is new, composed from the primitives.
- `src/ui/shell/PersistentHeader.tsx` / `InterruptLayer.tsx` / `interruptState.ts` — the header pattern (D-10) and interrupt layer (CD-04) the live screen builds on.
- `src/i18n/locales/en/` (`flavor.json`, `ui.json`, `events.json`) — beat copy + header labels are locale keys here (INFRA-03 / D-18).
- `tools/balance-sim/run.ts` + `invariants.ts` — extend for the SC5 1k-match aggregate-vs-live comparison (CD-07).
- `tools/realname-sweep/sweep.ts` — beat copy must keep the sweep green (INFRA-04).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **The shared bracket resolver** (`tournament.ts`) already produces the deterministic KO scoreline the live layer dramatizes — Phase 5 is presentation + a thin textura layer, not a new match engine (D-05).
- **The aggregate constants** (`oneShotResolver.ts`) ARE the SC5 "same attribute tables" — reuse verbatim; nothing new to define for the outcome.
- **`resolvePlayerLine` + `PlayerLineV1`** define the player stat-line shape the synthesized live line must emit (D-09 / CD-02).
- **Phase-4 shell** (`PersistentHeader`, `InterruptLayer`, primitives, Reanimated policy) supplies the header (D-10) and screen scaffolding (CD-04) without inventing a new design language.
- **Phase-3 variant-pool pattern + `t()` discipline** is the ready-made model for beat-copy variety (D-18).
- **`tools/balance-sim`** already fast-forwards seasons headlessly — extend it for the SC5 comparison (CD-07).

### Established Patterns
- **One match-outcome engine, two presentations.** The live mode must NEVER fork the scoreline math; it reads the aggregate result and adds texture (D-05). This is the explicit Phase-2 handoff (D-15/D-23).
- **Named sub-streams seeded by name consume zero base-stream draws** → golden fixtures stay byte-identical. The new `liveMatch` texture stream follows this so cosmetics never perturb SC5 outcomes (mirrors the `flavor`-vs-`match` split).
- **Persistence is the single source of truth;** any new persisted live-match shape starts in `schema.ts`.
- **Goal-backward verification of the WIRED path** — verify the live trigger fires in the running app (advance → KO detected → live screen → outcome persisted), not only in unit tests.

### Integration Points
- **`tickSeason.ts` / `advanceMatchday.ts`** detect a qualifying KO (D-01) or the opt-in flag (D-02) and route to the live presentation while still calling the aggregate resolver for the outcome.
- **`continental.ts` / intl tournament resolution** are the trigger sources (player's club KO / national KO incl. Copa, D-03), gated by the player-must-play check (D-04).
- **The synthesized player line** writes into the same history path league matches use (`SqliteHistoryStore` via `PlayerLineV1`).
- **The live-match screen** mounts via the interrupt layer or a dedicated route (CD-04) and composes the persistent header (D-10).
- **`tools/balance-sim`** gains the aggregate-vs-live distribution assertion (CD-07).

</code_context>

<specifics>
## Specific Ideas

- **Opt-in "watch any match live", default aggregate (D-02)** — the user's own addition: the player chooses to watch any match (incl. league) live without reversing the season-by-season pacing decision; flagged as a natural Phase-7 rewarded-ad hook.
- **"The player is one more in the team" (D-08)** — the user's explicit realism principle: if the player has no chances and a teammate does, the beats show that. Prominence is earned, never forced.
- **No pre/post flavor hooks — "me parece muy arcade" (D-13)** — the user rejected press-declaration / celebration mini-decisions outright; consequences must be organic (D-12).
- **Penalty input as the one exception — "el jugador elige por dónde tirar y potencia… que sea balanceado y realista" (D-16)** — the user wants to pick corner + power on their own penalty, accepted as the sole in-match input, explicitly conditioned on realistic balance (choice ≠ guaranteed goal).
- **Copa América included (D-03)** — so a South-American player isn't excluded from live international knockouts.

</specifics>

<deferred>
## Deferred Ideas

- **Rewarded-ad gating of the opt-in live view (D-02)** — Phase 7 monetization; the opt-in button is built spectator-clean now, ad-gating layers later.
- **Full 90-tick emergent match simulation** — considered for the drama model (D-05) and cut in favor of the hybrid (SC5 risk + second resolution path); could be revisited post-v1 if pure emergence becomes a product pillar.
- **Auto-with-tap-to-accelerate beat pacing** — considered for D-06 and cut in favor of pure auto-timed.
- **Live mode for matches the player isn't in (spectator from the bench)** — considered for D-04 and cut; no protagonist → aggregate.
- **Generalizing in-match input beyond penalties** — explicitly forbidden (D-16); never an open-play decision.

### Reviewed Todos (not folded)
None — `todo.match-phase` returned 0 matches for Phase 5.

</deferred>

---

*Phase: 5-spectator-drama-live-match-engine*
*Context gathered: 2026-05-22*
