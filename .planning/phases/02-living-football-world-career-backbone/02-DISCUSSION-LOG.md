# Phase 2: Living Football World & Career Backbone - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-20
**Phase:** 02-living-football-world-career-backbone
**Language:** Discussion conducted in Spanish at user request ("en español"); CONTEXT.md kept in English (technical artifact).
**Areas discussed:** Transfer & contract feel, The 5 leagues & where you play, National team & tournaments, Awards & NPC-star world, Save/history size, Club strength & market value, Transfer triggers & agency, International calendar, Continental competition, Tournament structure, Domestic cup & divisions, NPC-star count, Player aging & retirement, Awards selection, Youth regeneration, Creation funnel, Squad role/playing time, Form model, Money magnitudes, Performance bonuses.

---

## Transfer window presentation

| Option | Description | Selected |
|--------|-------------|----------|
| Offer inbox | Batch of offers when market opens; reviewed together; BitLife interrupt rhythm | ✓ |
| Loose individual offer events | Each offer appears as its own event anytime | |
| Always-open market screen | Browse club interest whenever | |

**User's choice:** Offer inbox (→ D-01)

## Negotiation depth

| Option | Description | Selected |
|--------|-------------|----------|
| Single counter-offer | accept / reject / ONE counter; club says yes/no | ✓ |
| Multi-round haggle | several rounds | |
| No negotiation | accept or reject as-is | |

**User's choice:** Single counter-offer (→ D-05)

## Agent quality

| Option | Description | Selected |
|--------|-------------|----------|
| Better terms + more offers | raises wage/bonus + attracts more clubs; takes commission | ✓ |
| Only more offers | affects count, not terms | |
| Unlocks negotiation | enables tools you otherwise lack | |

**User's choice:** Better terms + more offers (→ D-09)

## Contract levers (real player decisions)

| Option | Description | Selected |
|--------|-------------|----------|
| Salary + length + clause | those three real; bonus + perf-bonus shown not deeply negotiated | ✓ |
| Only salary + length | rest auto/background | |
| All five negotiable | all fully negotiable | |

**User's choice:** Salary + length + release clause (→ D-06, D-07)

---

## Which 5 leagues + existing Eredivisie

| Option | Description | Selected |
|--------|-------------|----------|
| Big-5 + Eredivisie 6th | ENG/ESP/ITA/GER/FRA + keep NL1 as playable 6th (reuse Phase 1) | ✓ |
| Big-5 only (replace NL1) | NL1 demoted to ROW | |
| Eredivisie inside the 5 | NL1 counts as one of the 5 | |

**User's choice:** Big-5 + Eredivisie as a playable 6th (→ D-10)

## Where the player can start/transfer

| Option | Description | Selected |
|--------|-------------|----------|
| Any modeled league | free start + free transfer across all modeled leagues | ✓ |
| Start in origin country, transfer free | initial club limited to origin's league | |
| Still start in NL1 | keep current funnel, open others via transfer | |

**User's choice:** Any modeled league (→ D-40)

## "Rest-of-world lower fidelity" meaning

| Option | Description | Selected |
|--------|-------------|----------|
| Clubs + tier + stars only | no playable table/calendar; feeds market + national teams | ✓ |
| Simulated table no detail | final table simulated, never played | |
| Just a player pool | no league structure, only NPCs | |

**User's choice:** Clubs + tier + named stars only (→ D-14)

## Clubs per fully-modeled league

| Option | Description | Selected |
|--------|-------------|----------|
| Real size ~18-20 | authentic; ~5-6x current data | ✓ |
| Uniform trimmed ~16 | bounded data/harness cost | |
| You decide | planner picks | |

**User's choice:** Real size ~18-20 (→ D-11)

---

## National-team call-up presentation

| Option | Description | Selected |
|--------|-------------|----------|
| Decision event | "called up!" interrupt with context, accept/decline | ✓ |
| Automatic notification | auto-selected by form, shown in summary | |
| Player applies | player requests, manager decides | |

**User's choice:** Decision event (→ D-20)

## Multi-eligibility choice

| Option | Description | Selected |
|--------|-------------|----------|
| One team, by origin | derived from origin country; no eligibility sub-system | ✓ |
| One-time choice at debut | pick once if multiple eligible | |
| You decide | planner decides | |

**User's choice:** One team from origin country (→ D-21)

