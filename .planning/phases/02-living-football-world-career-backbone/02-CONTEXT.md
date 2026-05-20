# Phase 2: Living Football World & Career Backbone - Context

**Gathered:** 2026-05-20
**Status:** Ready for planning

<domain>
## Phase Boundary

The football world around the player starts breathing plausibly across decades, and the on-pitch career layer gains real depth. By the end of this phase the player experiences seasonal transfer windows (offers → negotiation → contracts mediated by an agent), national-team call-ups + qualifiers + summer tournaments, a season awards engine, an aging/transferring/regenerating NPC-star ecosystem, multiple fully-modeled leagues plus a continental club competition, all enforced by the headless harness tightened to INFRA-05's hard plausibility invariants.

**What this phase delivers (from ROADMAP.md success criteria):**
1. A transfer window each season with realistic offers (form, age, contract status, club tier), mediated by an agent; accept / negotiate / reject; AI clubs can trigger release clauses.
2. National-team call-ups → qualifiers + a tournament (World Cup / Euros / Copa América) on the real biennial/quadrennial cycle.
3. Realistic end-of-season awards (Ballon d'Or, league MVPs, Golden Boot) rotating across NPC stars — no NPC monopolizes Ballon d'Or for >3 consecutive seasons over a 20-year sim.
4. Headless harness fast-forwards 30 in-game years with no player input and all INFRA-05 CI invariants pass: top-league avg age ∈ [24,30], no active players >40 (rare named exceptions), Ballon d'Or rotation plausible, league-strength ordering preserved, no implausible-minnow continental wins.
5. 5 top European leagues fully modeled (clubs, table, calendar, domestic cup) + rest-of-world leagues at lower fidelity for transfer-market depth.

**Requirements in scope:** INFRA-05, WORLD-01, WORLD-03, WORLD-04, WORLD-05, CAR-06, CAR-07, CAR-08, CAR-09.

**Carried forward from Phase 1 (locked — not re-litigated):**
- Deterministic domain core `(state, input, rng) → (state, events[])`; ALL randomness from the seeded `prando` named streams (INFRA-02). RNG resume contract locked (snapshot/fromSnapshot, draw-count fast-forward).
- Save = Zod-checksummed `SaveEnvelope` via `MmkvSaveStore`; forward-only migrations. **Phase-2 migration handoff already flagged in `schema.ts`:** a v1→v2 migration DEPRECATES `tableState` and makes `squads/calendar/table/matchHistory` required.
- ID-only content + dual-name build flag + CI real-name sweep (INFRA-04); every player-visible string through `t()` (INFRA-03). New entities (clubs, leagues, competitions, NPC stars, agents) follow the tracked-stub + gitignored `*.private.json` sidecar pattern.
- Existing single league `NL1` (Eredivisie, 18 clubs); existing contract = `{clubId, yearsRemaining, weeklyWage}` (to be extended).

**NOT in this phase (delegated, do not absorb):**
- Injuries / health / lifestyle / mental-health systems — Phase 3 (LIFE-HEALTH-*). Phase 2 "form" is a pure rating-streak signal with NO injuries.
- Aging-curve *modulation* by lifestyle (diet/training/sleep) — Phase 3 (LIFE-HEALTH-02/04). Phase 2 ships the base age curve only.
- Relationships, money/sponsorship economy, public image, the EventEngine + condition DSL — Phase 3 (LIFE-* + CONTENT-01). "Request transfer" image cost and the €-economy are *seeded* here but the systems live in Phase 3.
- Multi-slot save UI, virtualized career-history view, full BitLife UI shell, accessibility — Phase 4 (PERS-*, UI-*). The SQLite history split lands here as infrastructure, but the history *screen* is Phase 4.
- Live match-by-match dramatization + penalty shootouts for late KO rounds — Phase 5 (CAR-03/04/05). Phase 2 builds the continental + tournament brackets at AGGREGATE fidelity so Phase 5 can hang live presentation on them.
- Player retirement, post-retirement life, final summary, coaching, ≥800-event corpus — Phase 6 (POST-*, CONTENT-02). Player does NOT retire in Phase 2.
- Ads, consent, IAP, cloud save, observability, store metadata, rename-pass verification — Phase 7.

</domain>

<decisions>
## Implementation Decisions

### Transfer market & windows (CAR-06)
- **D-01:** Transfer window = **offer-inbox model**. When the market opens (summer + winter), a *batch* of offers lands in an inbox the player reviews together — a discrete "market is open" interrupt consistent with the BitLife tap rhythm and the existing season clock (not loose per-offer events, not an always-open browse screen).
- **D-02:** Offers are generated from **form (recent rating streak) + age + contract status (years remaining) + release-clause state**. Deterministic from the seeded stream so the harness reproduces them.
- **D-03:** Player can **instigate a move via "request transfer"**: it raises the probability/quality of offers in the next window, at an image/club-relationship cost (a hook into Phase 3's image system). Beyond reacting to offers, this is the only player-initiated lever in v1 (no direct "force my clause" tool).
- **D-04:** **Loans are a first-class offer type.** A loan = a one-season move to a smaller club for minutes, then return. Pairs with the squad-role/bench tension (D-19) and is the realistic path for young players without a starting spot.

### Negotiation & contracts (CAR-07)
- **D-05:** Negotiation depth = **single counter-offer**. Per offer the player can accept / reject / make ONE counter; the club responds yes or no. Deterministic and cheap to balance + harness-test (no multi-round haggle).
- **D-06:** Contract levers that are **real player decisions in v1: salary, length, release clause.** Signing bonus and performance bonuses are modeled and *displayed* on the contract but not deeply negotiated in v1.
- **D-07:** Performance bonuses (modeled, shown, paid — not negotiated) trigger on **goals/assists + titles won + milestones (e.g., Ballon d'Or)**. The contract schema must carry these clause slots even though v1 doesn't let the player haggle them.
- **D-08:** When an AI club **triggers the player's release clause**, it *unblocks* the transfer (the current club cannot veto) but the player still negotiates the personal contract and **can reject and stay**. The clause defeats the club, not the player's choice.

### Agents (CAR-08)
- **D-09:** Agent quality manifests as **better terms + more offers**: a better agent raises wage/bonus terms and attracts more interested clubs, and takes a commission. (Not "only more offers", not "unlocks tools".)

### The football world: leagues & structure (WORLD-01)
- **D-10:** **6 fully-modeled playable leagues** = the Big-5 (England, Spain, Italy, Germany, France) as the 5 "top" leagues required by WORLD-01, **plus the existing Eredivisie (NL1) retained as a playable 6th** to reuse all Phase-1 work. (Eredivisie is additive reuse, not a replacement of a Big-5 slot.)
- **D-11:** Each fully-modeled league uses its **real number of clubs (~18–20)** for authenticity (≈5–6× the current single-league squad/calendar data volume — a known cost flagged for the harness/save-size work).
- **D-12:** **One division per modeled league in v1** — each modeled league is its top flight only. NO playable second divisions; promotion/relegation is at most aggregate flavor, not a playable system (keeps data + harness bounded).
- **D-13:** Each modeled league has a **playable domestic cup** (aggregate-fidelity knockout) — a title that counts toward awards/palmarès (WORLD-01 names "domestic cup").
- **D-14:** **Rest-of-world = clubs with a tier/overall + some named stars, NO playable table/calendar.** ROW exists purely to give the transfer market and national teams realistic depth.
- **D-15:** **Continental club competition (Champions-style) modeled as a real aggregate tournament** (qualification by league finish, group stage + knockout, resolved at aggregate fidelity). This satisfies the INFRA-05 "no implausible-minnow continental win" invariant AND pre-builds the bracket structure that Phase 5 hangs live presentation on (CAR-03 R16+).

### Club strength & transfer economy (WORLD-05)
- **D-16:** Club strength = **continuous evolving "overall" (hybrid model)**: an independent rating with inertia that *mean-reverts slowly toward* its squad strength (squad is an input, not the whole value); the discrete tier (1–5) is derived from the overall. Chosen over pure squad-mean because it keeps prestige stable across a bad season, decouples club stature/budget from current squad (rich club can rebuild), damps runaway feedback loops, and is far easier to keep inside the SC4 "league-strength ordering preserved" invariant over 30 years. *(User asked why this beats squad-mean; rationale captured in DISCUSSION-LOG.md.)*
- **D-17:** **Player market value = f(OVR, age [peak curve], recent form, contract years remaining).** Clubs of an appropriate tier (±) bid according to that value. Deterministic and harness-testable.
- **D-18:** **Meritocratic mobility:** a young player at a small club CAN jump to a giant relatively early *if they perform at an elite level* — the "from nowhere to the top" power-fantasy is intentionally preserved (not a forced gradual tier-by-tier climb).
- **D-19:** **Squad role driven by OVR-relative-to-squad:** the player's OVR vs same-position teammates sets starter / rotation / benchwarmer status → drives minutes → form → call-ups. This creates the central career tension ("starter at a mid club vs benchwarmer at a giant"); loans (D-04) are the relief valve.

### National teams & tournaments (WORLD-03, CAR-09)
- **D-20:** Call-up = a **decision event** ("You've been called up!") that interrupts with context (form, manager's call) and is accepted/declined — consistent with the BitLife rhythm.
- **D-21:** **One national team, derived directly from the origin country** chosen at creation (D-02 from Phase 1). NO multi-eligibility sub-system in v1.
- **D-22:** Qualifiers + tournaments are simulated at **the same aggregate match fidelity as the league** (result + the player's stat line + a competition header). Same underlying attribute-weight tables as the league resolver.
- **D-23:** **Tournament structure = realistic group stage + knockout** with a plausible team count per competition (World Cup / Euros / Copa América), at aggregate fidelity — and this bracket is the structure Phase 5 reuses for live KO presentation.
- **D-24:** **Qualification = a group mini-league** the player's nation competes in (the player is called up to those matches) — not a pass/fail aggregate.
- **D-25:** **World clock anchored to a fixed known base year + the real tournament calendar** (tournaments fall in the summers of specific real years; World Cup every 4, Euros/Copa on their offset 4-year cycles). Deterministic and predictable for the 30-year harness.
- **D-26:** **International matches batch at calendar milestones, NOT interleaved as per-match FIFA breaks.** Qualifiers + the summer tournament resolve at specific clock points without chopping up the ~38-tap league season. The **summer tournament sits between league seasons** (the real-world summer gap).

### Awards & the named-star ecosystem (WORLD-04, WORLD-05)
- **D-27:** Awards presented via an **end-of-season "gala" card** in the existing season-summary flow, listing winners and highlighting if the player (or a close rival) won something.
- **D-28:** **All four WORLD-04 awards ship in v1:** Ballon d'Or, league MVPs, Golden Boot, and a FIFA-style national-team ranking.
- **D-29:** **Ballon d'Or is aspirational-but-real for the player:** only sustained elite seasons (goals/assists/titles) make the player genuinely competitive with NPC stars. Rare and memorable — and naturally consistent with the SC3/SC4 rotation invariant.
- **D-30:** **NPC world life surfaces as highlighted headlines:** notable moves (record transfer, legend's retirement, a young breakout) appear as headlines in the player's season summary; routine churn happens in the background. World feels alive without a noisy full news feed (full feed deferred).
- **D-31:** **Persistent named-star roster** the player can follow across years (they win awards, transfer, retire) — explicitly seeding the Phase-3 "beef"/rivalry system. The exact count is a balancing decision (see Claude's Discretion).

### Player aging (base curve — modulation deferred to Phase 3)
- **D-32:** The player **ages and declines in Phase 2** via the existing end-of-season delta (D-08 from Phase 1, which already has an age hook): youth growth, peak, then physical decline. Without this, a 40-year-old with 99 OVR would break immersion and the harness invariants. Lifestyle *modulation* of the curve stays in Phase 3.
- **D-33:** **Per-player individual peak age** (not a fixed 28–30 for everyone), derived deterministically from **position + a small seeded jitter**: keepers peak late (~31–33, slow decline), CBs/midfielders ~28–30, pace-reliant wingers/forwards peak earlier (~26–27) and decline faster as physical drops. *(User's idea.)* Bonus: the SC4 "league avg age ∈ [24,30]" invariant becomes emergent from the distribution of individual peaks rather than forced.
- **D-34:** **Player does NOT retire in Phase 2.** Heavy decline simply means worse offers / fewer call-ups. Retirement, post-retirement life, and the final summary are Phase 6 (POST-01/02).

### Persistence & save-size (D-15 from Phase 1 → SQLite split)
- **D-35:** **History granularity: the player's own matches are stored match-by-match; all other leagues store only per-season aggregates** (champion, final table, awards). Keeps the save small while preserving exactly what the player reviews.
- **D-36:** **Closed seasons flush to SQLite (append-only); the in-progress season lives in MMKV.** When a season closes, its history is written to SQLite and offloaded from the active save — the exact pattern CLAUDE.md recommends ("MMKV for the live state + indexes, SQLite for big career history"). The history *view* itself is Phase 4 (PERS-02).

### Money presentation
- **D-37:** **Realistic € magnitudes:** transfers in millions of €, wages in €/week, with credible orders of magnitude per club tier. Maximizes immersion and cleanly seeds the Phase-3 economy. (Not abstract units.)

### Headless harness (INFRA-05)
- **D-38:** The Phase-1 3 smoke invariants tighten to the **full INFRA-05 hard invariant set** (the SC4 list — these are LOCKED by the roadmap, not a design choice): no active players >40 except rare named exceptions, top-league avg age ∈ [24,30], plausible Ballon d'Or rotation (no >3 consecutive seasons for one NPC over 20y), league-strength ordering preserved, no implausible-minnow continental win. Harness must fast-forward 30 in-game years with zero player input and pass all of them in CI.

### Claude's Discretion (planner / researcher to resolve)
- **CD-01:** **Named NPC-star count + distribution.** User's explicit intent: pick whatever count makes the world realistic across a multi-decade career w.r.t. retirements, youth regens, and transfers (the ~80–150 / "3–5 per top club + internationals" from WORLD-05 is the starting hypothesis, not a hard lock). Balance it against the Ballon d'Or rotation invariant.
- **CD-02:** **Youth-regeneration ("newgen") model** — whichever is most balanced/realistic and best sustains the harness invariants (deterministic per-club/tier academy generation vs a global census-filling pool). Newgens MUST exist so the world doesn't depopulate as stars retire.
- **CD-03:** Exact **offer-generation formula + weights** (how form/age/contract/clause combine into who bids and how much).
- **CD-04:** Exact **player market-value formula + weights** (D-17) tuned to the harness invariants and the meritocratic-mobility intent (D-18).
- **CD-05:** Exact **club-overall evolution math** (D-16): inertia coefficient, mean-reversion rate toward squad strength, results/finance inputs.
- **CD-06:** Exact **per-position peak-age bands + jitter range** (D-33).
- **CD-07:** Concrete **tournament formats** — team counts, group sizes, KO rounds for World Cup / Euros / Copa América and the continental club competition (D-15/D-23).
- **CD-08:** **SQLite schema + the MMKV↔SQLite seam** (D-35/D-36), and whether the v1→v2 migration that makes world fields required (already flagged in `schema.ts`) lands as part of this work.
- **CD-09:** Whether the **6-league creation funnel** adds a "pick league → pick club" step with origin-country as the suggested default (D-39 below) is locked; the *exact* UI shape (search vs scroll for ~115 clubs) is a planner/UI-phase call.
- **CD-10:** Wage/fee **economic scales per tier** (D-37) — the actual € magnitudes.

### Creation funnel changes (extends Phase-1 D-01..D-03)
- **D-39:** With 6 playable leagues, the creation funnel gains a **"choose league → choose club" step**; the **origin country suggests the default league but does not restrict it**, preserving full agency and the sub-2-minute target.
- **D-40:** **Starting club can be any club in any modeled league** (extends Phase-1 D-03 to 6 leagues) — debut at a giant or a minnow is the player's choice; the meritocratic-mobility model (D-18) makes both viable career arcs.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project plan & scope
- `.planning/ROADMAP.md` §"Phase 2: Living Football World & Career Backbone" — Goal, dependencies, 5 success criteria (SC4 = the LOCKED INFRA-05 invariant list), requirement list.
- `.planning/REQUIREMENTS.md` — Phase 2 owns INFRA-05, WORLD-01, WORLD-03, WORLD-04, WORLD-05, CAR-06, CAR-07, CAR-08, CAR-09. Per-requirement acceptance text lives here. Note WORLD-02 (calendar) is already complete in Phase 1.
- `.planning/PROJECT.md` — Core value, constraints (legal real-name blocker, low-end Android target, no predatory monetization), out-of-scope table.
- `.planning/STATE.md` — Current status + locked roadmap decisions.

### Prior-phase context (decisions to honor, not re-derive)
- `.planning/phases/01-foundations-first-playable-career/01-CONTEXT.md` — Phase-1 decisions D-01..D-16 + CD-01..CD-09 (attribute model, NPC tier-banded generation, EOS delta hook, save resilience). D-08's age hook is the seam Phase-2 aging (D-32/D-33) plugs into.
- `.planning/phases/01-foundations-first-playable-career/01-LEARNINGS.md` — Critical: static imports bundle regardless of runtime flags (INFRA-04 resolver pattern), unit tests can pass while the live app bypasses the tested path (verify the wired path), gitignored content breaks clean checkouts across 4 resolvers, the tracked-stub + private-sidecar content pattern, "compute non-determinism out of both the render path and the deterministic stream".
- `.planning/phases/01-foundations-first-playable-career/01-PATTERNS.md` — Established code patterns (domain types inferred FROM the persistence Zod schema; build-time resolver redirect; goal-backward verification).
- `.planning/phases/01-foundations-first-playable-career/deferred-items.md` — Phase-1 deferrals (incl. the two save-path note + SQLite split for `matchHistory`).

### Tech stack & architecture
- `.planning/research/ARCHITECTURE.md` — Layered architecture, deterministic domain core `(state, input, rng) → (state, events[])`, the WorldSim shape (this phase) and split-file save format.
- `.planning/research/STACK.md` — Version pinning; **expo-sqlite 16.x** is the chosen relational store for career history (D-35/D-36).
- `.planning/research/FEATURES.md` — Feature taxonomy (must/should/defer) confirming Phase-2's slice.
- `.planning/research/PITFALLS.md` — Pitfall 4 (world-model drift → INFRA-05 invariants), Pitfall 5 (save brittleness → the v1→v2 migration), Pitfall 1 (real-name leakage → new clubs/leagues/stars follow the dual-name pattern), Pitfall 12 (scope creep → the NOT-in-this-phase list above).
- `.planning/research/SUMMARY.md` — Cross-doc synthesis + confidence ratings.
- `CLAUDE.md` (root) — Stack guidance, the explicit "MMKV for live state + indexes, SQLite for big career history" rule (D-36), version compatibility matrix, "what NOT to use".

### Existing code to extend (single source of truth = the Zod schema)
- `src/persistence/schema.ts` — Current `PlayerV1` (contract is `{clubId, yearsRemaining, weeklyWage}` — to extend per D-06/D-07), `NpcPlayerV1`, `FixtureV1`, `MatchResultV1`, `LeagueTableRowV1`, `WorldStateV1` (the `leagueId: z.literal('NL1')` and the `tableState`→required migration note are here).
- `src/domain/entities/index.ts` — Domain types inferred from the schema; live `WorldState` interface (currently single-league) to expand to multi-league.
- `src/domain/` — `time/` (calendar, leagueTable, tickMatchday, tickSeason), `match/` (oneShotResolver, poisson, playerLine), `npcs/generateClubSquad.ts`, `progression/endOfSeasonDelta.ts` (the age hook), `world/init.ts`.
- `src/content/` — `contentProvider.ts`, `leagueProvider.ts`, the `internal/` (real + `.private.json` sidecars) / `public/` dual-name structure to replicate for the new leagues/clubs/stars.
- `tools/balance-sim/` — `run.ts` (the headless CLI) + `invariants.ts` (the 3 Phase-1 smoke invariants to tighten to the INFRA-05 set per D-38).
- `tools/realname-sweep/sweep.ts` — the CI sweep new content must pass.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **The whole Phase-1 single-league engine generalizes to N leagues:** `Calendar` (double round-robin), `oneShotResolver`/`poisson` match math, `generateClubSquad` (tier-banded deterministic NPCs), `endOfSeasonDelta` (with its age hook), `leagueTable`. Phase 2 is largely "make these league-parameterized and run them for 6 leagues + ROW".
- **The Eredivisie (NL1) league data + the dual-name content pipeline** (`internal/leagues/eredivisie.real.json` + `.private.json` sidecar + `public/leagues/eredivisie.public.json`) is the template to clone for the 5 new leagues and ROW.
- **The balance-sim harness** (`tools/balance-sim/run.ts` + `invariants.ts`) already fast-forwards seasons headlessly — Phase 2 extends the invariant set and the simulated world breadth.
- **The seeded RNG named-stream system** (`rng.world`, `rng.match`, `rng.flavor`, …) — new subsystems (transfers, awards, call-ups, regens) each take a dedicated named sub-stream so they don't perturb existing deterministic streams (per the Phase-1 "isolate cosmetic/aux RNG" pattern).

### Established Patterns
- **Persistence is the single source of truth:** define every new entity (Contract extension, Agent, TransferOffer, NationalTeam, Tournament, Award, NpcStar, ClubOverall) as a Zod schema in `src/persistence/schema.ts`; the domain layer infers types FROM it, never the reverse.
- **Build-time module resolver redirect + tracked stub + gitignored `*.private.json` sidecar** for any real-name content (the 5 new leagues' real club names) — runtime flags are too late (static bundling). Must resolve on a clean GitHub checkout for tsc/eslint/jest/Metro.
- **Compute aux/cosmetic randomness in the command layer from a dedicated RNG sub-stream**, write the resolved outcome into state, never sample RNG during render.
- **Goal-backward verification of the wired runtime path** — a green unit suite did NOT catch that the live app bypassed the validated save path in Phase 1; verify the app-boot→tick→save path end to end.

### Integration Points
- **`WorldStateV1` / live `WorldState`** expand from single-league (`leagueId: 'NL1'`) to a multi-league world (6 modeled + ROW); this is the v1→v2 migration already flagged in `schema.ts` (makes `squads/calendar/table/matchHistory` required, deprecates `tableState`).
- **`PlayerV1.contract`** extends to carry length, signing bonus, release clause, and performance-clause slots (D-06/D-07).
- **`endOfSeasonDelta`'s age hook** is where the per-player peak-age curve (D-32/D-33) plugs in.
- **The MMKV save store** gains a SQLite sibling for closed-season history (D-35/D-36); the `SaveStore` interface boundary stays the seam (cloud-sync still inserts behind it in Phase 7).
- **The creation funnel** (Phase-1 D-01..D-03 screens) gains a league-selection step (D-39/D-40).
- **The season-summary flow** gains the awards "gala" card (D-27) and the world-headlines block (D-30).

</code_context>

<specifics>
## Specific Ideas

- **Offer-inbox = BitLife "decisions interrupt" rhythm** applied to the transfer window — a batch of offers arrives as a moment, reviewed together (D-01).
- **Per-player individual peak age** keyed off position archetype (GK late/slow, winger early/fast) — the user's explicit realism ask (D-33), with the league-avg-age invariant emerging from the distribution.
- **Hybrid club overall** = independent rating with inertia that mean-reverts toward squad strength — explicitly chosen over pure squad-mean for prestige stability + invariant safety (D-16). The "rich club, bad season still bids big" behavior is the litmus test.
- **"Request transfer" carries an image cost** — deliberately a hook into the Phase-3 public-image system (D-03), not a free action.
- **Continental + national tournament brackets are built at aggregate fidelity now specifically so Phase 5 can attach live presentation** to the same bracket (D-15/D-23) — design them with that handoff in mind.
- **€ figures should look real** (80M€ transfer, 150k€/week) per tier (D-37).

</specifics>

<deferred>
## Deferred Ideas

- **Injuries / health / lifestyle / mental health** — Phase 3 (LIFE-HEALTH-*). Phase-2 "form" is a rating-streak signal only, no injuries. *(User confirmed: "lesiones... no hace falta de momento".)*
- **Lifestyle modulation of the aging curve** (diet/training/sleep) — Phase 3 (LIFE-HEALTH-02/04). Phase 2 ships only the base curve.
- **Full money/sponsorship economy, public image, relationships, beef system** — Phase 3. Phase 2 only *seeds* hooks (€ magnitudes, request-transfer image cost, persistent named rivals).
- **Multi-round transfer haggling** — considered for D-05 and cut; single counter-offer in v1.
- **Direct "force my release clause" player tool** — considered for D-03 and cut; player influence is via "request transfer" only.
- **Multiple national-team eligibility / choosing nation at debut** — considered for D-21 and cut; one team from origin country in v1.
- **Per-match interleaved FIFA international breaks** — considered for D-26 and cut; batch at milestones to preserve league pacing.
- **Second divisions + playable promotion/relegation** — considered for D-12 and cut; one division per modeled league in v1.
- **Full season-by-season NPC news feed** — considered for D-30 and cut; highlighted headlines only in v1.
- **Player retirement / post-retirement life / final summary** — Phase 6 (POST-01/02). Player does not retire in Phase 2 (D-34).
- **The career-history *view*** (virtualized scroll-back) — Phase 4 (PERS-02). Phase 2 builds the SQLite *storage* (D-35/D-36), not the screen.
- **Multi-slot save UI** — Phase 4 (PERS-01).

None of the above were dropped on the floor — each maps to a named later phase.

</deferred>

---

*Phase: 2-living-football-world-career-backbone*
*Context gathered: 2026-05-20*
