# Phase 1: Foundations & First Playable Career - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-19
**Phase:** 1-foundations-first-playable-career
**Areas discussed:** Character creation shape, Attribute model, First-season decision density, Save trigger + resilience

---

## Character creation shape

### Q1.1 — Overall shape of character creation

| Option | Description | Selected |
|--------|-------------|----------|
| Linear funnel, 4-5 screens | Origin → Position → Attributes → Starting Club → Confirm. One choice per screen. | ✓ |
| Single 'roll + edit' screen | All fields pre-rolled, player swaps any value before confirm. Fastest TTFC; lower discoverability. | |
| Card stack with smart defaults | One screen, fields appear as tap-to-reveal cards with sensible defaults. Most BitLife-feeling. | |

**User's choice:** Linear funnel, 4-5 screens
**Notes:** Predictable UX, keeps TTFC budget legible, aligns with BitLife onboarding rhythm.

### Q1.2 — What 'Origin' captures

| Option | Description | Selected |
|--------|-------------|----------|
| Country only | Player picks a country. Drives nationality + future call-up eligibility. | ✓ |
| Country + city | Adds birth city for flavor and home-region storylines later. | |
| Country + family background tier | Adds 'humble/working class/wealthy' tag affecting starting wealth and image hooks. | |

**User's choice:** Country only
**Notes:** Keeps Phase 1 scope tight; birth city / family tier could return later if useful.

### Q1.3 — Starting club selection

| Option | Description | Selected |
|--------|-------------|----------|
| Pick from any club in the single Phase-1 league | Full agency, simple UX, can deliberately pick a tier. | ✓ |
| Auto-assigned by attribute tier | System places strong players at top clubs, weak at bottom. Realistic but removes agency. | |
| Pick a tier, random within tier | Tier choice keeps agency, random pick adds drama. | |

**User's choice:** Pick from any club in the single Phase-1 league

### Q1.4 — Name + age

| Option | Description | Selected |
|--------|-------------|----------|
| Fixed age 17, player types own name (with random suggestion) | BitLife pattern. Single starting age keeps Phase 1 simple. | ✓ |
| Choose age 16-20 + custom name | More agency, but each age changes career-arc length. | |
| Fully random name + fixed age 17 | Fastest TTFC. Loses personalization. | |

**User's choice:** Fixed age 17, custom name with random suggestion

---

## Attribute model

### Q2.1 — Attribute schema

| Option | Description | Selected |
|--------|-------------|----------|
| FIFA-style: 6 main faces + ~30 sub-stats out of 99 | Familiar to football fans. 6 chunky bars front, sub-stats one tap away. | ✓ |
| Football Manager-style: ~50 attributes 1-20 | Maximum sim depth, classic FM pizza chart. Risks BitLife UX info-overload. | |
| Minimal: 8-12 core 1-100 attributes, position-weighted | Cleanest UX, smallest data surface. Less recognizable to football fans. | |

**User's choice:** FIFA-style: 6 main faces + ~30 sub-stats out of 99

### Q2.2 — Starting attribute pool

| Option | Description | Selected |
|--------|-------------|----------|
| Position-weighted preset bands + one 'specialty' boost | Deterministic, easy to balance, identity from minute one. | ✓ |
| Random roll within position bands + reroll button | RNG-driven, fun for replay. Uses one of our first seeded-RNG consumers. | |
| Point buy: distribute N points freely within position constraints | Max agency, adds UI complexity, tempts min-maxing. | |

**User's choice:** Position-weighted preset bands + one 'specialty' boost

### Q2.3 — NPC attribute generation

| Option | Description | Selected |
|--------|-------------|----------|
| Tier-banded deterministic generation from seeded RNG | Club tier (1-5) drives target OVR; players sampled per-position by tier mean+stddev. | ✓ |
| Hand-authored 'named stars' + tier-banded generic fillers | More realism but more content-authoring work; WORLD-05 stars belong in Phase 2. | |
| Pure stat-curve sample, no club tiers in v1 | Simplest; loses 'top clubs feel different' texture. | |

**User's choice:** Tier-banded deterministic generation from seeded RNG

### Q2.4 — Player development in season 1

| Option | Description | Selected |
|--------|-------------|----------|
| Simple end-of-season delta, no in-season changes | Single tick per season. Aging curve from Phase 3 plugs into same hook. | ✓ |
| Per-match micro-adjustments visible in-season | More 'alive' but creates micro-drama, UI churn, save churn. | |
| Frozen for Phase 1, development arrives later | Cleanest scope cut but kills core fantasy even in MVP. | |

**User's choice:** Simple end-of-season delta, no in-season changes

---

## First-season decision density

### Q3.1 — Decision moments per season

| Option | Description | Selected |
|--------|-------------|----------|
| 5-10 per season (one every ~3-4 matches) | Story-feeling pace. Phase 1 could author these without scaling content yet. | |
| 15-25 per season (one most weeks) | Denser, closer to BitLife. Risks accidentally building Phase 3's EventEngine. | |
| 1-3 per season (only big career hinges) | Sparse: contract renewal, ranking, maybe one injury. Easiest to ship. | ✓ |

**User's choice:** 1-3 per season (only big career hinges)
**Notes:** Deliberately scope-disciplined. Keeps the EventEngine + condition DSL inside Phase 3.

### Q3.2 — Which hinges in season 1 (multi-select)