## Qualifiers/tournament fidelity

| Option | Description | Selected |
|--------|-------------|----------|
| Same as league (aggregate) | same low-fi resolver + result + stat line + header | ✓ |
| Tournament summary | resolved as a block, no match-by-match | |
| Records but doesn't play deeply | only minutes/goals + team result | |

**User's choice:** Same aggregate fidelity as league (→ D-22)

## Real tournament cycle anchor

| Option | Description | Selected |
|--------|-------------|----------|
| Fixed base year + real calendar | world starts known year; tournaments on real summers | ✓ |
| Relative cycle | offsets from career start | |
| You decide | planner fixes mapping | |

**User's choice:** Fixed base year + real calendar (→ D-25)

---

## Awards presentation

| Option | Description | Selected |
|--------|-------------|----------|
| End-of-season gala card | ceremony card in season summary, highlights player/rival | ✓ |
| Browseable rankings screen | open palmarès anytime | |
| Just a summary line | one line in season summary | |

**User's choice:** End-of-season gala card (→ D-27)

## Ballon d'Or attainability

| Option | Description | Selected |
|--------|-------------|----------|
| Aspirational but real | only sustained elite seasons compete with NPC stars | ✓ |
| Accessible with good form | one great season suffices | |
| You decide | balancing sets the bar | |

**User's choice:** Aspirational but real (→ D-29)

## How much NPC-world life surfaces

| Option | Description | Selected |
|--------|-------------|----------|
| Highlighted headlines | notable moves as headlines; rest in background | ✓ |
| Only in screens if you look | silent world | |
| Full news feed | every relevant move each season | |

**User's choice:** Highlighted headlines (→ D-30)

## NPC named-star persistence

| Option | Description | Selected |
|--------|-------------|----------|
| Persistent named roster | ~80-150 named stars followed over years; seeds Phase-3 beef | ✓ |
| Aggregates + few faces | only a handful named persistent | |
| You decide | planner sets count | |

**User's choice:** Persistent named roster (→ D-31). Count itself → CD-01 (see below).

---

## Match-history retention

| Option | Description | Selected |
|--------|-------------|----------|
| Your matches detailed + rest aggregated | match-by-match only for player; others season aggregate | ✓ |
| Everything match-by-match | all 6 leagues forever | |
| Season aggregates only | not even player matches kept individually | |

**User's choice:** Player matches detailed + rest aggregated (→ D-35)

## When history migrates to SQLite

| Option | Description | Selected |
|--------|-------------|----------|
| Closed seasons → SQLite | active season in MMKV; flush on close (append-only) | ✓ |
| Everything in SQLite now | MMKV holds only pointers/indexes | |
| You decide | planner picks threshold | |

**User's choice:** Closed seasons → SQLite (→ D-36)

---

## Club-strength model

| Option | Description | Selected |
|--------|-------------|----------|
| Continuous evolving overall | independent rating evolves with results/transfers/aging | (initially) |
| Only fixed tier 1-5 | discrete, hand-tuned | |
| Overall derived from squad | always squad-OVR mean | |
| **Continuous hybrid** | independent rating w/ inertia mean-reverting toward squad strength; tier derived | ✓ |

**User's choice:** User asked *why option 1 beats option 3*. Claude explained: prestige stability across a bad season, decoupling stature/budget from current squad (rich club can rebuild), damping runaway feedback loops, and SC4 "league-strength ordering preserved" being far easier to keep. Recommended the **hybrid** (independent overall mean-reverting toward squad strength). User selected the hybrid. (→ D-16)
**Notes:** Litmus test = "rich club, bad season still bids big."

## Player market value drivers

| Option | Description | Selected |
|--------|-------------|----------|
| OVR + age + form + contract | full formula; tier-appropriate clubs bid | ✓ |
| Only OVR + age | simpler | |
| You decide | planner sets weights | |

**User's choice:** OVR + age + form + contract (→ D-17)

## Young crack → big club mobility

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, if elite performance | "nowhere to the top" power-fantasy preserved | ✓ |
| Gradual tier-by-tier climb | more realistic, less power-fantasy | |
| You decide | balancing sets permeability | |

**User's choice:** Yes, if elite performance (→ D-18)

---

## Offer triggers

