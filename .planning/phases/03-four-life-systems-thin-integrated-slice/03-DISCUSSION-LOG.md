# Phase 3: Four Life Systems — Thin Integrated Slice - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-21
**Phase:** 3-four-life-systems-thin-integrated-slice
**Areas discussed:** Event engine (rhythm/agency/cascade), Content authoring & condition DSL, Relationships & Public Image, Money & Health, Phase-3 UI seam, Sensitive-content tone
**Language:** Discussion conducted in Spanish at user request; artifacts written in English for downstream agents.

---

## Event engine — rhythm, agency & cascade

| Option | Description | Selected |
|--------|-------------|----------|
| Per-matchday life tick | Life rolls every matchday tap (~34/season) | |
| Coarser life clock | Life batches at coarser milestones | ✓ |
| Football-moment-driven | Life triggered by football events | |
| Hybrid drip + bursts | Low per-tap rate + boundary bursts | |

**User's choice:** Coarser life clock → refined to **Monthly (~calendar month)**.

| Option (granularity) | Description | Selected |
|--------|-------------|----------|
| Monthly | ~9-10 beats/season, anchored to real calendar | ✓ |
| Per-season digest | One life block at season close | |
| Per N matchdays | Every 5-6 matchdays | |

| Option (agency) | Description | Selected |
|--------|-------------|----------|
| Mixed: events + action menu | Reactive events + proactive "Life" tab | ✓ |
| Mostly reactive | Mostly interrupts, few proactive actions | |
| Mostly proactive | Menus to "do things", few random events | |

| Option (cascade) | Description | Selected |
|--------|-------------|----------|
| Explicit & narrated | Step-by-step cause→effect shown | ✓ |
| Implicit (numbers only) | Values move, no narrated chain | |
| Minimal in v1 | Only SC-mandated cascades | |

| Option (arcs) | Description | Selected |
|--------|-------------|----------|
| Stateful arcs | Flags + scheduled follow-ups | ✓ |
| Single-step only | Autonomous events, no memory | |
| Minimal arcs (affair/divorce only) | State only for SC1 arcs | |

| Option (presentation) | Description | Selected |
|--------|-------------|----------|
| Mixed by severity | Big=interrupt, minor=Life-tab badge | ✓ (Claude-chosen) |
| Always interrupt | All as call-up-style modals | |
| Always accumulate | All queue in Life tab | |

| Option (anti-repetition) | Description | Selected |
|--------|-------------|----------|
| Unique vs repeatable + cooldown | Milestone flag + cooldown | |
| Organic gating only (no cooldown) | Conditions avoid repeats | ✓ |
| Category cooldown | Per-category cooldown | |

**Notes:** User added the strongest principle of the phase — events must be **organic / state-grounded on real entities (partner, sponsor, fitness), never arcade popups**. Presentation deferred to Claude → mixed by severity. Anti-repetition: chose organic gating, and added that repetition is solved by **many text variants within one event type** (an event carries a pool of locale-key copy variants).

---

## Content authoring & condition DSL (CONTENT-01 / SC5)

| Option | Description | Selected |
|--------|-------------|----------|
| JSON + Zod + validate command | Hand-write JSON, validate, no CMS/GUI | ✓ |
| JSON + scaffold CLI | Plus a template/autocomplete helper | |
| Ink-like format → compiles to JSON | Friendlier script syntax | |

| Option (DSL shape) | Description | Selected |
|--------|-------------|----------|
| Fixed typed allow-list | Closed set of typed conditions+effects | ✓ |
| Expression mini-language | Evaluable condition strings | |
| Hybrid (expr conditions, allow-list effects) | Middle ground | |

| Option (150 distribution) | Description | Selected |
|--------|-------------|----------|
| Drama-biased | More on relationships/image | |
| Even ~37-38 each | Equal per system | |
| Coverage-driven | Each SC mechanic gets minimum arc | ✓ |

| Option (SC5 boundary) | Description | Selected |
|--------|-------------|----------|
| Adding verbs = engineering task | Compose existing verbs no-review; new verbs by engineer | ✓ |
| Frozen allow-list in v1 | No new verbs during v1 | |
| Free-effect flagged for review | Ad-hoc effect escape hatch | |

**Notes:** Aligned with CLAUDE.md (JSON-in-repo + Zod, no CMS, Ink deferred). Start with a rich allow-list covering all SC mechanics so authors rarely need a new verb.

---

## Relationships & Public Image

| Option (partners) | Description | Selected |
|--------|-------------|----------|
| Procedural with few attributes | Generated, small attribute set | ✓ |
| Fixed authored cast | Hand-written characters | |
| Hybrid (procedural + some special) | Mostly procedural + special NPCs | |

| Option (reputation) | Description | Selected |
|--------|-------------|----------|
| Single 0-100 score | One legible number, gates sponsors | ✓ |
| Single score + qualitative tags | Number + reputation flags | |
| Multi-facet (fan/media/sponsor) | 2-3 sub-scores | |

| Option (children) | Description | Selected |
|--------|-------------|----------|
| Real but bounded impact | Temp form hit + recurring cost + milestones | |
| Mostly flavor/legacy | Minimal numeric impact | ✓ |
| Light raising sim | Children grow with own state | |

| Option (image loop) | Description | Selected |
|--------|-------------|----------|
| Proactive social + fame-amplified scandals | Posting menu + fame-scaled fallout | |
| Reactive only (no proactive posting) | Image moves via events you receive | ✓ |
| Proactive social WITHOUT fame amplification | Posting but fixed scandal impact | |

| Option (affair discovery) | Description | Selected |
|--------|-------------|----------|
| Cumulative exposure risk | Rises with fame/frequency/duration | ✓ |
| Fixed roll per event | Fixed discovery probability | |
| Scripted discovery | Predefined reveal point | |