| Option | Description | Selected |
|--------|-------------|----------|
| End-of-season contract decision | Natural test of CAR-01…CAR-02, no full transfer market needed. | ✓ |
| Mid-season injury moment | Hard-coded injury card. Could be skipped to keep Phase 1 minimal. | |
| End-of-season club ranking summary | Not a decision — the SC2 summary card itself. Ships regardless. | ✓ |
| Manager call-up note (national team) | Wait for Phase 2's national-team system. | |

**User's choice:** "Tu recomendaació" (Spanish: "Your recommendation") → taken as: contract decision + ranking summary; skip injury and call-up.
**Notes:** User deferred to Claude's recommendation. Final: 1 real fork (contract) + always-shipping summary card.

### Q3.3 — Season pacing granularity

| Option | Description | Selected |
|--------|-------------|----------|
| One tap = one matchday + week summary | ~38 taps for 38-game season. Steady rhythm. | ✓ |
| One tap = whole month, brief month digest | Faster but feels like an idle ticker. | |
| Auto-advance toggle (off by default), one tap per match when on manual | More UX surface area; belongs in Phase 4 UI shell. | |

**User's choice:** One tap = one matchday + week summary

### Q3.4 — Per-match week summary content

| Option | Description | Selected |
|--------|-------------|----------|
| Result + your stat line + 1 flavor line | Captures spectator-of-your-own-career vibe with minimal engine work. | ✓ |
| Result only + your rating | Most minimal. Loses goals+assists per match that players will immediately want. | |
| Result + full stat line + league position delta + full league table sub-screen | Closer to FM-on-mobile; better as Phase 4 polish. | |

**User's choice:** Result + your stat line + 1 flavor line

---

## Save trigger + resilience

### Q4.1 — When the game writes a save

| Option | Description | Selected |
|--------|-------------|----------|
| On every state change, debounced to ~1s | Zustand mutation → debounce → MMKV write. Standard Zustand persist idiom. | ✓ |
| Only at natural breakpoints | Fewer writes; lose anything inside an unsubmitted modal. | |
| Both: debounced + 'hard save' at breakpoints | Belt-and-braces. Slightly more code. | |

**User's choice:** On every state change, debounced to ~1s

### Q4.2 — Number of save copies on disk

| Option | Description | Selected |
|--------|-------------|----------|
| 1 active save + 1 rotating backup | Phase 4 owns multi-slot UX (PERS-01); 1 backup mitigates Pitfall #5. | ✓ |
| Active save only | Single bad write bricks the career. Bad trade. | |
| Active + 2 rotating backups | Max resilience; overkill while career has one slot. | |

**User's choice:** 1 active save + 1 rotating backup

### Q4.3 — Storage medium for Phase 1

| Option | Description | Selected |
|--------|-------------|----------|
| MMKV only for Phase 1, SQLite arrives later | Phase 1 career data fits in MMKV. SQLite plumbing deferred. | ✓ |
| MMKV for settings + pointers, SQLite for the career save itself | Future-proof against late-career save size; premature now. | |
| Single JSON file on the filesystem (expo-file-system) | Most portable for debugging; slower; mismatch with research stack. | |

**User's choice:** MMKV only for Phase 1, SQLite arrives later

### Q4.4 — Behavior on Zod validation failure at load

| Option | Description | Selected |
|--------|-------------|----------|
| Try backup, then friendly 'save unreadable' screen + start-new option | Maps to Pitfall #5: 'refuse cleanly with a friendly message.' | ✓ |
| Auto-recover by stripping unknown fields and continuing | Silently corrupts careers — exact failure mode research warns against. | |
| Crash hard with the stack — surface bugs early | Useful in dev, dangerous in prod. | |

**User's choice:** Try backup, then friendly 'save unreadable' screen + start-new option

---

## Claude's Discretion

Items the user deferred to Claude / the planner (logged in CONTEXT.md `<decisions>` § Claude's Discretion):

- CD-01: Exact starter league.
- CD-02: Sub-stat names + position-to-sub-stat weighting table.
- CD-03: OVR-from-sub-stats formula.
- CD-04: Phase-1 match-outcome math (per-fixture roll parameters).
- CD-05: Headless harness "smoke" invariants for Phase 1.
- CD-06: Specific low-end Android validation device model.
- CD-07: Cloud-save backend posture (pure local in Phase 1, but persistence layer designed for cloud-sync wrapper later).
- CD-08: ID-only naming convention specifics (PES-style city + kit color recommended).
- CD-09: Per-match flavor-line template pool contents.

Also: Q3.2 was explicitly "your recommendation" — the user delegated the multi-select to Claude.

## Deferred Ideas

Captured in CONTEXT.md `<deferred>` section. Highlights:

- Multiple save slots (user-facing UX) — Phase 4 (PERS-01).
- Auto-advance toggle / smart fast-forward — Phase 4.
- Training intensity selector — Phase 3 hook.
- Mid-season injury moment — Phase 3 (LIFE-HEALTH-*).
- National-team call-up — Phase 2 (WORLD-03, CAR-09).
- Birth city / family background tier — possible Phase 3 family events.
- Random "roll + edit" / point-buy creation flows — not selected for v1.
- Per-match micro-attribute adjustments — not selected.
- Full FM-style 50-attribute schema — not selected.
- Active + 2 rotating backups — not selected.
- SQLite for the Phase 1 career save — deferred until career history grows.
- Auto-recover-by-stripping on save validation failure — explicitly rejected.
- Dev-only crash-hard toggle — deferred until Sentry lands in Phase 7.

---

*Audit log for human review. Decisions of record live in `01-CONTEXT.md`.*