| Option | Description | Selected |
|--------|-------------|----------|
| Form + age + contract + clause | combined generator, deterministic | ✓ |
| Only season performance | only stat line matters | |
| You decide | planner sets weights | |

**User's choice:** Form + age + contract + clause (→ D-02)

## Player agency to leave

| Option | Description | Selected |
|--------|-------------|----------|
| Request transfer (market vol.) | raises next-window offer prob/quality at image/relationship cost | ✓ |
| Reactive only | only respond to incoming offers | |
| Request + trigger clause | also push a club to activate clause | |

**User's choice:** Request transfer (→ D-03)

## AI club triggers your release clause

| Option | Description | Selected |
|--------|-------------|----------|
| You decide go or stay | clause unblocks the move; player still negotiates + can stay | ✓ |
| Forced move | accept terms → go; reject → stay | |
| You decide | planner defines flow | |

**User's choice:** Player decides go or stay (→ D-08)

---

## International matches in the season

| Option | Description | Selected |
|--------|-------------|----------|
| Batch at milestones, don't chop league | qualifiers/tournament resolve at clock points | ✓ |
| Real interleaved FIFA breaks | league pauses for 1-2 NT matches | |
| You decide | planner picks interleaving | |

**User's choice:** Batch at milestones (→ D-26)

## Summer tournament placement

| Option | Description | Selected |
|--------|-------------|----------|
| Between seasons (intersection) | in the summer gap between league seasons | ✓ |
| Tail of the season | block before end-of-season summary | |
| You decide | planner fixes clock point | |

**User's choice:** Between seasons (→ D-26)

---

## Continental club competition

| Option | Description | Selected |
|--------|-------------|----------|
| Real aggregate tournament (groups+KO) | qualification by league finish; bracket pre-built for Phase 5 | ✓ |
| Only continental result | probabilistic winner, no bracket | |
| You decide | planner picks depth | |

**User's choice:** Real aggregate tournament (→ D-15)

## National tournament structure

| Option | Description | Selected |
|--------|-------------|----------|
| Realistic groups + knockout | plausible team count; bracket ready for Phase 5 | ✓ |
| Simplified bracket | KO only, fixed set | |
| You decide | planner sets format | |

**User's choice:** Realistic groups + knockout (→ D-23)

## Qualification model

| Option | Description | Selected |
|--------|-------------|----------|
| Group mini-league | nation competes for a spot; player called up to those matches | ✓ |
| Pass/fail aggregate | qualifies-or-not by strength | |
| You decide | planner picks fidelity | |

**User's choice:** Group mini-league (→ D-24)

---

## Domestic cup

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, aggregate KO | per modeled league; counts toward awards | ✓ |
| Not in v1 | defer | |
| You decide | planner decides | |

**User's choice:** Yes, aggregate KO (→ D-13)

## Multiple divisions / promotion-relegation

| Option | Description | Selected |
|--------|-------------|----------|
| One division per league (v1) | top flight only; no playable 2nd division | ✓ |
| Real promotion/relegation | model 2 divisions per country | |
| You decide | planner evaluates budget | |

**User's choice:** One division per league (→ D-12)

## NPC named-star count

| Option | Description | Selected |
|--------|-------------|----------|
| ~3-5 per top club + internationals | targets ~80-150 named | (intent) |
| Only a global top (~50) | smaller set | |
| **You decide / balancing** | exact count to keep the world realistic across decades (retirements, regens, transfers) | ✓ |

**User's choice:** Balancing decides the exact count to sustain a realistic multi-decade world. (→ CD-01)
**Notes:** User explicitly tied the count to retirements + regens + transfers staying realistic over a career. This also surfaced that **youth regeneration must exist** so the world doesn't depopulate (→ CD-02).

---

## Player aging

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, basic peak/decline curve | EOS delta applies real age curve; modulation deferred to Phase 3 | ✓ |
| Defer to Phase 3 | attributes flat in Phase 2 | |
| You decide | planner decides split | |

**User's choice:** Yes, basic curve (→ D-32). **User added:** "could each player have an individual peak age?" → Claude affirmed and adopted **per-player peak age by position + seeded jitter** (GK late, winger early), making the SC4 league-avg-age invariant emergent (→ D-33).

## Player retirement in Phase 2

| Option | Description | Selected |
|--------|-------------|----------|
| No — retirement is Phase 6 | heavy decline = worse offers/fewer call-ups | ✓ |
| Basic age retirement | simple retirement now | |
| You decide | planner decides | |