| Option (beef) | Description | Selected |
|--------|-------------|----------|
| Arc with named D-31 rival | Real persistent-roster rival | ✓ |
| Generic/procedural beef | Ad-hoc rival | |
| Simple reputation flag | No event arc | |

| Option (divorce) | Description | Selected |
|--------|-------------|----------|
| Proportional split + alimony, scaled | Length/no-prenup scaled, risk-of-ruin path | ✓ |
| Fixed % cost | Simple one-off percentage | |
| Prenup as prior decision | Adds prenup choice at marriage | |

| Option (family events) | Description | Selected |
|--------|-------------|----------|
| Light periodic decision moments | Parents/siblings/deaths, mostly emotional | ✓ |
| Flavor/legacy only | Minimal impact | |
| Mini family sub-system | Per-relative tracking | |

**Notes:** Image is reactive-only but scandals stay fame-amplified (LIFE-IMG-04 requires it). User added a **hidden partner "jealousy/suspicion" attribute** modulating affair-discovery. On the partner attribute set (asked at close): confirmed 4 visible (affection, fame, spend, personality archetype) + 2 hidden (jealousy, loyalty), and **added a 5th visible "wants children (yes/no)"**.

---

## Money & Health

| Option (economy) | Description | Selected |
|--------|-------------|----------|
| Lean real ledger | Income − (tax + lifestyle + upkeep + family) | ✓ |
| Simplified accumulator | Salary − big one-off costs | |
| Detailed (per-country tax, many lines) | Max financial realism | |

| Option (assets/investments) | Description | Selected |
|--------|-------------|----------|
| Real but bounded | Houses/cars/luxury + risk/reward investments | ✓ |
| Luxury spend only | No resale/investment | |
| Investments yes, assets flavor | Focus financial risk | |

| Option (sponsorships) | Description | Selected |
|--------|-------------|----------|
| Reputation-gated tiers, pay over time, break on collapse | Core Image→Money cascade | ✓ |
| Single global sponsorship | One scaling deal | |
| Portfolio + fictional named brands | Named brands for color | |

| Option (injuries) | Description | Selected |
|--------|-------------|----------|
| Real absence + form/fitness hit + recovery | Miss matchdays, integrates with D-19 | ✓ |
| Form penalty only | Keep playing | |
| Real absence + early-return decision | Risk a relapse to play | |

| Option (lifestyle) | Description | Selected |
|--------|-------------|----------|
| Compounding habits/actions | Modulate attrs/injury/aging | ✓ (re-scoped) |
| Event-only | No sustained habits | |
| Habits + visible fitness meter | Explicit condition meter | |

| Option (mental health) | Description | Selected |
|--------|-------------|----------|
| Meter with SOFT effects | Soft form modulation + events | ✓ |
| Event-only (no meter) | No persistent value | |
| Meter with stronger effects | Athletically determinant | |

| Option (surgery) | Description | Selected |
|--------|-------------|----------|
| Operate vs conservative, with variance | Cost + outcome variance decision | ✓ |
| Automatic surgery | No decision | |
| Decision + premium clinic | Money buys better odds | |

**Notes:** User added **per-league tax rate** to the ledger; a **hidden, dynamic injury-proneness attribute** (drifts permanently after a bad injury; some players nearly injury-free); and re-scoped lifestyle to be a **social/aesthetic sandbox (party → amantes/paparazzi/scandal), only mild athletic effect** — explicitly to avoid a clean-living min-max meta. Realism over arcade reaffirmed throughout.

---

## Phase-3 UI seam

| Option | Description | Selected |
|--------|-------------|----------|
| Minimal functional UI now, polished shell Phase 4 | Functional Life tab + event modals reusing primitives | ✓ |
| Absolute minimum (test-only) | Near-zero UI until Phase 4 | |
| Build full shell now | Pull Phase-4 shell forward | |

**Notes:** Aligned with MVP mode (each phase = a playable slice) and reuse of the four existing primitives.

---

## Sensitive-content tone

| Option | Description | Selected |
|--------|-------------|----------|
| Tasteful & mature, not explicit | Consequence-driven, 17+ store-safe | ✓ |
| Raw / unfiltered | More explicit/provocative | |
| Soft / family | Avoids the spicy themes | |

**User's choice:** Tasteful & mature **+ subtle/suggestive sexual content permitted** (innuendo/implied, never graphic). Flagged for the Phase-7 PLAT-05 audit.

---

## Claude's Discretion

- Save-schema seam for the four systems (additive vs v2→v3 migration shape).
- Exact DSL verb vocabulary + JSON syntax + content file organization + validation pipeline.
- Event selection model per monthly beat (count + deterministic weighting from the eligible pool).
- All formulas/weights/constants (ledger, tax bands, reputation, affair risk, injury roll + proneness drift, lifestyle, mental coupling, divorce) — tuned against the harness.
- How the monthly life clock interleaves/prioritizes with the matchday tap + window interrupts.
- Whether/which life-system invariants extend the headless harness.
- The concrete "Life" tab UI layout.

## Deferred Ideas

- Prenuptial agreement (marriage-time decision) — Phase 6.
- Multi-faceted reputation sub-scores — Phase 6.
- Light child-raising sim — Phase 6.
- Fictional named sponsor brands — deferred.
- Premium clinic surgery upgrade — deferred.
- Force-early-return injury decision — deferred.
- Proactive social-media posting menu — cut (reactive instead).
- Mental meter with strong/determinant effects — cut (kept soft).
- Creation-time partner orientation choice — schema kept neutral, not built in v1.
