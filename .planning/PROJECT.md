# FootballLegend

## What This Is

A free-to-play mobile game (iOS + Android) where the player controls the entire life and professional career of a footballer. The experience blends BitLife-style text-and-icon menus with a realistic, detailed football world: contracts, transfers, leagues, cups and national teams sit alongside relationships, money, public image and health. Built in English for v1, targeted at football fans worldwide who want to fantasize about living the life of a top player.

## Core Value

Make the player genuinely feel they ARE a footballer — living a realistic, detailed life on and off the pitch, where their career decisions matter.

## Requirements

### Validated

<!-- Shipped and confirmed valuable. -->

(None yet — ship to validate)

### Active

<!-- Current scope. Building toward these. -->

- [ ] Career mode: create a footballer (origin, position, attributes) and play a full career from debut to retirement
- [ ] Season-by-season simulation as the default time loop; entire seasons resolve in summary form
- [ ] Match-by-match simulation for knockout rounds of major tournaments (Champions League, World Cup, Euros from Round of 16 onwards) — spectator-only, no in-match decisions
- [ ] Football world model: real-data-shaped leagues, clubs, cups and national teams (real names during development, fictional names before public release)
- [ ] Transfers & contracts: offers, negotiations, agents, signing bonuses, release clauses, national team call-ups
- [ ] Money & lifestyle system: salary, sponsorships, taxes, buying houses, cars, luxury goods, investments, risk of ruin
- [ ] Relationships & family system: partners, "amantes" (affairs/lovers), marriage, children, divorce, family events
- [ ] Public image system: media, press, social networks, scandals, beefs, sponsorships affected by reputation
- [ ] Health & body system: injuries, recovery, diet vs partying, mental health, surgeries
- [ ] Post-retirement life: continue living until death (BitLife-style) with a simple coaching career path as an option
- [ ] BitLife-style UI: text + icons + menus only, no avatar graphics, mobile-first ergonomics
- [ ] F2P monetization with interstitial/rewarded ads between events and optional premium upgrade to remove ads
- [ ] Cross-platform delivery: single codebase shipping to both iOS App Store and Google Play

### Out of Scope

<!-- Explicit boundaries. Includes reasoning to prevent re-adding. -->

- In-match interactive decisions ("dribble or pass", tactical cards) — player is a spectator during matches; decisions live in life & career layer, not on the pitch. **Sole exception (Phase 5 D-16): the player chooses corner + power on their OWN penalty in a shootout — the single in-match input of the entire game; never in open play, never elsewhere.**
- Player-controlled 2D/3D avatars — visual style is intentionally BitLife (text + icons) for scope and pace
- Multiplayer / online social features — single-player only for v1, complexity reserved for later
- Real licensed names at launch — only used internally during development; all real names swapped for fictional before public release to avoid legal exposure
- Languages beyond English in v1 — Spanish and others come after v1 traction is validated
- Manager-only / club-management gameplay — coaching exists only as a lightweight post-retirement extension, not a primary mode

## Context

- Genre lineage: directly inspired by BitLife's text-based life-sim format, but specialized for the footballer fantasy. Adjacent references the team should be aware of: Soccer Manager Stories, New Star Soccer, Be A Pro modes in FIFA/EA FC, Retro Bowl career mode.
- The differentiator vs BitLife's existing "footballer" job is *depth*: a real-shaped football world (real leagues, clubs, tournaments and calendar logic during dev) plus a richer life-management layer (contracts, real estate, partner+lover dynamic, partying, public image).
- The differentiator vs Soccer Manager / Football Manager: this is NOT a tactics game. Matches are passive. The fantasy is *being* the player, not coaching the team.
- The team wants strong tracking and visibility: explicit roadmap, per-phase artifacts, debt tracking and known-issues per phase, so nothing gets quietly dropped.
- "Real data" during development is for shaping accurate league structures, calendar, club tiers, transfer market dynamics — not for shipping with real names.

## Constraints

- **Tech stack**: Must be cross-platform mobile (single codebase ships to both iOS and Android). Visual demands are minimal (text + icons), so the stack should optimize for fast iteration, low-friction publishing and small binary size rather than graphical horsepower.
- **Visual style**: BitLife-style only — text + icons + menus. No avatar art, no 2D/3D characters. Frees scope but raises the bar on UX, copywriting, event variety and information density.
- **Legal**: No real club, league or player names may ship to stores. All real-data assets stay internal; a rename layer must exist before public release. License exposure is a release blocker.
- **Monetization**: F2P with ads, with an optional one-time premium upgrade to remove ads. No predatory monetization (no lootboxes, no pay-to-win boosts that break career integrity).
- **Localization**: English only for v1, but copy and content systems must be structured for future translation (no hard-coded strings in event logic).
- **Performance**: Must run smoothly on low-end Android devices — this is a global mobile game and the target audience is not on flagship hardware.
- **Scope**: "Solid MVP" — end-to-end career from debut to death is in scope; all four life systems (relationships, money, image, health) must ship; 1–3 major leagues are enough for v1.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Mobile-first cross-platform (iOS + Android together) | Single codebase reduces duplicate work; both stores from day one matches "global audience" goal | — Pending |
| BitLife-style text + icons UI (no avatars) | Lets us ship deep content fast; the fantasy is narrative, not visual | — Pending |
| Season-by-season default with match-by-match in late tournament knockouts | Keeps pace fast (a career fits in one play session arc) but preserves drama at the moments that matter most to football fans | — Pending |
| Spectator-only matches, with one bounded exception: the player's own penalty kick (Phase 5 D-16) | Keeps tech scope small (no match engine UI) and "you are the player, not the coach" framing; the penalty input is the SOLE in-match decision (choose corner + power, outcome still gated by penalty/composure stat + keeper), reinforcing "you ARE the player" at the highest-tension moment without opening open-play decisions | — Pending |
| Real names internally → fictional names before release | Lets us build with realistic football-world structure while avoiding IP risk at launch | — Pending |
| F2P with ads + premium ad-removal upgrade | Standard BitLife-equivalent model, low friction for global audience, no predatory IAPs | — Pending |
| Single career per save + post-retirement life + simple coaching extension | Combines "one meaningful career" feel with BitLife's "play until death" hook and adds replay angle without doubling scope | — Pending |
| English-only v1 | Reaches global market with minimum localization cost; Spanish and others after launch validates | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-05-19 after initialization*