**User's choice:** No — Phase 6 (→ D-34)

## Which awards ship

| Option | Description | Selected |
|--------|-------------|----------|
| All four | Ballon d'Or + league MVP + Golden Boot + FIFA NT ranking | ✓ |
| BdO + Golden Boot only | two most iconic | |
| You decide | planner picks subset | |

**User's choice:** All four (→ D-28)

---

## Youth regeneration model

| Option | Description | Selected |
|--------|-------------|----------|
| Deterministic per club/tier academy | top clubs produce more talent | (option) |
| Global pool filling gaps | census-target generator | (option) |
| **Balancing decides** | whichever is most balanced/realistic + sustains invariants | ✓ |

**User's choice:** Planner/balancing picks the most balanced + realistic model (→ CD-02)

## Creation funnel with 6 leagues

| Option | Description | Selected |
|--------|-------------|----------|
| Choose league → club | origin suggests default league, doesn't restrict; keeps sub-2-min | ✓ |
| Origin limits initial league | initial club from origin's league only | |
| Flat club search | one search over ~115 clubs, no league step | |

**User's choice:** Choose league → club, origin suggests default (→ D-39)

## Starting club level

| Option | Description | Selected |
|--------|-------------|----------|
| Any club of any league | full agency; debut at giant or minnow | ✓ |
| Only mid/low tier | preserve climb fantasy | |
| You decide | planner decides | |

**User's choice:** Any club of any league (→ D-40)

---

## Squad role / playing time

| Option | Description | Selected |
|--------|-------------|----------|
| Yes: role by OVR vs squad | starter/rotation/bench → minutes → form → call-ups | ✓ |
| Always a starter | no bench risk | |
| You decide | planner decides | |

**User's choice:** Role by OVR vs squad (→ D-19)

## Loans

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, loan as offer type | one-season move for minutes, then return | ✓ |
| Not in v1 | permanent transfers only | |
| You decide | planner decides | |

**User's choice:** Loan as a first-class offer type (→ D-04)

## Money magnitudes

| Option | Description | Selected |
|--------|-------------|----------|
| Realistic € figures | millions €, €/week credible per tier | ✓ |
| Abstract numbers | generic units | |
| You decide | planner sets scales | |

**User's choice:** Realistic € figures (→ D-37)

## Performance bonuses (modeled, not negotiated)

| Option | Description | Selected |
|--------|-------------|----------|
| Goal/assist + titles + milestones | full clause set in model, shown + paid | ✓ |
| Only titles | competition wins only | |
| You decide | planner picks clauses | |

**User's choice:** Goal/assist + titles + milestones (→ D-07)

**Injuries (asked by user inline):** Confirmed NOT needed in Phase 2 — they are LIFE-HEALTH-01 (Phase 3). Phase-2 "form" is a rating-streak signal with no injuries (kept as a phase-boundary item).

---

## Claude's Discretion

- **CD-01** Named NPC-star count + distribution (sustain realistic decades: retirements/regens/transfers; balance vs Ballon d'Or rotation invariant).
- **CD-02** Youth-regeneration model (deterministic academy vs global pool) — most balanced/realistic, must keep the world populated.
- **CD-03** Offer-generation formula + weights.
- **CD-04** Player market-value formula + weights.
- **CD-05** Club-overall evolution math (inertia, mean-reversion rate, inputs).
- **CD-06** Per-position peak-age bands + jitter range.
- **CD-07** Concrete tournament formats (team counts, group sizes, KO rounds) for the three national tournaments + the continental club competition.
- **CD-08** SQLite schema + the MMKV↔SQLite seam + the v1→v2 schema migration.
- **CD-09** Exact 6-league creation-funnel UI shape (search vs scroll for ~115 clubs).
- **CD-10** € economic scales per tier.

## Deferred Ideas

See CONTEXT.md `<deferred>` — injuries/health/lifestyle/mental-health (P3), money/image/relationships/beef systems (P3), multi-round haggle (cut), force-clause tool (cut), multi-eligibility (cut), interleaved FIFA breaks (cut), second divisions + promotion/relegation (cut), full NPC news feed (cut), player retirement + post-retirement + final summary (P6), career-history view (P4), multi-slot save UI (P4).
