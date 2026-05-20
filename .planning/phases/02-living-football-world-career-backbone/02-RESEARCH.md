# Phase 2: Living Football World & Career Backbone - Research

**Researched:** 2026-05-20
**Domain:** Deterministic client-side football world simulation (transfers, contracts, agents, awards, national teams, multi-league WorldSim) + persistence split (MMKV/SQLite) + INFRA-05 harness invariants
**Confidence:** HIGH (architecture, RNG, persistence, harness, leagues — all extend verified Phase-1 code). MEDIUM (the CD-01..CD-10 numeric formulae — these are *starter constants* the harness must tune, exactly like Phase-1's `oneShotResolver` constants).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Transfer market & windows (CAR-06)**
- **D-01:** Transfer window = offer-inbox model. Market opens (summer + winter); a *batch* of offers lands in an inbox reviewed together — a discrete "market is open" interrupt on the existing season clock. Not loose per-offer events, not an always-open browse screen.
- **D-02:** Offers generated from form (recent rating streak) + age + contract status (years remaining) + release-clause state. Deterministic from the seeded stream so the harness reproduces them.
- **D-03:** Player can instigate a move via "request transfer": raises probability/quality of offers next window, at an image/club-relationship cost (a hook into Phase-3 image). This is the ONLY player-initiated lever in v1 (no direct "force my clause" tool).
- **D-04:** Loans are a first-class offer type. A loan = a one-season move to a smaller club for minutes, then return. Pairs with squad-role/bench tension (D-19).

**Negotiation & contracts (CAR-07)**
- **D-05:** Negotiation depth = single counter-offer. Per offer: accept / reject / make ONE counter; club responds yes or no. No multi-round haggle.
- **D-06:** Real player-negotiated levers in v1: salary, length, release clause. Signing bonus + performance bonuses modeled and displayed but not deeply negotiated.
- **D-07:** Performance bonuses (modeled, shown, paid — not negotiated) trigger on goals/assists + titles won + milestones (e.g., Ballon d'Or). Contract schema MUST carry these clause slots.
- **D-08:** When an AI club triggers the player's release clause it *unblocks* the transfer (current club can't veto) but the player still negotiates the personal contract and CAN reject and stay. Clause defeats the club, not the player's choice.

**Agents (CAR-08)**
- **D-09:** Agent quality manifests as better terms + more offers (raises wage/bonus terms, attracts more interested clubs, takes a commission). Not "only more offers", not "unlocks tools".

**Leagues & structure (WORLD-01)**
- **D-10:** 6 fully-modeled playable leagues = Big-5 (England, Spain, Italy, Germany, France) + the existing Eredivisie (NL1) retained as a playable 6th to reuse all Phase-1 work. Eredivisie is additive, not a Big-5 replacement.
- **D-11:** Each fully-modeled league uses its real number of clubs (~18–20) for authenticity (≈5–6× the current single-league data volume — flagged for harness/save-size work).
- **D-12:** One division per modeled league in v1 (top flight only). NO playable second divisions; promotion/relegation is at most aggregate flavor.
- **D-13:** Each modeled league has a playable domestic cup (aggregate-fidelity knockout) — a title that counts toward awards/palmarès.
- **D-14:** Rest-of-world = clubs with a tier/overall + some named stars, NO playable table/calendar. ROW exists purely for transfer-market + national-team depth.
- **D-15:** Continental club competition (Champions-style) modeled as a real aggregate tournament (qualification by league finish, group stage + knockout). Satisfies the INFRA-05 "no implausible-minnow continental win" invariant AND pre-builds the bracket Phase 5 hangs live presentation on.

**Club strength & transfer economy (WORLD-05)**
- **D-16:** Club strength = continuous evolving "overall" (hybrid model): an independent rating with inertia that mean-reverts slowly toward squad strength (squad is an input, not the whole value); discrete tier (1–5) derived from the overall. Chosen over pure squad-mean for prestige stability, decoupling stature/budget from current squad, damping runaway feedback, and invariant safety.
- **D-17:** Player market value = f(OVR, age [peak curve], recent form, contract years remaining). Clubs of appropriate tier (±) bid according to that value.
- **D-18:** Meritocratic mobility: a young player at a small club CAN jump to a giant relatively early IF they perform at an elite level — the "from nowhere to the top" power-fantasy is preserved (not a forced tier-by-tier climb).
- **D-19:** Squad role driven by OVR-relative-to-squad: player's OVR vs same-position teammates sets starter / rotation / benchwarmer → drives minutes → form → call-ups. Central career tension; loans (D-04) are the relief valve.

**National teams & tournaments (WORLD-03, CAR-09)**
- **D-20:** Call-up = a decision event ("You've been called up!") that interrupts with context (form, manager's call); accepted/declined.
- **D-21:** One national team, derived directly from the origin country chosen at creation. NO multi-eligibility sub-system in v1.
- **D-22:** Qualifiers + tournaments simulated at the same aggregate match fidelity as the league (result + the player's stat line + a competition header). Same underlying attribute-weight tables as the league resolver.
- **D-23:** Tournament structure = realistic group stage + knockout with a plausible team count per competition (World Cup / Euros / Copa América), at aggregate fidelity — and this bracket is the structure Phase 5 reuses for live KO presentation.
- **D-24:** Qualification = a group mini-league the player's nation competes in (the player is called up to those matches) — not a pass/fail aggregate.
- **D-25:** World clock anchored to a fixed known base year + the real tournament calendar (tournaments fall in summers of specific real years; World Cup every 4, Euros/Copa on their offset 4-year cycles). Deterministic and predictable for the 30-year harness.
- **D-26:** International matches batch at calendar milestones, NOT interleaved as per-match FIFA breaks. Qualifiers + summer tournament resolve at specific clock points without chopping up the ~38-tap league season. Summer tournament sits between league seasons.

**Awards & named-star ecosystem (WORLD-04, WORLD-05)**
- **D-27:** Awards presented via an end-of-season "gala" card in the existing season-summary flow, listing winners and highlighting if the player (or a close rival) won something.
- **D-28:** All four WORLD-04 awards ship in v1: Ballon d'Or, league MVPs, Golden Boot, FIFA-style national-team ranking.
- **D-29:** Ballon d'Or is aspirational-but-real for the player: only sustained elite seasons make the player genuinely competitive with NPC stars. Rare and memorable — consistent with the SC3/SC4 rotation invariant.
- **D-30:** NPC world life surfaces as highlighted headlines: notable moves (record transfer, legend's retirement, young breakout) appear in the player's season summary; routine churn happens in the background. Full news feed deferred.
- **D-31:** Persistent named-star roster the player follows across years (win awards, transfer, retire) — explicitly seeding the Phase-3 "beef"/rivalry system. Exact count is a balancing decision (CD-01).

**Player aging (base curve — modulation deferred to Phase 3)**
- **D-32:** Player ages and declines in Phase 2 via the existing end-of-season delta (Phase-1 D-08 age hook): youth growth, peak, decline. Lifestyle modulation stays in Phase 3.
- **D-33:** Per-player individual peak age (not a fixed 28–30 for everyone), derived deterministically from position + a small seeded jitter: GK peak late (~31–33, slow decline), CB/MID ~28–30, pace-reliant wingers/forwards ~26–27 and decline faster. The SC4 "league avg age ∈ [24,30]" invariant becomes emergent from the distribution.
- **D-34:** Player does NOT retire in Phase 2. Heavy decline = worse offers / fewer call-ups. Retirement is Phase 6.

**Persistence & save-size**
- **D-35:** History granularity: player's own matches stored match-by-match; all other leagues store only per-season aggregates (champion, final table, awards).
- **D-36:** Closed seasons flush to SQLite (append-only); in-progress season lives in MMKV. History *view* itself is Phase 4.

**Money presentation**
- **D-37:** Realistic € magnitudes: transfers in millions of €, wages in €/week, credible orders of magnitude per club tier. Not abstract units.

**Headless harness (INFRA-05)**
- **D-38:** Phase-1 3 smoke invariants tighten to the full INFRA-05 hard invariant set (the SC4 list — LOCKED by the roadmap): no active players >40 except rare named exceptions, top-league avg age ∈ [24,30], plausible Ballon d'Or rotation (no >3 consecutive seasons for one NPC over 20y), league-strength ordering preserved, no implausible-minnow continental win. Harness fast-forwards 30 in-game years with zero player input and passes all in CI.

**Creation funnel changes**
- **D-39:** With 6 playable leagues, the creation funnel gains a "choose league → choose club" step; origin country *suggests* the default league but does NOT restrict it. Preserve the sub-2-minute target.
- **D-40:** Starting club can be any club in any modeled league (extends Phase-1 D-03 to 6 leagues).

### Claude's Discretion
CD-01 (NPC-star count + distribution), CD-02 (newgen model), CD-03 (offer-generation formula + weights), CD-04 (market-value formula + weights), CD-05 (club-overall evolution math), CD-06 (per-position peak-age bands + jitter), CD-07 (tournament formats), CD-08 (SQLite schema + MMKV↔SQLite seam + whether v1→v2 migration lands here), CD-09 (6-league creation funnel shape), CD-10 (€-economy scales per tier). **All resolved with concrete recommendations in the body below.**

### Deferred Ideas (OUT OF SCOPE)
Injuries/health/lifestyle/mental-health (Phase 3); aging-curve modulation by lifestyle (Phase 3); full money/sponsorship/image/relationships/beef systems (Phase 3 — Phase 2 only *seeds* hooks); EventEngine + condition DSL (Phase 3); multi-round transfer haggling (cut); direct "force my release clause" tool (cut); multi-national-eligibility (cut); per-match interleaved FIFA breaks (cut); second divisions + playable promotion/relegation (cut); full season-by-season NPC news feed (cut — headlines only); player retirement / post-retirement / final summary (Phase 6); career-history *view* (Phase 4 — Phase 2 builds storage only); multi-slot save UI (Phase 4); live match-by-match dramatization + penalty shootouts (Phase 5); ads/consent/IAP/cloud-save/observability/store metadata/rename-pass verification (Phase 7).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (REQUIREMENTS.md acceptance) | Research Support |
|----|-----------------------------------------|------------------|
| **INFRA-05** | Headless multi-decade harness in CI with hard invariants (no players >40 active, top-league avg age ∈ [24,30], plausible Ballon d'Or rotation, league-strength ordering preserved, no minnow-wins-continental) | §"Validation Architecture" (full invariant set + fast-30y design), §"Don't Hand-Roll" (extend `tools/balance-sim`), §Pattern "Multi-world tick" |
| **WORLD-01** | 5 top European leagues fully modeled (clubs, table, calendar, domestic cup) + ROW at lower fidelity | §"League generalization" (CD-09/CD-10), §"Dual-name content cloning", §Pattern "League-parameterized engine" |
| **WORLD-03** | National team system: World Cup, Euros, Copa América with realistic qualification + tournament structure | §"Tournament formats" (CD-07), §"World-clock anchoring" (D-25/D-26) |
| **WORLD-04** | Awards/rankings engine: Ballon d'Or, league MVPs, Golden Boot, FIFA-style national-team ranking, each season | §"Awards engine + rotation invariant" (CD-01) |
| **WORLD-05** | WorldSim hybrid: every club has evolving "overall" that ages plausibly; ~80–150 named stars age/transfer/win-awards/retire; satisfies INFRA-05 | §"Club-overall evolution" (CD-05), §"Named-star ecosystem + newgens" (CD-01/CD-02), §"Peak-age bands" (CD-06) |
| **CAR-06** | Transfer market: realistic offers from form/age/contract/tier; accept/negotiate/reject | §"Transfer offer generation" (CD-03), §"Market value" (CD-04) |
| **CAR-07** | Contracts: salary, length, signing bonus, release clause, performance clauses; expiry triggers EOS decision flow | §"Contract schema extension" (D-06/D-07) |
| **CAR-08** | Agent system mediates transfers; agent quality affects offer quality | §"Agent model" (D-09) |
| **CAR-09** | National team call-up logic responds to form, manager preferences, competition windows | §"Call-up logic" (D-20/D-24) |
</phase_requirements>

## Summary

Phase 2 is overwhelmingly a **generalization-and-extension** phase, not a greenfield one. Phase 1 already built — and golden-tested for byte-identical determinism — every primitive Phase 2 needs: a double-round-robin `Calendar`, a Poisson-based `oneShotResolver` + `playerLine`, tier-banded `generateClubSquad`, an age-curve `endOfSeasonDelta` with an explicit hook, a `leagueTable` reducer, a seeded `Rng` with named sub-streams + a locked snapshot/resume contract, the dual-name content pipeline (tracked stub + gitignored `*.private.json` sidecar + Metro/jest resolver redirect), the `SaveEnvelope` Zod schema as the single source of truth, and a headless `tools/balance-sim` harness that already fast-forwards 30 seasons in CI. The schema *already flags* the exact v1→v2 migration this phase needs. The dominant engineering task is to make these league-parameterized, run them across 6 leagues + ROW + a continental cup + national-team competitions, add the transfer/contract/agent/awards/newgen subsystems on top, and tighten the harness invariants — all while preserving the determinism contract and the no-real-names build discipline.

The single highest-risk surface is **determinism + RNG stream allocation**. Phase 1's hard-won lesson (prando sub-streams collapse to ~0.5 if seeded from a raw float; flavor must be split from match so cosmetic variation never perturbs outcomes) means every new subsystem (transfers, negotiation, awards, call-ups, regens, club-overall evolution) must consume from a *dedicated, deterministically-derived* named sub-stream, and the order of draws must be load-bearing and stable. The second-highest risk is **save-size + the MMKV↔SQLite seam**: one full Phase-1 season already weighs ~413 KB dominated by `matchHistory`; ×6 leagues + 30 years would explode MMKV. The split is mandatory, and — critically — `expo-sqlite` is a native RN module that **cannot run in the pure-Node harness** (`tools/balance-sim` runs via `tsx`), so SQLite must sit behind a port/adapter so the domain core stays SQLite-free and the harness keeps running in Node.

**Primary recommendation:** Treat Phase 2 as five thin vertical slices stacked on a generalized N-league core (multi-league world → transfers/contracts/agents → national teams/tournaments → awards/named-star-ecosystem/newgens → persistence-split + harness-tightening), each adding its own named RNG sub-stream and its own Zod schema fields, with the v1→v2 migration landing as a foundational early slice. Use the CD-01..CD-10 numbers below as *starter constants tuned by the harness*, exactly as Phase 1 did with the match-math constants — tune the constants, never the algorithm.

## Architectural Responsibility Map

This is a 100% client-side, single-player game with NO server and NO ML/LLM. The "tiers" here are the project's own layered architecture (ARCHITECTURE.md §1), not network tiers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Transfer offer generation (CAR-06) | Domain (pure, `src/domain/career/`) | — | Deterministic `(state, rng.transfer) → offers[]`; no I/O. Mirrors `oneShotResolver`. |
| Negotiation / single counter (CAR-07) | Domain (pure) | Application (command layer routes accept/counter/reject) | Pure resolution; the *choice* arrives via a command, like Phase-1's `advanceMatchday`. |
| Agent quality modifier (CAR-08) | Domain (pure) | — | A scalar applied inside offer generation; persisted on the Player. |
| National-team call-up logic (CAR-09) | Domain (pure) | Application (decision-event interrupt) | Form/window-driven selection; the accept/decline is a command (D-20). |
| Tournament/continental brackets (WORLD-03, D-15) | Domain (pure) | — | Aggregate-fidelity bracket resolution reusing the league resolver; pre-built for Phase-5 live presentation. |
| Awards engine (WORLD-04) | Domain (pure) | — | Deterministic scoring over season stats + a recency-penalty rotation rule. |
| Club-overall evolution (WORLD-05, D-16) | Domain (pure) | — | Per-season inertia + mean-reversion math; consumes `rng.world`-derived sub-stream. |
| Named-star ecosystem + newgens (WORLD-05) | Domain (pure) | Content (`src/content/` named-star seed data, dual-name) | Generation + aging are pure; the *seed* roster is dual-name content. |
| Multi-league world structure (WORLD-01) | Content (`src/content/leagues/`) + Domain (`world/init`) | — | League metadata is dual-name JSON; `createWorld` consumes it. |
| Persistence split MMKV↔SQLite (D-35/D-36) | Persistence (`src/persistence/`) | Application (flush on season close) | SQLite native module behind the `SaveStore`-style port; domain never touches it. |
| Harness invariants (INFRA-05) | Tooling (`tools/balance-sim/`) | Domain (read-only) | Pure-Node CLI imports only `src/domain/`; SQLite-free. |
| Creation-funnel league step (D-39/D-40) | UI (`app/`) + Application (careerStore draft) | — | UI shape is a Phase-4-adjacent call (CD-09); the data (league→club list) is content. |

## Standard Stack

This phase adds **exactly one new runtime dependency** to the already-locked Phase-1 stack. Everything else is pure-TypeScript domain code on existing libraries.

### Core (already installed — Phase 1)

| Library | Version (installed) | Purpose in Phase 2 |
|---------|---------------------|--------------------|
| `prando` | `^6.0.1` | Seeded PRNG; new named sub-streams for transfers/awards/etc. derived per the locked resume contract. `[VERIFIED: package.json]` |
| `zod` | `^4.4.3` | Schema for new entities (Contract extension, Agent, TransferOffer, NationalTeam, Tournament, Award, NpcStar, ClubOverall) + the v1→v2 migration. `[VERIFIED: package.json]` |
| `react-native-mmkv` | `^4.3.1` (Nitro) | Live in-progress-season state + indexes/pointers (D-36). `[VERIFIED: package.json]` |
| `date-fns` | `^4.2.1` | World-clock / tournament-calendar math (D-25). `[VERIFIED: package.json]` |
| `zustand` | `^5.0.13` | careerStore/worldStore application state. `[VERIFIED: package.json]` |
| `tsx` | `^4.22.3` (dev) | Runs the pure-Node harness (`node --import tsx tools/balance-sim/run.ts`). `[VERIFIED: package.json]` |

### Supporting (new — add this phase)

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `expo-sqlite` | `~55.0.16` | Closed-season append-only career history (D-35/D-36). Native RN module, JSI-based, bundled-with-SDK-55 line. `[VERIFIED: npm registry]` — official Expo package, `latest=55.0.16`, no postinstall script. | Behind a `HistoryStore` port; called by the application layer on season close. NEVER imported by `src/domain/` or `tools/balance-sim/`. |
| `better-sqlite3` *(dev/test only — optional)* | latest | Headless SQLite for jest tests of the SQLite history adapter, since `expo-sqlite` cannot run in Node. `[ASSUMED]` — verify on npm before adding; only needed if the planner wants real-SQL adapter tests rather than a mock. | Optional. Alternative: `expo-sqlite-mock` jest setup, or simply unit-test the adapter against an in-memory interface and rely on on-device verification (Phase-1 precedent). |

**Install:**
```bash
npx expo install expo-sqlite
# Optional, dev-only, ONLY if real-SQL adapter tests are wanted (verify on npm first):
# npm install --save-dev better-sqlite3 @types/better-sqlite3
```

**Version verification (run before locking the plan):**
```bash
npm view expo-sqlite version          # confirmed 55.0.16 on 2026-05-20
npm view expo-sqlite scripts.postinstall   # confirmed empty (no postinstall) on 2026-05-20
```

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `expo-sqlite` | `op-sqlite` | Faster, but adds a non-Expo native dep + config-plugin work; STACK.md and CLAUDE.md both lock `expo-sqlite` as the chosen relational store. Do not deviate without a written tradeoff. |
| SQLite split now | Keep everything in MMKV | Breaks at ~6× data × 30 years (Phase-1 single season already 413 KB). D-36 locks the split. |
| `better-sqlite3` for tests | `expo-sqlite-mock` jest setup | Either works; `better-sqlite3` gives real SQL semantics in Node, the mock gives zero-native-dep tests. Defer to planner; both are dev-only. |

## Package Legitimacy Audit

> slopcheck was not installed in this research session. Per protocol, packages are tagged below with explicit provenance. The single production package (`expo-sqlite`) is a first-party Expo module verified directly against the npm registry and official Expo docs — it does not require a `checkpoint:human-verify` gate. The optional dev-only `better-sqlite3` is `[ASSUMED]` and the planner MUST gate it behind `checkpoint:human-verify` if adopted.

| Package | Registry | Age/Status | Source Repo | Verification | Disposition |
|---------|----------|-----------|-------------|--------------|-------------|
| `expo-sqlite` | npm | `latest=55.0.16`, first-party Expo, bundled with SDK 55 | github.com/expo/expo | `npm view` ✓, no postinstall ✓, official docs ✓ | Approved — `[VERIFIED: npm registry]` |
| `better-sqlite3` | npm | mature, widely used; NOT verified this session | github.com/WiseLibs/better-sqlite3 | not run | `[ASSUMED]` — planner adds `checkpoint:human-verify` before install (dev-only, optional) |

**Packages removed due to slopcheck [SLOP] verdict:** none.
**Packages flagged as suspicious [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram (Phase-2 data flow)

```
                         CREATION FUNNEL (D-39/D-40)
  origin country ──suggests default──> [pick league] ──> [pick club] ──> Player draft
                                                                              │
                                                                              ▼
  ┌──────────────────────── DOMAIN CORE (pure, src/domain/ — NO RN, NO SQLite) ────────────────────────┐
  │                                                                                                      │
  │   createWorld(leagues[6] + ROW + competitions)                                                       │
  │        │  consumes rng.world                                                                         │
  │        ▼                                                                                             │
  │   WorldState{ leagues: Record<id, LeagueState>, row, competitions, namedStars, clubOveralls }        │
  │        │                                                                                             │
  │   ┌────┴─── tickSeason(worldState, player, rng) ──────────────────────────────────────────┐         │
  │   │                                                                                          │         │
  │   │  for each modeled league:  34× tickMatchday  (rng.match)  ──> league tables             │         │
  │   │  domestic cups            : aggregate KO     (rng.match)                                 │         │
  │   │  continental cup          : group + KO       (rng.cont)   <── qualification by finish    │         │
  │   │  national qualifiers      : group mini-league(rng.intl)   (player called up: rng.callup) │         │
  │   │  summer tournament (D-25) : group + KO        (rng.intl)   between seasons                │         │
  │   │  awards engine            : score + rotation  (rng.award)  ──> Ballon d'Or/MVP/Boot/rank  │         │
  │   │  transfer windows (×2)    : generate offers   (rng.transfer) ──> inbox                    │         │
  │   │       negotiation          : single counter    (rng.negotiate)                            │         │
  │   │  club-overall evolution   : inertia+revert     (rng.clubeval)                             │         │
  │   │  aging (player + NPCs)    : per-position peak  (rng.world)  ──> EOS delta                 │         │
  │   │  newgen / regen           : backfill retired   (rng.regen)                                │         │
  │   │                                                                                          │         │
  │   └──> { worldState', player', seasonSummary, events[] }                                     │         │
  │                                                                                              │         │
  └──────────────────────────────────────────┬───────────────────────────────────────────────────────────┘
                                              │ state + events (one-way)
                ┌─────────────────────────────┼──────────────────────────────┐
                ▼                             ▼                              ▼
        APPLICATION (commands)        PERSISTENCE (port)              TOOLING (pure Node)
   accept/counter/reject offer    in-progress season → MMKV       tools/balance-sim/run.ts
   accept/decline call-up         CLOSED season  → SQLite          fast-forward 30y, NO player
   season summary + gala card     (append-only, D-36)              assertInvariants() = INFRA-05
                                   behind HistoryStore port         (imports ONLY src/domain/, SQLite-free)
```

Read top-down for control flow, bottom-up for data flow. The domain core never imports `expo-sqlite`, React, or MMKV. The harness shares the *exact same* domain tick the app uses — that is what makes "30y in CI passes" a real guarantee about the shipped game (Phase-1 goal-backward lesson).

### Recommended Project Structure (additions to existing tree)

```
src/
├── domain/
│   ├── career/                 # NEW — transfers, contracts, agents, call-ups
│   │   ├── offerGeneration.ts  # CD-03 — (state, rng.transfer) → TransferOffer[]
│   │   ├── marketValue.ts      # CD-04 — value = f(OVR, age-curve, form, years)
│   │   ├── negotiation.ts      # D-05  — single counter resolution
│   │   ├── agent.ts            # D-09  — quality scalar
│   │   ├── releaseClause.ts    # D-08  — AI-triggered unblock
│   │   └── callup.ts           # CAR-09/D-20/D-24
│   ├── world/
│   │   ├── init.ts             # EXTEND — N leagues + ROW + competitions
│   │   ├── clubOverall.ts      # NEW — CD-05 inertia + mean-reversion
│   │   ├── namedStars.ts       # NEW — CD-01 roster gen + tracking
│   │   ├── newgen.ts           # NEW — CD-02 regen/backfill
│   │   └── awards.ts           # NEW — WORLD-04 + rotation invariant
│   ├── competitions/           # NEW — bracket structures (D-15/D-23/CD-07)
│   │   ├── tournament.ts       # group + KO resolution (aggregate)
│   │   ├── continental.ts      # Champions-style
│   │   └── worldClock.ts       # D-25 fixed-base-year tournament calendar
│   ├── progression/
│   │   └── endOfSeasonDelta.ts # EXTEND — per-position peak age (CD-06/D-33)
│   └── time/                   # EXTEND — Calendar already league-agnostic
├── content/
│   ├── internal/leagues/       # CLONE eredivisie pattern × 5 (real.json stub + .private.json)
│   ├── public/leagues/         # CLONE × 5 (public fictional)
│   ├── internal/namedStars*.json  # NEW dual-name star roster
│   └── leagueProvider.ts       # EXTEND — LEAGUES map keyed by 6 IDs (relax z.literal)
├── persistence/
│   ├── schema.ts               # EXTEND + v2 — see "v1→v2 migration" below
│   ├── migrations/002_world_v2.ts  # NEW forward-only migration
│   └── historyStore.ts         # NEW — SQLite port (D-35/D-36), interface like SaveStore
tools/
└── balance-sim/
    ├── run.ts                  # EXTEND — build N-league world, 30y default
    └── invariants.ts           # EXTEND — full INFRA-05 set (D-38)
```

### Pattern 1: League-parameterized engine (generalize, don't duplicate)

**What:** Every Phase-1 league primitive is already structurally league-agnostic — they take `clubs: string[]` and squads, not a hard-coded "NL1". The work is to call them in a loop over a `Record<leagueId, LeagueState>`, not to fork them.
**Evidence:** `Calendar` constructor takes `clubs: string[]` and works for any even N (it throws on odd counts — note: 17/19-club real leagues need an even-count strategy, see Pitfall 3). `oneShotResolver`, `leagueTable`, `generateClubSquad`, `endOfSeasonDelta` all operate per-squad/per-player with no NL1 reference. The ONLY hard-coded `'NL1'` literals are `WorldStateV1.leagueId: z.literal('NL1')`, the live `WorldState.leagueId: 'NL1'` type, `createWorld`'s `leagueId: 'NL1'` input, and `loadLeague('league.NL1')` in `tickSeason.computeAvgAgeTopLeague` + `leagueProvider.LEAGUES`.
**When to use:** All 6 modeled leagues.
**Example (shape):**
```ts
// src/domain/entities — live WorldState becomes multi-league
export interface WorldState {
  leagues: Record<string, LeagueState>;   // 6 modeled
  row: RowState;                           // tier/overall + named stars only (D-14)
  competitions: CompetitionState;          // continental + national
  namedStars: NamedStar[];                 // CD-01 roster
  clubOveralls: Record<string, number>;    // CD-05
}
interface LeagueState {
  leagueId: string;
  clubs: string[];
  squads: Record<string, NpcPlayer[]>;
  calendar: Calendar;
  table: LeagueTable;
}
```

### Pattern 2: Dedicated named RNG sub-streams per subsystem

**What:** The `Rng` class derives `match`/`world`/`flavor` from the base stream by drawing `base.next().toString()` and seeding a fresh `Prando` from each string (NOT the raw float — Phase-1 surprise: raw float seeding collapses to ~0.5). Phase 2 adds new sub-streams the same way, in a fixed declaration order, so the resume contract (`snapshot = {seed, baseState}`, `fromSnapshot` replays draw-count) still reconstructs every stream from `(seed, baseState)` alone.
**When to use:** Every new stochastic subsystem.
**Recommended new sub-streams (declare in this fixed order after the existing 3):**

| Sub-stream | Used by | Why isolated |
|------------|---------|--------------|
| `transfer` | offer generation (CD-03) | Offers must reproduce; isolating keeps them from perturbing match outcomes. |
| `negotiate` | single-counter resolution (D-05) | Player's counter outcome is deterministic per seed. |
| `award` | awards engine (WORLD-04) | Award scoring jitter / tie-breaks isolated from sim. |
| `intl` | national qualifiers + summer tournament (WORLD-03) | International matches isolated from club `match` stream. |
| `callup` | call-up selection (CAR-09) | Manager's-call randomness isolated. |
| `cont` | continental competition (D-15) | Continental KO isolated. |
| `clubeval` | club-overall evolution (CD-05) | Inertia/reversion jitter isolated. |
| `regen` | newgen generation (CD-02) | New-player attributes isolated. |

**CRITICAL constraint:** The `Rng` constructor currently draws EXACTLY 3 base values (for match/world/flavor) and `fromSnapshot` hard-codes "constructor already consumed 3 base draws". Adding sub-streams changes that count. **The v1→v2 migration must account for this**, OR (safer) derive the new sub-streams *lazily/deterministically from the existing base seed without consuming additional base draws at construction* (e.g., seed each new sub-stream from `hashSeed(numericSeed + ':transfer')` etc.). The lazy-named-derivation approach is strongly recommended because it does NOT change `baseState` semantics and keeps every existing golden fixture valid. Flag this as the #1 determinism decision for the planner (mirrors Phase-1's "isolate cosmetic/aux RNG" pattern).

### Pattern 3: Two-tier match fidelity is already the design — Phase 2 stays aggregate

**What:** ARCHITECTURE.md Pattern 3 specifies aggregate (cheap, closed-form) vs play-by-play (rich) match modes. Phase 2 builds **only aggregate** for everything (D-22: qualifiers/tournaments at league fidelity; D-15: continental at aggregate). Phase 5 attaches live presentation to the same brackets. Design brackets as data structures that a later live renderer can walk — store the bracket tree (rounds, ties, results), not just the champion.
**When to use:** All competition resolution in Phase 2.

### Pattern 4: Schema-first, migration-forward-only (already established)

**What:** Define every new entity as a Zod schema in `src/persistence/schema.ts`; domain types are `z.infer`'d from it (never the reverse). Bump `CURRENT_SCHEMA_VERSION` to 2, register `002_world_v2` in `migrations/index.ts`. The runner (`runMigrations`) already walks versions forward and refuses newer-than-current saves.
**The v1→v2 migration (already flagged in schema.ts L148-149):** makes `squads/calendar/table/matchHistory` required, deprecates `tableState`, and — per this phase — generalizes `leagueId: z.literal('NL1')` → a multi-league `leagues` record. The migration reads a v1 single-league payload and wraps it as `leagues: { 'NL1': {...} }` plus empty `row`/`competitions`/`namedStars`/`clubOveralls`, then the world-init backfills the 5 new leagues. Commit a golden v1 save fixture and assert it migrates cleanly (ARCHITECTURE.md §11; Pitfall 5).

### Anti-Patterns to Avoid

- **Forking the league engine per league.** The primitives are already generic; duplicating them invites drift between the 6 leagues and breaks the single-source determinism.
- **Importing `expo-sqlite` (or any RN/native module) into `src/domain/` or `tools/balance-sim/`.** It will not run in Node and breaks the harness. The whole point of the layered architecture is that the harness exercises the *real* domain tick.
- **Consuming extra base-stream draws at `Rng` construction for new sub-streams.** Invalidates the resume contract and every committed golden fixture. Derive new streams deterministically by name instead.
- **Sampling RNG in the render path or letting awards/headlines flavor perturb the `match` stream.** Phase-1 locked: cosmetic variation goes through `flavor`/dedicated streams only.
- **Storing full per-NPC match-by-match history for all 6 leagues.** D-35: other leagues store per-season aggregates only. Storing everything is the save-size bomb.
- **Re-serializing the whole world to MMKV every matchday.** D-36 + ARCHITECTURE Anti-Pattern 6: hot state in MMKV, closed seasons flushed to SQLite append-only.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Headless multi-decade sim + invariants | A new test script | EXTEND `tools/balance-sim/run.ts` + `invariants.ts` | Already wired into `npm run ci` via `harness:smoke`/`harness:long`; already proves the domain runs in pure Node; already has the CSV + assert loop. |
| Double round-robin scheduling | A new fixture generator | Existing `Calendar` (Berger circle method) | Works for any even N; deterministic; golden-tested. |
| Match resolution | A new match model | Existing `oneShotResolver` + `poisson` + `playerLine` | Tuned constants, deterministic, golden-tested. Reuse for league, cup, continental, and international matches (D-22 mandates same weight tables). |
| Tier-banded squad generation | A new NPC generator | Existing `generateClubSquad` | Deterministic, OVR-banded, position-weighted. Newgens (CD-02) extend this, not replace it. |
| Aging curve | A new progression system | Existing `endOfSeasonDelta` age hook (D-32) | The hook exists specifically for this; CD-06 per-position peak plugs in here. |
| Seeded randomness | `Math.random()` or a new PRNG | Existing `Rng` named sub-streams | INFRA-02 LOCKED. New subsystems take new named streams (Pattern 2). |
| Save validation + migration | Ad-hoc version checks | Existing `SaveEnvelope` Zod + `runMigrations` | Forward-only runner already handles version walking + newer-save refusal. |
| Real-name exclusion | Runtime `if` flags | Existing Metro/jest resolver redirect + tracked-stub/sidecar pattern | Phase-1 lesson: static imports bundle regardless of runtime flags. Clone the pattern for 5 new leagues. |
| Real-name leak detection | Manual review | Existing `tools/realname-sweep/sweep.ts` | Already in `npm run ci`; new content's real-name sidecars feed its hunt set automatically. |
| Cloud/relational persistence abstraction | Direct SQLite calls in app code | A `HistoryStore` port mirroring the `SaveStore` interface | Keeps SQLite swappable + keeps domain pure + lets Phase-7 cloud sync slot in behind it. |

**Key insight:** Phase 2 has almost nothing genuinely new to *build* at the primitive level — the leverage is in *composing* hardened Phase-1 primitives across a wider world and adding thin deterministic decision logic (offers, negotiation, awards, call-ups) on top. The riskiest hand-rolling temptation is re-implementing a "better" match/RNG/save system; resist it.

## Runtime State Inventory

> Phase 2 is primarily code + content + schema. It does have one migration-style concern (the v1→v2 save migration) but no external runtime services (no DB server, no OS registrations, no secrets — single-player offline game).

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | (1) Existing player saves use `WorldStateV1` single-league shape with `leagueId: z.literal('NL1')` and optional `squads/calendar/table/matchHistory` + retained `tableState`. (2) The committed golden fixture `tests/.../golden-career-v1.json` carries `tableState:{}` and validates against the *current* additive v1 schema. | **Data migration:** the v1→v2 migration must read v1 single-league payloads and wrap them into the multi-league `leagues` record, make the four fields required, deprecate `tableState`. **Code edit:** bump `CURRENT_SCHEMA_VERSION` 1→2, register `002_world_v2`. Commit a v1 golden fixture and assert it migrates clean. |
| Live service config | None — no external services. Single-player, offline, no server (PROJECT.md). | None. Verified: package.json has no DB/server client; ARCHITECTURE.md §1 confirms 100% client-side. |
| OS-registered state | None — no OS task/scheduler/daemon registrations. | None. |
| Secrets/env vars | One relevant env var: `EXPO_PUBLIC_USE_REAL_NAMES` gates the dual-name resolver. New league content sidecars are gated by the same flag — no new secret, no rename. | None beyond cloning the sidecar pattern for new leagues. The `*.private.json` sidecars stay gitignored. |
| Build artifacts | (1) `expo-sqlite` is a NEW native dependency → requires a fresh `expo prebuild` / dev-client rebuild (Expo Go can't host it; Phase-1 already uses `expo-dev-client`). (2) Metro `resolver.resolveRequest` + jest `moduleNameMapper` must be extended to redirect the 5 NEW internal-league imports (Phase-1 lesson: each of Metro/ESLint/tsc/jest needs its own resolution path on a clean checkout). | **Rebuild:** dev-client after adding `expo-sqlite`. **Code edit:** extend the 4 resolvers + commit tracked `*.real.json` stubs for the 5 new leagues so a clean GitHub checkout resolves all imports. |

**The canonical question — "after every file is updated, what runtime systems still have the old string cached/stored/registered?"** Answer: only persisted player saves (handled by the v1→v2 migration) and the dev-client native build (handled by rebuild after adding `expo-sqlite`). No databases, services, OS state, or secrets carry the old single-league shape.

## Common Pitfalls

### Pitfall 1: New RNG sub-streams break the locked resume contract
**What goes wrong:** Adding sub-streams by drawing more base values at construction changes `baseState` semantics; every committed golden fixture (and every existing player save) resumes to the wrong stream position → byte-divergent careers, SC5 golden test fails.
**Why it happens:** The `Rng` constructor currently draws exactly 3 base values and `fromSnapshot` hard-codes that count.
**How to avoid:** Derive new sub-streams *by name* from the numeric seed without consuming extra base draws (e.g., `new Prando(hashSeed(numericSeed + ':transfer'))`). Keep `baseState` semantics identical. Add a golden test proving a Phase-1 save still resumes byte-identically after the change.
**Warning signs:** `career.golden.test.ts` or `save-round-trip` determinism test goes red after touching `rng/index.ts`.

### Pitfall 2: World-model drift fails INFRA-05 by year ~10 (PITFALLS.md #4)
**What goes wrong:** By sim-year 10 every striker is 28, transfer fees inflate, the same NPC wins Ballon d'Or 5 years running, retired stars stay active, club tiers never shift, league-strength ordering inverts.
**Why it happens:** WorldSim subsystems (aging, regen, transfers, awards, club-overall) drift apart; no anti-inflation/anti-monopoly invariants; regen doesn't backfill retirement drain.
**How to avoid:** This IS what the tightened harness (D-38) exists to catch — see Validation Architecture. Specifically: cohort-based newgen that keeps per-position counts stable (CD-02); explicit Ballon d'Or recency penalty so no NPC wins >3 consecutive (CD-01); club-overall mean-reversion that preserves ordering (CD-05/D-16); per-position peak-age distribution that makes avg-age ∈ [24,30] emergent (CD-06/D-33); decouple € inflation from attribute inflation (attributes do NOT inflate).
**Warning signs:** Harness CSV shows avg-age climbing past 30, repeated award winner, or league-ordering inversion before the assert fires.

### Pitfall 3: Real leagues have odd or non-18 club counts → Calendar throws
**What goes wrong:** `Calendar.buildFixtures` throws on odd N. Real top flights vary (e.g., 20-club and 18-club leagues exist; some have 17 or 19 in historical configs). `MATCHDAYS_PER_SEASON = 34` is hard-coded for 18 clubs.
**Why it happens:** Phase-1 was 18-club-only; `tickSeason` loops a fixed 34 matchdays.
**How to avoid:** Per D-11 use each league's real (even) club count, but make matchday count derive from `clubs.length` (`(N-1)*2`), not the `34` constant. If any chosen league is odd-numbered, either pick an even roster size for v1 (allowed — fictional world) or implement the standard "bye" ghost-club. Make `MATCHDAYS_PER_SEASON` per-league. The harness must iterate the correct matchday count per league.
**Warning signs:** `Calendar requires an even club count` error; season summary off-by-N; harness season counter drift.

### Pitfall 4: Save-size explosion (Phase-1 surprise: 413 KB for ONE single-league season)
**What goes wrong:** ×6 leagues × match-by-match history × 30 years = tens of MB in MMKV → multi-second saves, jank on low-end Android, corruption risk.
**Why it happens:** Phase-1 stored full `matchHistory` in the MMKV envelope; naive generalization multiplies it.
**How to avoid:** D-35/D-36 — only the *player's own* matches stored match-by-match; other leagues store per-season aggregates (champion, final table, awards). In-progress season in MMKV; closed seasons flushed append-only to SQLite via the `HistoryStore` port. Measure the closed-season MMKV residual stays well under the ~500 KB comfort line.
**Warning signs:** Save blob > 500 KB; save latency > 1s; the Phase-1 SUMMARY's 500 KB flag tripping.

### Pitfall 5: `expo-sqlite` cannot run in the pure-Node harness or jest
**What goes wrong:** Importing the SQLite history adapter into domain/harness code crashes Node (native module absent) → harness can't run → INFRA-05 can't be verified in CI.
**Why it happens:** `expo-sqlite` is a native RN JSI module; `tools/balance-sim` runs via `tsx` in plain Node; jest runs in Node too. (Verified: "expo-sqlite cannot run in the testing environment and can only run in end-to-end tests" — community guidance.)
**How to avoid:** Keep SQLite strictly behind a `HistoryStore` port in `src/persistence/`. Domain + harness never touch it. Test the adapter either with `better-sqlite3` (real SQL in Node, dev-dep) or `expo-sqlite-mock`, or unit-test against the port interface + verify the live SQLite path on-device (Phase-1 precedent: local dev-client on the Pixel_4 emulator with no cloud account). The harness exercises only the in-memory domain world.
**Warning signs:** `Cannot find native module 'ExpoSQLite'` in CI/jest; harness import graph reaching `src/persistence/historyStore.ts`.

### Pitfall 6: Real names leak via the 5 new leagues (PITFALLS.md #1)
**What goes wrong:** A real club/league name from a new league's real-data sidecar lands in the public bundle → store takedown risk (release blocker).
**Why it happens:** Phase-1 lesson: a static `import` of real-name JSON bundles regardless of the runtime flag; and gitignored content breaks clean checkouts across 4 resolvers.
**How to avoid:** Clone the exact tracked-stub + gitignored `*.private.json` sidecar + Metro/jest resolver-redirect pattern for each of the 5 new leagues AND the named-star roster. Commit ID-only `*.real.json` stubs so a clean checkout resolves. The existing `realname-sweep` automatically gains teeth over the new sidecars' values. Run `npm run sweep:realnames` against the public build.
**Warning signs:** `sweep:realnames` exits 1; clean-checkout CI fails to resolve a new-league import in lint/tsc/jest/Metro.

### Pitfall 7: Unit-green ≠ live-path-correct (Phase-1 lesson)
**What goes wrong:** The transfer/awards/national-team logic passes unit tests but the wired app (or the harness) takes a different path — exactly how Phase-1 shipped a dead validated-save path.
**How to avoid:** Goal-backward verification: trace the actual app-boot → tick → save and harness → tick → assert paths end-to-end. The harness sharing the real domain tick is the structural net; keep it that way (don't let the harness diverge from the app's tick composition).

## Code Examples

### Extending the Rng with name-derived sub-streams (no extra base draws)
```ts
// src/domain/rng/index.ts (shape — preserves the locked snapshot/fromSnapshot contract)
// Source: existing rng/index.ts + Phase-1 LEARNINGS (string-seed sub-streams, NOT raw float)
constructor(seed: string | number) {
  this.numericSeed = hashSeed(seed);
  this.base = new Prando(this.numericSeed);
  this.match  = new Prando(this.drawBase());   // existing 3 — unchanged draw count
  this.world  = new Prando(this.drawBase());
  this.flavor = new Prando(this.drawBase());
  // NEW sub-streams derived BY NAME from the numeric seed — consume NO base draws,
  // so baseState semantics + every committed golden fixture stay valid.
  this.transfer  = new Prando(hashSeed(`${this.numericSeed}:transfer`));
  this.negotiate = new Prando(hashSeed(`${this.numericSeed}:negotiate`));
  this.award     = new Prando(hashSeed(`${this.numericSeed}:award`));
  this.intl      = new Prando(hashSeed(`${this.numericSeed}:intl`));
  this.callup    = new Prando(hashSeed(`${this.numericSeed}:callup`));
  this.cont      = new Prando(hashSeed(`${this.numericSeed}:cont`));
  this.clubeval  = new Prando(hashSeed(`${this.numericSeed}:clubeval`));
  this.regen     = new Prando(hashSeed(`${this.numericSeed}:regen`));
}
```
> NOTE: name-derived streams are NOT resumable via the `baseState` cursor mid-season the way the base-derived three are. If a subsystem must resume mid-season at an exact draw position, persist that sub-stream's own draw count in the save (a small additive v2 field). For subsystems that run only at fixed season-boundary milestones (transfers, awards, regen, club-eval — all of which fire at season open/close, not per-matchday), name-derivation + "re-run from a clean sub-stream each season" is sufficient and simplest. Flag this resume nuance to the planner.

### Relaxing the league literal (single source of truth = the schema)
```ts
// src/persistence/schema.ts — v2 (forward-only). Replace z.literal('NL1') with a league id string.
// The migration wraps a v1 single-league payload into the multi-league record.
export const LeagueStateV2 = z.object({
  leagueId: z.string(),
  clubs: z.array(z.string()),
  squads: z.record(z.string(), z.array(NpcPlayerV2)),   // now REQUIRED (deprecates tableState)
  calendar: z.object({ season: z.number().int(), week: z.number().int(), fixtures: z.array(FixtureV1) }),
  table: z.object({ rows: z.array(LeagueTableRowV1) }),
});
export const WorldStateV2 = z.object({
  leagues: z.record(z.string(), LeagueStateV2),
  row: RowStateV2,
  competitions: CompetitionStateV2,
  namedStars: z.array(NamedStarV2),
  clubOveralls: z.record(z.string(), z.number()),
  matchHistory: z.array(MatchResultV1),  // player-relevant only (D-35)
});
```

## CD-01..CD-10 Concrete Recommendations (starter constants — harness tunes them)

> These are MEDIUM-confidence *starting hypotheses*, the football-sim equivalent of Phase-1's `BASELINE_XG`/`DIFF_SCALE` constants. The locked discipline (oneShotResolver comment): **tune the constants, never the algorithm.** The harness (Validation Architecture) is the tuning oracle. All formulae are deterministic and pure.

**CD-01 — Named-star count + distribution:** Start at **~120 named stars**: 3 per tier-1 club + 1–2 per tier-2 club across the 6 modeled leagues (≈6 leagues × ~3 tier-1 clubs × 3 + ~6 tier-2 clubs × 1.5 ≈ 110) **plus** ~10–15 ROW internationals. Each named star has the full attribute shape + an individual peak age (CD-06) + a `retiresAtAge`. The Ballon d'Or pool is the top ~15 by season score. Rotation invariant (CD-01 ↔ SC3): a recency penalty (below) keeps any NPC from winning >3 consecutive. `[ASSUMED]`

**CD-02 — Newgen model:** **Deterministic per-club/tier academy backfill.** When a named star or squad NPC retires (age ≥ his `retiresAtAge`), generate a replacement at age 16–19 for the same club via `generateClubSquad`-style sampling from `rng.regen`, tier-banded to the club, with a fresh individual peak age. A small fraction (~10–15%) of newgens are seeded as "wonderkids" (higher ceiling) so future Ballon d'Or winners exist. This keeps per-position counts stable (anti-depopulation) — preferred over a global census pool because per-club generation is simpler to keep deterministic and naturally preserves squad sizes. `[ASSUMED]`

**CD-03 — Offer-generation formula:** For each window, for each club of tier within ±1 of the player's market-tier:
`bidProbability = sigmoid( w_form·formZ + w_value·valueFit + w_contract·contractPressure + w_clause·clauseState + w_request·requestedTransfer − threshold )`
where `formZ` = standardized recent rating streak, `contractPressure` rises as `yearsRemaining → 0` (clubs swoop on expiring/free players), `clauseState` boosts probability if a release clause is triggerable, `requestedTransfer` (D-03) adds a flat boost at an image cost. Starter weights: form 0.35, value-fit 0.25, contract 0.20, clause 0.15, request +0.20. Offer wage/fee scale from market value × agent modifier (D-09). Loans (D-04) generated for young/benchwarmer players (low minutes via D-19). `[ASSUMED]`

**CD-04 — Market value:** `value€ = base(tier) · ovrMultiplier(OVR) · ageMultiplier(age, peakAge) · formMultiplier(form) · contractMultiplier(yearsRemaining)`. `ovrMultiplier` rises steeply above ~80 OVR (elite premium). `ageMultiplier` peaks at the player's individual peak age (CD-06) and decays after — *young + elite* yields a high value that funds the meritocratic jump (D-18). `contractMultiplier` drops toward 1.0 as years→0 (expiring players are cheaper). Express in € millions (CD-10). `[ASSUMED]`

**CD-05 — Club-overall evolution (D-16 hybrid):**
`overall' = overall + α·(squadStrength − overall) + β·resultsSignal + γ·financeSignal`, clamped to [40,90].
Starter coefficients: **inertia via small α = 0.15** (mean-reverts ~15%/season toward squad strength — slow, so a bad season doesn't crater prestige), `β` (league finish vs expectation) ≈ 0.05, `γ` (continental revenue / transfer budget, seeded simply in v1) ≈ 0.02. Tier (1–5) derived by bucketing `overall`. This keeps the SC4 league-strength ordering stable over 30y (the litmus test: a rich club after a bad season still bids big because its `overall`/budget lag its squad). `[ASSUMED]`

**CD-06 — Per-position peak-age bands + jitter (D-33):**
| Position group | Peak age (mean) | Jitter (±) | Decline rate after peak |
|----------------|-----------------|-----------|--------------------------|
| GK | 32 | 1.5 | slow (−0.5/yr) |
| CB, CDM, CM | 29 | 1.5 | moderate (−0.8/yr) |
| LB/RB, CAM | 28 | 1.5 | moderate (−1.0/yr) |
| LW/RW, ST (pace-reliant) | 27 | 1.5 | fast on physical/pace (−1.3/yr) |
`peakAge = round(mean + rng.world.next(−jitter, +jitter))`, derived once at player/NPC creation and persisted. The `endOfSeasonDelta.ageCurve` becomes a function of `(age, peakAge, positionGroup)` instead of the current hard-coded `<28 / 28-30 / >30`. The SC4 "avg age ∈ [24,30]" invariant emerges from the distribution + retirement at `peakAge + ~6–10y`. `[ASSUMED]`

**CD-07 — Tournament formats (aggregate, but bracket-structured for Phase-5):**
| Competition | Teams | Group stage | Knockout |
|-------------|-------|-------------|----------|
| World Cup | 32 (8 groups of 4) | top 2 advance | R16 → QF → SF → F (+3rd place) |
| Euros | 24 (6 groups of 4) | top 2 + 4 best thirds | R16 → QF → SF → F |
| Copa América | 16 (4 groups of 4) | top 2 advance | QF → SF → F (+3rd place) |
| Continental club cup | 32 (8 groups of 4) | top 2 advance | R16 → QF → SF → F |
Store the full bracket tree (rounds, ties, leg results, advancing team) so Phase 5 can hang live KO presentation on it (D-15/D-23). Qualification (D-24) = group mini-leagues the player's nation plays in (player called up). World clock on a fixed base year (D-25): World Cup every 4y, Euros offset by 2y, Copa on its cycle. `[ASSUMED]`

**CD-08 — SQLite schema + MMKV↔SQLite seam + v1→v2 timing:**
- **Seam:** A `HistoryStore` port (interface mirroring `SaveStore`) in `src/persistence/`. `expo-sqlite` impl on-device; `better-sqlite3`/mock impl for tests. Domain + harness never import it.
- **Tables (append-only):** `season_summary(career_id, season, champion_per_league, awards_json, player_stats_json)`, `player_match(career_id, season, week, fixture_id, line_json)` (player's matches only, D-35), `transfer_event(career_id, season, club_from, club_to, fee, kind)` for headlines. Index by `(career_id, season)`.
- **Flush trigger:** on season close (D-36), the application layer writes the closing season's player matches + the season summary to SQLite, then drops them from the MMKV live world. MMKV retains the in-progress season + lightweight indexes/pointers.
- **v1→v2 migration timing:** **Yes, it lands in this phase**, as the first/foundational slice — the multi-league world cannot exist without it, and schema.ts already flags it. `[ASSUMED on table shapes; CITED on seam from STACK.md/CLAUDE.md + verified expo-sqlite Node limitation]`

**CD-09 — Creation funnel shape:** Add a "pick league → pick club" step (D-39). Origin country *suggests* a default league (highlighted/pre-selected) but all 6 are selectable. With ~115 clubs across 6 leagues, recommend a **two-level drill-down**: league list (6 rows) → that league's club list (~18–20 rows, FlashList-virtualized). A search box is optional polish; the exact UI is a Phase-4-adjacent call. Preserve the sub-2-minute target by defaulting to the suggested league/club so a player can one-tap through. `[ASSUMED — UI shape is explicitly the planner/UI-phase's call]`

**CD-10 — €-economy scales per tier (starter):**
| Club tier | Typical transfer fee | Typical wage |
|-----------|----------------------|--------------|
| 1 (giant) | €40M–€120M | €120k–€350k/wk |
| 2 | €15M–€45M | €50k–€140k/wk |
| 3 | €5M–€20M | €25k–€70k/wk |
| 4 | €1M–€8M | €10k–€35k/wk |
| 5 | €0.2M–€3M | €4k–€18k/wk |
Express transfers in €M, wages in €/wk (D-37). These seed the Phase-3 economy; they are display/contract values, not a balance-critical sim input in Phase 2. `[ASSUMED]`

## State of the Art

| Old (Phase 1) | Current (Phase 2) | Impact |
|---------------|-------------------|--------|
| Single league `NL1`, `z.literal('NL1')` | 6 modeled leagues + ROW + competitions, `leagueId: z.string()` | The v1→v2 migration; relax all NL1 literals. |
| `MATCHDAYS_PER_SEASON = 34` (18-club constant) | Per-league `(N−1)·2` matchdays | Calendar/tickSeason must derive matchday count from club count. |
| 3 RNG sub-streams (match/world/flavor) | +8 name-derived sub-streams | Pattern 2; name-derive to preserve the resume contract. |
| `endOfSeasonDelta.ageCurve(age)` hard-coded bands | `ageCurve(age, peakAge, positionGroup)` (CD-06/D-33) | Per-position peak; avg-age invariant becomes emergent. |
| 3 smoke invariants | Full INFRA-05 set (D-38) | The core validation surface; see below. |
| MMKV-only save (413 KB/season) | MMKV live + SQLite closed-season history (D-35/D-36) | Save-size bounded across 30y × 6 leagues. |

**Deprecated/outdated:** `WorldStateV1.tableState` (deprecated by the v2 migration); the assumption that `Calendar` always means 18 clubs / 34 matchdays.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | ~120 named stars is the right count for plausibility + rotation over 30y | CD-01 | Too few → world feels empty / award monopoly; too many → save bloat. Harness avg-age + rotation asserts catch extremes; tunable constant. |
| A2 | Per-club academy backfill (not global census) sustains population | CD-02 | Per-position drift; harness avg-age + active-count asserts catch it. |
| A3 | Offer/value/club-overall starter weights produce stable INFRA-05 ordering | CD-03/04/05 | World drift (Pitfall 2); the harness is the explicit tuning oracle — expect iteration, like Phase-1's match constants. |
| A4 | Per-position peak bands make avg-age ∈ [24,30] emergent | CD-06 | If not, avg-age invariant fails; adjust band means/decline rates. |
| A5 | Tournament team counts/format (32/24/16/32) | CD-07 | Mostly cosmetic for aggregate sim; Phase-5 bracket presentation depends on the tree shape being stored. |
| A6 | SQLite table shapes (season_summary/player_match/transfer_event) | CD-08 | Schema rework if history view (Phase 4) needs different indexing; low risk since append-only + career_id-scoped. |
| A7 | €-economy magnitudes per tier | CD-10 | Immersion only in Phase 2 (seeds Phase-3 economy); not sim-critical. |
| A8 | Name-derived sub-streams sufficient for season-boundary subsystems; persist sub-stream draw count only if mid-season resume needed | Pattern 2 / Code Examples | If a subsystem needs exact mid-season resume and its count isn't persisted, resume diverges. Mitigation noted inline. |
| A9 | `better-sqlite3` as the test adapter | Standard Stack | Dev-only; if unverified/unwanted, use `expo-sqlite-mock` or on-device verification. Gated by checkpoint per audit. |
| A10 | Each modeled league uses an even club count (or a bye strategy) | Pitfall 3 | Calendar throws on odd N; pick even rosters for v1 (allowed — fictional world). |

**These need user/planner confirmation before becoming locked decisions** — especially CD-01..CD-07 numeric choices, which the user explicitly delegated as discretion items.

## Open Questions (RESOLVED)

1. **Mid-season resume for transfer/award sub-streams.**
   - What we know: base-derived streams resume via `baseState`; name-derived streams don't.
   - What's unclear: whether any Phase-2 subsystem must resume *mid-season* at an exact draw (vs. only firing at season boundaries).
   - Recommendation: run transfers/awards/regen/club-eval strictly at window/season-boundary milestones (matches D-26's batching philosophy); if a mid-season resume is ever needed, persist that stream's draw count as an additive v2 field. Decide during planning.
   - RESOLVED: name-derived sub-streams run strictly at window/season-boundary milestones (no mid-season resume needed); if a mid-window resume is ever required the open offer batch is persisted in the save — implemented in 02-01 (sub-streams) + 02-02 (command-driven season-boundary offers).

2. **Exact even-club rosters for the 5 new leagues.**
   - What we know: `Calendar` needs even N; D-11 wants "real ~18–20".
   - What's unclear: whether to use real counts (some odd) or normalize to even.
   - Recommendation: since the world is fictionalized anyway, normalize each modeled league to an even count (18 or 20) for v1; revisit byes only if a specific count is desired.
   - RESOLVED: each modeled league is normalized to an even roster (18 or 20) for v1; the Calendar even-N guard is preserved — implemented in 02-01 Task 2 (calendar matchdaysFor) + Task 3 (league content).

3. **Continental qualification mapping across 6 leagues + ROW.**
   - What we know: qualification by league finish (D-15).
   - What's unclear: how many slots per league feed the 32-team continental cup, and whether ROW clubs participate.
   - Recommendation: allocate slots by league `overall`-derived strength (stronger leagues get more slots), keep ROW out of the continental cup for v1 (ROW is transfer-depth only, D-14). Confirm during planning.
   - RESOLVED: continental slots allocated by league `overall`-derived strength (stronger leagues get more slots), ROW excluded from the continental cup (transfer-depth only, D-14) — implemented in 02-03 Task 1 (resolveContinental).

## Environment Availability

> The harness runs in pure Node via `tsx`; the app runs in the Expo dev-client. No external services.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node + `tsx` | `tools/balance-sim` harness (INFRA-05) | ✓ | `tsx ^4.22.3` (dev) | — |
| `expo-sqlite` native module | Closed-season history persistence (D-36) on-device | ✗ (not yet installed) | target `~55.0.16` | `expo install expo-sqlite` + dev-client rebuild; behind `HistoryStore` port so absence doesn't block domain/harness |
| Expo dev-client | Running the app with the new native SQLite module | ✓ (Phase-1) | `expo-dev-client ~55.0.35` | `expo run:android` rebuilds locally with no cloud account (Phase-1 lesson) |
| `better-sqlite3` (test) | Optional headless SQLite adapter tests | ✗ (not installed) | — | `expo-sqlite-mock` jest setup OR on-device verification |

**Missing dependencies with no fallback:** none — the only blocker-class item, `expo-sqlite`, is installable via `expo install` and its absence is contained behind a port so the harness/domain/CI stay green without it.
**Missing dependencies with fallback:** test-time SQLite (`better-sqlite3` ↔ `expo-sqlite-mock` ↔ on-device).

## Validation Architecture

> `workflow.nyquist_validation` is `true` in config.json — this section is REQUIRED. The INFRA-05 invariant set is the **core validation surface** of this phase.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `jest ^29.7.0` + `jest-expo ^55.0.18` + `@testing-library/react-native ^13.3.3` (jest pinned to 29 — Phase-1 lesson: jest-expo 55 ships jest-29 internals; jest 30 crashes) |
| Config file | jest config in package.json / jest-expo preset (existing); `moduleNameMapper` extends for the 5 new internal-league imports |
| Harness (the real INFRA-05 oracle) | `tools/balance-sim/run.ts` via `node --import tsx` — pure Node, imports only `src/domain/` |
| Quick run command | `npm run test` (unit/golden) and `npm run harness:smoke` (short sim) |
| Full suite command | `npm run ci` = lint + typecheck + test + sweep:realnames; plus `npm run harness:long` (30y) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| INFRA-05 | 30y fast-forward, all hard invariants pass | harness | `npm run harness:long` (default years → 30) | ⚠️ EXTEND `tools/balance-sim/run.ts` + `invariants.ts` (exist) |
| INFRA-05 | v1 save migrates to v2 cleanly | unit/golden | `jest tests/persistence/migrate_v1_v2.test.ts` | ❌ Wave 0 (new) |
| WORLD-01 | 6 leagues build with correct club/matchday counts | unit | `jest tests/domain/world/multiLeague.test.ts` | ❌ Wave 0 |
| WORLD-01 | no real names in public build | sweep | `npm run sweep:realnames` | ✅ (gains teeth via new sidecars) |
| WORLD-03 | tournament bracket resolves (32/24/16) with correct advancement | unit | `jest tests/domain/competitions/tournament.test.ts` | ❌ Wave 0 |
| WORLD-04 | Ballon d'Or rotation: no NPC >3 consecutive over 20y | harness invariant | within `npm run harness:long` | ⚠️ EXTEND invariants.ts |
| WORLD-05 | club-overall ordering preserved over 30y | harness invariant | within `npm run harness:long` | ⚠️ EXTEND invariants.ts |
| WORLD-05 | avg top-league age ∈ [24,30]; no active >40 (rare named exc.) | harness invariant | within `npm run harness:long` | ⚠️ EXTEND invariants.ts (CSV col already tracks avg age) |
| CAR-06 | offers deterministic from seed (golden) | golden | `jest tests/domain/career/offers.golden.test.ts` | ❌ Wave 0 |
| CAR-07 | contract carries length/bonus/clause/perf slots; expiry triggers flow | unit | `jest tests/domain/career/contract.test.ts` | ❌ Wave 0 |
| CAR-08 | better agent → better terms + more offers | unit | `jest tests/domain/career/agent.test.ts` | ❌ Wave 0 |
| CAR-09 | call-up responds to form/window | unit | `jest tests/domain/career/callup.test.ts` | ❌ Wave 0 |
| (all) | two identical seeds → byte-identical careers | golden | `npm run test:golden` | ✅ EXTEND to multi-league world |

### Sampling Rate
- **Per task commit:** `npm run test` + `npm run harness:smoke` (5y).
- **Per wave merge:** `npm run ci` + `npm run harness:long` (30y) green.
- **Phase gate:** full suite + 30y harness with the FULL INFRA-05 invariant set green before `/gsd:verify-work`.

### The full INFRA-05 invariant set (tighten `invariants.ts` from 3 → these; D-38, LOCKED)
Asserted after each simulated season in the 30y harness:
1. **Attribute sanity** (existing): no NaN / out-of-[1,99] on any active player.
2. **Season monotonic** (existing): exactly one season per loop iteration.
3. **No active players >40** except a small allow-list of rare named exceptions.
4. **Top-league average age ∈ [24,30]** (the harness CSV already emits `player_avg_age_top_league`; generalize to each modeled league's tier-1 clubs).
5. **Ballon d'Or rotation plausible:** no single NPC wins >3 consecutive seasons over any 20y window.
6. **League-strength ordering preserved:** the ordering of leagues by mean club `overall` stays stable (no minnow league overtaking a giant league) across 30y.
7. **No implausible-minnow continental win:** the continental champion's club `overall`/tier is within a plausible band (a tier-5 minnow cannot win).

### Keeping 30y fast in CI
- Other-league matches resolve via the cheap aggregate `oneShotResolver` (already ms-scale per match); per-NPC full simulation is avoided (ARCHITECTURE §7 scaling).
- The harness world is in-memory only (no SQLite, no MMKV) — pure compute.
- Phase-1 already ran 30 seasons headlessly for a single league; 6 leagues + competitions is ~6× the per-season work — still well within a CI step. If it slows, reduce other-league fidelity (season-aggregate resolution instead of matchday loop for non-player leagues), consistent with D-35's storage philosophy.

### Wave 0 Gaps
- [ ] `tests/persistence/migrate_v1_v2.test.ts` — covers INFRA-05 migration + commit a v1 golden save fixture
- [ ] `tests/domain/world/multiLeague.test.ts` — 6-league build, per-league matchday counts (WORLD-01)
- [ ] `tests/domain/competitions/tournament.test.ts` — bracket resolution + advancement (WORLD-03)
- [ ] `tests/domain/career/{offers,contract,agent,callup}.test.ts` — CAR-06/07/08/09
- [ ] `tests/domain/career/offers.golden.test.ts` — determinism of offer generation
- [ ] EXTEND `tools/balance-sim/invariants.ts` to the full 7-invariant set; EXTEND `run.ts` to build the N-league world + default to 30y
- [ ] EXTEND `tests/.../career.golden.test.ts` to the multi-league world; commit new golden fixture
- [ ] Framework install: none (jest already configured). Add `expo-sqlite` (prod) + optionally `better-sqlite3` (dev) only for the persistence-split slice.

## Security Domain

> `security_enforcement` is not set in config.json (absent → treated as enabled). This is a single-player, offline, no-server, no-network game; the attack surface is minimal and largely inherited from Phase 1 (Security V5 input validation already applied to player names).

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No accounts, no auth (offline single-player). |
| V3 Session Management | no | No sessions. |
| V4 Access Control | no | No multi-user; the save is the player's own (no integrity boundary to defend in Phase 2). |
| V5 Input Validation | yes | Continue Phase-1's pattern: ALL persisted shapes validated via Zod (`SaveEnvelope`/v2). Player-typed name already constrained by `RawPlayerName` regex. New content (league/star JSON) validated by Zod on load (`leagueProvider`/content schemas). |
| V6 Cryptography | partial | Existing `expo-crypto` checksum on the save envelope (corruption detection, not a security boundary). Do NOT hand-roll crypto; reuse the existing `checksum.ts`. |

### Known Threat Patterns for this stack
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Real-name leakage into public bundle (legal release blocker) | Information Disclosure | Dual-name resolver redirect + `*.private.json` sidecars + `realname-sweep` in CI (Pitfall 6). The #1 "security"-class risk in this domain. |
| Save tampering for unearned outcomes | Tampering | Out of scope for single-player Phase 2 (no integrity boundary; the save is the player's own — PITFALLS.md security table). Checksum detects *corruption*, not malice. |
| Untrusted content JSON corrupting load | Tampering | Zod-validate all content + saves on load; never trust shape. |
| PII (custom player name) in logs/analytics | Information Disclosure | No analytics in Phase 2; when added (Phase 7), strip/hash names. Phase 2: never interpolate the raw player name into error strings. |
| Non-determinism via `Math.random()`/`Date.now()` in domain | (integrity of sim) | LOCKED ban (INFRA-02); enforced by golden tests + harness reproducibility. |

## Sources

### Primary (HIGH confidence)
- Existing codebase (single source of truth): `src/persistence/schema.ts`, `src/domain/rng/index.ts`, `src/domain/time/{calendar,tickSeason,tickMatchday,leagueTable}.ts`, `src/domain/match/{oneShotResolver,poisson,playerLine}.ts`, `src/domain/npcs/generateClubSquad.ts`, `src/domain/progression/endOfSeasonDelta.ts`, `src/domain/world/init.ts`, `src/content/{contentProvider,leagueProvider}.ts`, `src/persistence/{saveStore,migrations/index}.ts`, `tools/balance-sim/{run,invariants}.ts`, `tools/realname-sweep/sweep.ts`, `package.json`.
- `.planning/phases/01-.../01-LEARNINGS.md` — RNG resume contract, static-import bundling, prando-float-collapse, 413 KB save, two-MMKV-instance dead-path lesson.
- `.planning/research/ARCHITECTURE.md` — layered domain-core, two-tier match, schema-versioned migration, split-file save, scaling.
- `.planning/research/PITFALLS.md` — #1 real-name leak, #4 world drift, #5 save brittleness, #8 perf/save-size.
- `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md` §Phase 2, `02-CONTEXT.md` — locked decisions D-01..D-40, SC4 invariant lock.
- `CLAUDE.md`, `.planning/research/STACK.md` — `expo-sqlite 16.x/55.x` locked relational store; MMKV-live + SQLite-history rule.
- [Expo SQLite docs](https://docs.expo.dev/versions/latest/sdk/sqlite/) + `npm view expo-sqlite version` → `55.0.16` (verified 2026-05-20, no postinstall).

### Secondary (MEDIUM confidence)
- [Expo SDK 55 changelog](https://expo.dev/changelog/sdk-55-beta) — RN 0.83, New Architecture mandatory, expo-sqlite tagged-template + math-functions updates.
- [expo-sqlite-mock (zfben)](https://github.com/zfben/expo-sqlite-mock) + [Bridging Expo SQLite and Node.js](https://www.amarjanica.com/bridging-the-gap-between-expo-sqlite-and-node-js/) — confirms expo-sqlite cannot run in Node/jest; `better-sqlite3`/mock testing approaches.

### Tertiary (LOW confidence)
- The CD-01..CD-10 numeric constants are starter hypotheses (`[ASSUMED]`), to be tuned by the harness exactly as Phase-1 tuned its match-math constants. No external authority sets these for a fictional sim.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — one new package (`expo-sqlite`), first-party, registry-verified; everything else already installed + golden-tested.
- Architecture / generalization plan: HIGH — Phase-1 primitives are demonstrably league-agnostic; the v1→v2 migration is pre-flagged in the schema.
- RNG / determinism: HIGH on the constraint (resume contract is locked + documented), MEDIUM on the exact name-derivation mechanic (recommended, needs a golden test to confirm).
- Persistence seam: HIGH — the SQLite-can't-run-in-Node limitation is verified; the port pattern mirrors the existing `SaveStore`.
- Harness / INFRA-05: HIGH — extends existing CI-wired harness; the invariant set is LOCKED by the roadmap.
- CD-01..CD-10 numeric formulae: MEDIUM — deterministic algorithms are sound; constants are explicitly tunable via the harness.

**Research date:** 2026-05-20
**Valid until:** ~2026-06-20 (stable stack; re-verify `expo-sqlite` version if Expo SDK 56 is adopted — currently `next=56.0.3`, beta, do NOT adopt per CLAUDE.md).
