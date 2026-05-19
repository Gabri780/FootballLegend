# Architecture Research

**Domain:** Mobile life-simulation game (text/menu UI, single-player, season-based football career)
**Researched:** 2026-05-19
**Confidence:** MEDIUM-HIGH

> Scope: this file answers "how do you structure a BitLife-style football career sim?" It feeds the roadmap by defining component boundaries, data flow direction, build order, save-schema migration strategy, and where the spectator-only match engine sits.

---

## 1. System Overview

A life-sim like FootballLegend is best modelled as a **layered, event-sourced, deterministic simulation** sitting underneath a thin presentation layer. The sim is the source of truth; the UI is a read-mostly projection of it.

```
+---------------------------------------------------------------------+
|                       PRESENTATION LAYER (UI)                       |
|  +------------+ +------------+ +-----------+ +------------------+   |
|  | Hub screen | | Event modal| | History   | | Menu/Nav stack   |   |
|  | (career)   | | (decision) | | timeline  | | (settings/save)  |   |
|  +-----+------+ +-----+------+ +-----+-----+ +---------+--------+   |
|        |              |              |                 |            |
+--------|--------------|--------------|-----------------|------------+
         | dispatch     | dispatch     | read            | read
         v              v              v                 v
+---------------------------------------------------------------------+
|                  APPLICATION LAYER (Store + Selectors)              |
|   +------------------------+   +-------------------------------+    |
|   | Career Store (state)   |<--| Selectors / View models       |    |
|   +-----------+------------+   +-------------------------------+    |
|               | action                                              |
|               v                                                     |
|   +------------------------------------------------------+          |
|   | Command Bus  (advanceWeek, makeChoice, signContract) |          |
|   +-----------+--------------------------+---------------+          |
+---------------|--------------------------|--------------------------+
                | invoke                   | invoke
                v                          v
+---------------------------------------------------------------------+
|                    DOMAIN LAYER (pure simulation)                   |
|   +-------------+ +-------------+ +-------------+ +-------------+   |
|   | TimeEngine  | | EventEngine | | MatchEngine | | WorldSim    |   |
|   | (tick loop) | | (life evts) | | (football)  | | (NPC world) |   |
|   +------+------+ +------+------+ +------+------+ +------+------+   |
|          |               |               |                |        |
|          +-------+-------+-------+-------+----------------+        |
|                  |                                                  |
|                  v                                                  |
|   +-------------------------------------------------------------+   |
|   |   RNG (seeded streams) + Pure reducers + Domain entities    |   |
|   +-------------------------------------------------------------+   |
+---------------------------------------------------------------------+
                                | reads / writes
                                v
+---------------------------------------------------------------------+
|                         DATA LAYER                                  |
|  +----------------+ +----------------+ +-------------------------+  |
|  | Save Store     | | Content Store  | | Telemetry / Analytics   |  |
|  | (career save)  | | (static world  | | (events sink)           |  |
|  | MMKV / SQLite  | |  + event JSON) | |                         |  |
|  +----------------+ +----------------+ +-------------------------+  |
+---------------------------------------------------------------------+
                                |
+---------------------------------------------------------------------+
|                  PLATFORM ADAPTERS (side effects)                   |
|  +-----------+ +-----------+ +-----------+ +-----------+            |
|  | Ads SDK   | | IAP       | | Cloud sync| | Notifs    |            |
|  | (AdMob)   | | (RC/IAP)  | | (iCloud/  | | (push)    |            |
|  |           | |           | | Drive)    | |           |            |
|  +-----------+ +-----------+ +-----------+ +-----------+            |
+---------------------------------------------------------------------+
```

**Read this diagram top-down for control flow, bottom-up for data flow.** Crucially, the domain layer knows nothing about React, AdMob, AsyncStorage or IAP. That isolation is the architecture's load-bearing decision.

---

## 2. Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| **TimeEngine** | Owns the "tick" — advance one week / one season / one match-day. Decides which sub-systems run on this tick (e.g. transfers in summer windows, contract negotiations near expiry). | Pure function `tick(state, rng) -> {state, events[]}`. No async, no I/O. |
| **EventEngine** | Selects and resolves life events from the content library based on weighted conditions; applies choice consequences. | Data-driven: rule table evaluated against current state. |
| **MatchEngine** | Two-tier simulator: (a) aggregate season stats for non-watched matches, (b) play-by-play for late-knockout matches. | Pure deterministic function; weighted attribute math; produces a match record + narrative events. |
| **WorldSim** | Background simulation of the football world — NPC transfers, NPC career arcs, awards, retirements, youth promotions, manager changes. Keeps the world "alive" without the player. | Coarse-grained, cheap per-tick; uses club archetypes and player-tier buckets, not full per-player sim. |
| **CareerStore** | Holds player career state. Single source of truth for UI. | Zustand store (or Redux Toolkit slice) with immer. |
| **WorldStore** | Holds NPC world state (leagues, clubs, NPC players, calendar). Often larger than CareerStore. | Normalized state; loaded from ContentStore at career start, mutated by WorldSim. |
| **SelectorLayer** | Derived view-models (e.g. "current contract", "this season's top scorer", "next decision"). Memoized. | Reselect / Zustand selectors. |
| **CommandBus** | Single entry point for user-driven actions. Validates, calls domain, persists, fires analytics. | Thin dispatch function; one command = one transaction. |
| **SaveStore** | Persists the career — schema-versioned, migration-aware. | MMKV (fast key-value) for hot state; SQLite for history log; snapshot+delta strategy. |
| **ContentStore** | Read-only static content: real-shaped world data, event scripts, names, copy, balancing tables. Bundled in the app + optional OTA pack. | JSON files (compressed) + a content version. |
| **AdsAdapter** | Thin facade around AdMob/AppLovin. Exposes `showInterstitial()`, `showRewarded()`. No game logic inside. | Native module wrapper; testable via interface. |
| **IAPAdapter** | Wraps RevenueCat/native IAP for the premium "remove ads" upgrade. | RevenueCat is the pragmatic default. |
| **CloudSyncAdapter** | iCloud (iOS) / Google Drive (Android) backup of the save blob. Conflict resolution by `lastSavedAt`. | `react-native-cloud-storage` style library. |
| **AnalyticsAdapter** | Receives a stream of domain events (already emitted), forwards to provider. | Firebase Analytics or PostHog — sink-only. |

---

## 3. Recommended Project Structure

Cross-platform single codebase (React Native + Expo is the strong default for a text-and-icons mobile game — see STACK.md). The folder layout enforces the layering:

```
footballlegend/
├── app/                          # Expo Router entry (screens)
│   ├── _layout.tsx
│   ├── (career)/                 # in-career screens
│   │   ├── hub.tsx               # main career screen
│   │   ├── event.tsx             # event/decision modal
│   │   ├── history.tsx           # virtualized timeline
│   │   ├── stats.tsx
│   │   ├── world/                # browse leagues/clubs
│   │   └── match/                # spectator match screen
│   ├── (meta)/
│   │   ├── new-career.tsx
│   │   ├── settings.tsx
│   │   └── cloud.tsx
│   └── index.tsx                 # title / load
│
├── src/
│   ├── ui/                       # presentational components (dumb)
│   │   ├── primitives/           # Button, Text, Icon, ListRow
│   │   ├── event/                # EventCard, ChoiceList
│   │   ├── stat/                 # StatBar, AttributeRing
│   │   └── theme/
│   │
│   ├── stores/                   # APPLICATION layer
│   │   ├── careerStore.ts        # player career slice
│   │   ├── worldStore.ts         # world / NPC slice
│   │   ├── uiStore.ts            # transient UI state
│   │   ├── selectors/            # memoized derivations
│   │   └── commands/             # CommandBus + command handlers
│   │
│   ├── domain/                   # DOMAIN layer — pure, no RN imports
│   │   ├── time/                 # TimeEngine, calendar, season cycle
│   │   ├── events/               # EventEngine, condition DSL, resolver
│   │   ├── match/                # MatchEngine (aggregate + play-by-play)
│   │   ├── world/                # WorldSim (NPC transfers, awards)
│   │   ├── systems/              # life subsystems
│   │   │   ├── relationships.ts
│   │   │   ├── money.ts
│   │   │   ├── image.ts
│   │   │   └── health.ts
│   │   ├── career/               # contracts, transfers, callups
│   │   ├── entities/             # Player, Club, League, Contract, ...
│   │   ├── rng/                  # seeded RNG streams
│   │   └── index.ts              # public domain API
│   │
│   ├── content/                  # CONTENT (data-driven assets)
│   │   ├── world/                # leagues.json, clubs.json, npcs.json
│   │   ├── events/               # life event scripts (one file per pack)
│   │   ├── copy/                 # i18n strings (English v1)
│   │   ├── balance/              # tuning tables (XP, prestige, money)
│   │   └── version.ts            # content version constant
│   │
│   ├── persistence/              # DATA layer
│   │   ├── saveStore.ts          # MMKV/SQLite read/write
│   │   ├── migrations/           # 001_initial.ts, 002_add_x.ts, ...
│   │   ├── schema.ts             # zod schemas per version
│   │   └── cloud.ts              # iCloud/Drive sync adapter
│   │
│   ├── platform/                 # PLATFORM ADAPTERS (side effects)
│   │   ├── ads/                  # AdMob wrapper
│   │   ├── iap/                  # RevenueCat wrapper
│   │   ├── analytics/            # Firebase/PostHog
│   │   ├── notifications/
│   │   └── haptics.ts
│   │
│   └── lib/                      # cross-cutting utilities
│       ├── id.ts                 # ULID/UUID
│       ├── format.ts             # money, dates
│       └── log.ts
│
├── tools/                        # DEV-ONLY tooling
│   ├── content-editor/           # web tool for editing event JSON
│   ├── balance-sim/              # CLI: run 10k careers, dump stats
│   └── rename-pass/              # real-names -> fictional-names converter
│
├── tests/
│   ├── domain/                   # property + golden tests, fully deterministic
│   ├── persistence/              # migration round-trip tests
│   └── e2e/                      # Detox/Maestro
│
├── assets/                       # fonts, icons, splash
└── app.json / eas.json           # Expo config
```

### Structure Rationale

- **`src/domain/` is sacred.** It must not import from `app/`, `src/ui/`, `src/stores/`, `src/platform/`, or React. Enforced with a lint rule (e.g. `eslint-plugin-boundaries`). Reason: this is what makes the sim testable, deterministic, replayable, and easy to refactor for v2.
- **`src/content/` separate from `src/domain/`.** Content is data; domain is the engine that consumes it. Lets the writing/balance team work without touching code, and enables OTA content packs later.
- **`src/stores/` is the only place stateful glue lives.** UI dispatches to commands; commands call domain; commands write to stores. UI subscribes to selectors only.
- **`src/persistence/migrations/` is append-only.** One numbered file per schema change. Migrations run on load; never reach back and edit an old migration.
- **`tools/` directory is real.** A content editor, a batch career simulator, and a rename pass are not nice-to-haves — they will save the project. Build them small but build them early.

---

## 4. Architectural Patterns

### Pattern 1: Deterministic Pure-Domain Tick

**What:** Every state transition in the domain is `(state, input, rng) -> (state, events[])` with no I/O, no side effects, no Date.now(), no Math.random(). Time is injected. RNG is injected as named streams.

**When to use:** Always, for any function under `src/domain/`. This is the cornerstone.

**Trade-offs:**
- (+) Replayable: log inputs+seed, replay any career — gold for QA, support and cheat detection.
- (+) Testable: golden snapshot tests; property tests; balance simulator can run 10k careers headlessly.
- (+) Deterministic: same seed -> same career, makes bug reports reproducible.
- (-) Discipline cost: developers cannot be lazy about `Math.random()` or `new Date()`.

**Example:**
```ts
// src/domain/time/tickWeek.ts
export function tickWeek(
  state: WorldState,
  rng: RngBundle, // { life, match, transfers, world }
): TickResult {
  const events: DomainEvent[] = [];
  const s1 = advanceCalendar(state);
  const s2 = runScheduledMatches(s1, rng.match, events);
  const s3 = rollLifeEvents(s2, rng.life, events);
  const s4 = stepNpcWorld(s3, rng.world, events);
  return { state: s4, events };
}
```

### Pattern 2: Event-Sourced Career Log

**What:** Every domain event (signed contract, scored hat-trick, divorced, won Ballon d'Or) is recorded immutably to an append-only event log. Current state = snapshot + replay of events since snapshot.

**When to use:** For career history, achievements, the BitLife-style "story so far" view, and analytics. Not for moment-to-moment UI state.

**Trade-offs:**
- (+) The "story" UI (a virtualized timeline) becomes trivial: it's just rendering the log.
- (+) Save corruption recovery: re-derive state from log.
- (+) Migrations easier: events are smaller and more stable than full state.
- (-) Log grows over time — needs periodic snapshot+compaction (e.g. every season).

**Example:**
```ts
type DomainEvent =
  | { kind: 'CONTRACT_SIGNED'; clubId: string; weeklyWage: number; ts: GameDate }
  | { kind: 'GOAL_SCORED'; matchId: string; minute: number }
  | { kind: 'CHILD_BORN'; partnerId: string; childId: string }
  | { kind: 'INJURY';     severity: 'minor'|'major'|'career-ending' }
  | ...;
```

### Pattern 3: Two-Tier Match Simulation

**What:** The MatchEngine has two modes:
1. **Aggregate (cheap)** — closed-form math over team strength + player attributes -> result + box-score stats. Runs for every league/cup match in the world that the player is not watching live.
2. **Play-by-play (rich)** — minute-by-minute simulation that emits narrative events (chance, save, goal, card, sub). Runs only for: matches the player is in during late knockouts (Champions League R16+, World Cup R16+, Euros R16+), per the PROJECT spec.

**When to use:** Aggregate is the default; the live mode is opt-in by competition stage + player participation.

**Trade-offs:**
- (+) Performance: thousands of NPC matches per week resolve in milliseconds.
- (+) Drama: the moments that matter get full narration.
- (-) Two code paths to keep consistent (a goal in aggregate and a goal in live must mean the same thing statistically). Mitigated by sharing the underlying attribute-weight tables.

The MatchEngine **lives client-side** (no server). It is pure and deterministic; given the same seed + state it produces the same result. This satisfies the offline F2P constraint and removes server cost. Cheat resistance comes from the fact that the entire game is single-player — there is nothing to cheat against; the save is the player's own. Mild integrity (achievements, leaderboards if added later) can be defended by checksum + replay validation server-side, deferred.

### Pattern 4: Data-Driven Event Scripts with Condition DSL

**What:** Life events are JSON, not code. A small condition DSL lets non-engineers express "fires when player is married AND age > 28 AND public_image < 40 AND has_active_scandal == false". Consequences are also declarative ("decrement health by 5, +200k to bank, set partner.mood = angry").

**When to use:** For the thousands of life events that drive variety. Keep complex bespoke set-pieces (e.g. "World Cup final loss") as code, but for the long tail, data wins.

**Trade-offs:**
- (+) Writers can ship events without engineering review.
- (+) Balance tweaks are config changes, hot-reloadable.
- (+) Localizable: copy lives next to the event.
- (-) The DSL itself is a product — must be designed, documented, validated.
- (-) Static type safety is harder; you need a runtime validator (zod) on load.

**Example:**
```json
{
  "id": "evt.partying.club_night_after_loss",
  "weight": 8,
  "when": {
    "all": [
      { "lastMatch": "loss" },
      { "stat": "public_image", "lt": 60 },
      { "age": { "gte": 18, "lte": 32 } }
    ]
  },
  "copy": "evt.partying.club_night_after_loss.body",
  "choices": [
    {
      "id": "go_out",
      "copy": "evt.choice.go_out",
      "effects": [
        { "stat": "health",       "delta": -3 },
        { "stat": "public_image", "delta": -4, "if": { "roll": 0.3 } },
        { "flag": "set", "key": "partying_streak", "delta": 1 }
      ]
    },
    { "id": "stay_in", "copy": "evt.choice.stay_in", "effects": [
      { "stat": "health", "delta": +1 }
    ]}
  ]
}
```

### Pattern 5: Ports & Adapters for Side Effects

**What:** Domain emits `DomainEvent[]` from each tick. The application layer routes them to **adapters**: AdsAdapter (maybe show interstitial), AnalyticsAdapter (forward to provider), NotificationsAdapter (schedule a push for tomorrow's match), SaveStore (persist). The domain never imports an SDK.

**When to use:** For every external integration. This is non-negotiable for testability.

**Trade-offs:**
- (+) Ad SDK updates, analytics provider swaps, cloud-save backends, IAP backend (e.g. RevenueCat) — all become local changes.
- (+) Tests run in Node without any RN/native module mocking.
- (-) Small upfront cost defining the interfaces.

### Pattern 6: Schema-Versioned Save + Forward-Only Migrations

**What:** Save file format = `{ schemaVersion: number, content: ... }`. Every change bumps `schemaVersion` and adds a migration. On load: detect version, run all migrations in order to current. Migrations are forward-only and append-only. Old saves never re-saved in old format.

**When to use:** Required from day one — even pre-launch saves are precious during balancing/testing.

**Trade-offs:**
- (+) Players never lose careers across updates (worst possible review reason).
- (+) Migration tests are isolated and easy.
- (-) Migration history grows; periodically write a "compact migration" that fast-paths very old saves through.

**Example:**
```ts
// src/persistence/migrations/index.ts
export const migrations: Migration[] = [
  { from: 1, to: 2, run: addContractClausesField },
  { from: 2, to: 3, run: splitRelationshipsIntoPartnersAndAffairs },
  { from: 3, to: 4, run: renameClubsForLegalCompliance },
];

export const CURRENT_VERSION = 4;
```

---

## 5. Data Model (Domain Entities)

```
Calendar (singleton) ── owns ──> GameDate (week, season)
       │
       └─ schedules ──> MatchFixture (clubA, clubB, competition, when)

Player (you)                              NpcPlayer (everyone else)
  │                                          │
  ├─ Attributes  (pace, finishing, ...)      ├─ Attributes (tier-bucketed)
  ├─ Stats       (career totals)             ├─ Stats     (career totals)
  ├─ Contract*── current ─> Contract ── with ─> Club ── in ─> League
  ├─ Body        (fitness, injuries, age)    ├─ Body
  ├─ Mind        (mental, morale)            └─ ...
  ├─ Image       (public reputation, fans)
  ├─ Money       (bank, salary, taxes, assets[])
  └─ Family
       ├─ Partner?              ── Relationship
       ├─ Lover[] ("amantes")   ── Relationship (hidden)
       └─ Child[]               ── Relationship

Club ── in ──> League ── in ──> Country
  ├─ Squad: NpcPlayer[]
  ├─ Tier (UEFA coefficient-shaped)
  └─ Reputation

Competition (League | DomesticCup | ContinentalCup | NationalTeamTournament)
  └─ Stage[]   (group, R16, QF, SF, F) ── used by ── MatchEngine mode selector

Sponsor ── offers ──> SponsorshipDeal ── tied to ──> Player.Image bracket
MediaEvent (interview, scandal, magazine cover) ── modifies ──> Image
Asset (house, car, yacht, watch, business) ── lives in ──> Money.assets

CareerEventLog: DomainEvent[]   // event-sourced history
```

### State Layout — One Save vs Split Files

Recommendation: **One logical save per career, physically split into a few files for performance.**

| File | Contents | Why |
|------|----------|-----|
| `save.meta.json` | Career id, name, current age/season, schema version, last-saved timestamp, screenshot of stats | Loadable cheaply for the "load career" screen. |
| `save.career.bin` | Player entity + family + assets + sponsors + active contracts. MMKV blob. | Hot state, written every tick. Small (~tens of KB). |
| `save.world.bin` | NPC players, clubs, league tables, transfer history. | Big (~hundreds of KB to a few MB). Written less often; can be regenerated from seed + diffs. |
| `save.log.sqlite` | Event log (CareerEventLog), match summaries, historical season tables. | Append-only, large, indexed for history-screen pagination. |

All four together = one save slot. Slots are numbered (`slot-1/`, `slot-2/`). v1 ships with multiple slots; PROJECT.md says "single career per save" but does not restrict number of slots.

---

## 6. Data Flow

### Per-tick (week advance)

```
User taps "Continue"
    │
    ▼
CommandBus.dispatch(AdvanceWeekCommand)
    │
    ▼
CommandBus
  1. read snapshot of state from stores
  2. call domain: tickWeek(state, rng) -> { newState, events[] }
  3. write newState back to stores (atomic)
  4. write events[] to event log (SQLite)
  5. persist save (MMKV) — throttled
  6. route events[] to side-effect adapters:
        - AnalyticsAdapter.track(events)
        - NotificationsAdapter.schedule(events)
        - AdsAdapter.maybeShowInterstitial(tickCount)
    │
    ▼
Stores notify subscribers
    │
    ▼
UI re-renders (selectors recompute)
```

### Decision Flow (life event)

```
EventEngine selects event during tick
    │
    ▼
event added to state.pendingDecisions[]
    │
    ▼
UI hub screen reads pendingDecisions
    │
    ▼
Event modal opens, user picks choice
    │
    ▼
CommandBus.dispatch(ResolveDecisionCommand(eventId, choiceId))
    │
    ▼
EventEngine.applyChoice(state, eventId, choiceId, rng) -> { state, events[] }
    │
    ▼
[same persist+route path as above]
```

### Match Flow (spectator)

```
Tick schedules a match the player is in, in a late knockout stage
    │
    ▼
state.matchToWatch = matchId    (flag, not auto-played)
    │
    ▼
UI prompts "Watch the match?" — player taps "Yes"
    │
    ▼
CommandBus.dispatch(PlayMatchLiveCommand(matchId))
    │
    ▼
MatchEngine.playLive(state, matchId, rng.match)
   yields minute-by-minute events to a stream
    │
    ▼ (UI subscribes to stream and renders minute-by-minute)
    ▼
Match finishes -> result+events written -> normal tick resumes
```

If the player skips, `MatchEngine.playAggregate(state, matchId, rng.match)` runs synchronously and the result is appended to events. Both modes share the same RNG stream so the result distribution is statistically consistent.

---

## 7. Scaling Considerations

Single-player, offline-first. "Scale" here means **content scale, career-length scale, and device scale**, not concurrent users.

| Scale | Architecture Adjustments |
|-------|--------------------------|
| **MVP: 1 player, 1–3 leagues, 20-year career** | Everything in-memory; full state ~1–3 MB; SQLite for log; AsyncStorage/MMKV for snapshots. Fine. |
| **Mid: 5–8 leagues, 25-year career, 1000s of NPCs** | Move world state to tier-bucketed NPCs (don't simulate every player; simulate club averages and only "named" NPCs near the player). Lazy-load league details on demand. |
| **Heavy: full European football world, 30+ year career, 100k+ event log entries** | Periodic snapshot+compact of event log; archive old seasons to compressed cold storage in SQLite; render history with virtualized lists + cursor pagination. |

### Scaling Priorities (what breaks first)

1. **History/timeline rendering.** Thousands of events in a list -> jank. Fix: `FlatList` with `getItemLayout`, `removeClippedSubviews`, cursor pagination from SQLite, not in-memory.
2. **World simulation cost per tick.** Hundreds of NPC matches per week. Fix: aggregate match engine in tight loops, batched, only "named NPC" players get full attribute sim — everyone else is a tier+form scalar.
3. **Save write latency.** Writing a multi-MB blob every tick stutters on low-end Android. Fix: split save (above), debounce world writes to season-end, hot-write only the player+log.
4. **Cold start.** Bundling thousands of event JSONs increases startup. Fix: bundle as a single packed asset, lazy-decode by category; ship the content version pinned to the binary.

---

## 8. Anti-Patterns

### Anti-Pattern 1: Side Effects Inside Domain

**What people do:** Call `Math.random()`, `Date.now()`, `analytics.track()`, or `AsyncStorage.setItem()` from inside a game system.
**Why it's wrong:** Destroys determinism. Now you cannot reproduce a bug, cannot batch-simulate careers for balancing, cannot unit-test without mocking three SDKs.
**Do this instead:** Inject `rng`, `now`, and an `events: DomainEvent[]` sink. All real side effects happen in the application layer after the tick returns.

### Anti-Pattern 2: God Store

**What people do:** One Redux store with 200 fields, every screen subscribes to the whole thing.
**Why it's wrong:** Every state change re-renders the world. Memoization fights become a way of life.
**Do this instead:** Split by lifecycle: `careerStore` (mutates each tick), `worldStore` (mutates each tick, but huge), `uiStore` (transient, modal open/close, scroll positions). Selectors for derivation, not bare-field subscriptions.

### Anti-Pattern 3: Events Hardcoded in Code

**What people do:** A massive `switch` statement of 800 events with conditions in JS.
**Why it's wrong:** Writers can't contribute. Balance tweaks require redeploys. Localization is painful. Content is the lifeblood of a life-sim — it has to be data.
**Do this instead:** Define a condition+effect DSL, validate with zod on load, write events as JSON. Keep code paths for ~20 bespoke set-pieces.

### Anti-Pattern 4: Coupling Match Engine to UI

**What people do:** The match plays minute-by-minute by setting React state directly from inside the simulation.
**Why it's wrong:** The same engine can no longer run in aggregate mode, in batch tests, or in a balance simulator.
**Do this instead:** Match engine produces an event stream (array or async generator). The UI subscribes. Aggregate mode just consumes the stream synchronously and ignores the timing.

### Anti-Pattern 5: Ads Sprinkled Through Game Code

**What people do:** `if (Math.random() < 0.3) AdMob.show()` inside `signContract()`.
**Why it's wrong:** Game logic now depends on an SDK; impossible to A/B test ad frequency; impossible to test the game offline; violates policy if ad timing affects gameplay rewards.
**Do this instead:** `AdsAdapter.maybeShowInterstitial(context)` lives in the command bus, called *after* a tick completes. Game logic emits a `MAJOR_EVENT_RESOLVED` domain event; the adapter decides whether to show based on its own policy (frequency cap, time since last ad, premium-purchased flag).

### Anti-Pattern 6: One-Big-Save-Blob Re-serialized Every Tick

**What people do:** `AsyncStorage.setItem('save', JSON.stringify(entireState))` after each week. On a 30-year career with full event log, this is megabytes of JSON serialized in the JS thread every tick.
**Why it's wrong:** Frame drops, battery drain, save corruption risk if interrupted.
**Do this instead:** Split files (see §5); use MMKV for hot state (synchronous, native, fast); use SQLite append-only for the log; never re-serialize the log.

### Anti-Pattern 7: Real Names Shipped Accidentally

**What people do:** Ship-build pipeline reads from the same content as dev.
**Why it's wrong:** PROJECT.md explicit: real names are a release blocker.
**Do this instead:** A rename-pass tool in `tools/rename-pass/` reads `content/world/real/*.json` and emits `content/world/release/*.json`. CI fails if the release build references `world/real/`. The fictional pack is what ships; the real pack is dev-only and gitignored or kept private.

---

## 9. Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| AdMob (interstitial + rewarded) | `react-native-google-mobile-ads`; wrapped by `AdsAdapter` | Must integrate UMP SDK for GDPR consent; must integrate ATT prompt for iOS. Ads are tick-anchored, not time-anchored, to feel less invasive. |
| AppLovin MAX (mediation, later) | Mediation through AdMob OR direct via `react-native-applovin-max` | Add only after stable ad revenue baseline; mediation increases revenue but adds complexity. |
| RevenueCat (IAP — premium unlock) | `react-native-purchases`; wrapped by `IAPAdapter` | Single non-consumable: `remove_ads`. RevenueCat is worth it even for one IAP because of restore-purchases, receipt validation, and cross-platform sync. |
| iCloud / Google Drive (cloud save) | `react-native-cloud-storage` (unified API) | Sync the meta+career file (small); regenerate world from seed if needed. Conflict policy: newest `lastSavedAt` wins, but warn the user. |
| Firebase Analytics or PostHog | `AnalyticsAdapter` consumes domain events | Sample heavily; respect opt-out. Track funnel: career-start -> first-contract -> 5-seasons -> retirement. |
| Crashlytics / Sentry | Direct SDK integration in the app shell | Attach `careerId` + `schemaVersion` to all crash reports. |
| Expo Push / native push | `NotificationsAdapter` schedules from domain events | Polite: "Your Champions League final is tomorrow" — only on actual significant events, opt-in. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| UI <-> Stores | Selector subscriptions (read), Command dispatch (write) | UI never touches domain directly. |
| Stores <-> Domain | Stores call pure domain functions; domain returns new state + events | Domain has zero knowledge of stores. |
| Domain <-> Content | Domain imports content via a `ContentProvider` interface | Lets us swap in tiny fixtures for tests and the real pack at runtime. |
| Domain <-> Persistence | Persistence reads state from stores after a tick; never reaches into domain | One-way: state -> disk. |
| Application <-> Platform adapters | All adapters implement an interface; injected at app boot | Lets tests use no-op adapters. |
| Match engine <-> UI (live mode) | Async generator / RxJS-style stream of minute events | UI is a passive consumer; engine controls pacing. |

---

## 10. Build Order (Roadmap Implications)

This is the load-bearing answer for the roadmap. The order is dictated by dependencies:

```
0. Project shell & tooling
   ├─ Expo + TS + linting + boundary rules
   ├─ Test runner + golden-snapshot setup
   ├─ Seeded RNG primitive
   └─ ContentProvider interface (with tiny fixtures)
        │
        ▼
1. Domain core (entities + calendar + RNG)
   ├─ GameDate, Calendar, Season cycle
   ├─ Player, Club, League, Contract entity types
   └─ Pure tick(state) skeleton
        │
        ▼
2. Football world data model + ContentStore
   ├─ Leagues, clubs, NPC players (real, dev-internal)
   ├─ Competition + Stage definitions
   ├─ Fixture generator (calendar-aware)
   └─ Content validation (zod schemas)
        │
        ▼
3. WorldSim (NPC ecosystem) — coarse aggregate
   ├─ NPC transfers in summer windows
   ├─ NPC career arcs (debut, peak, retire)
   └─ Awards, league tables, season summary
        │
        ▼
4. MatchEngine — aggregate mode first
   ├─ Strength + attribute math model
   ├─ Box-score output
   └─ Property tests (a stronger team wins more often, etc.)
        │
        ▼
5. Career & contracts subsystem
   ├─ Offer generation, negotiation, signing
   ├─ National team call-ups
   └─ Career progression hooks
        │
        ▼
6. Life systems (relationships, money, image, health)
   ├─ Each as an independent module
   ├─ Stat schemas + interactions
   └─ Initial event-effect vocabulary
        │
        ▼
7. EventEngine + condition DSL
   ├─ Condition language + evaluator
   ├─ Effect applier
   ├─ Weighted selection
   └─ First ~50 events spanning all systems
        │
        ▼
8. Save/persistence + migrations framework
   ├─ Schema v1 + zod validator
   ├─ Migration runner
   ├─ Split-file save (meta/career/world/log)
   └─ MMKV + SQLite wiring
        │
        ▼
9. UI shell
   ├─ Navigation (Expo Router)
   ├─ Theme + primitives (Text, Icon, ListRow, Button)
   ├─ Hub screen + event modal + history list (virtualized)
   └─ New-career flow
        │
        ▼
10. MatchEngine — play-by-play (live) mode
    ├─ Minute event stream
    ├─ Spectator UI
    └─ Trigger gate (late-knockout + player participates)
        │
        ▼
11. Post-retirement loop + coaching extension
    ├─ Retirement events
    └─ Light coaching career path
        │
        ▼
12. Platform adapters
    ├─ AnalyticsAdapter (early sink, even if no provider yet — buffer)
    ├─ AdsAdapter (AdMob + UMP consent + ATT)
    ├─ IAPAdapter (RevenueCat, remove_ads)
    ├─ NotificationsAdapter
    └─ CloudSyncAdapter (iCloud + Drive)
        │
        ▼
13. Content build-out (the long tail of events)
        │
        ▼
14. Rename pass + legal pre-release
    ├─ tools/rename-pass produces fictional content pack
    ├─ CI guard against real-names assets
    └─ App store metadata + privacy labels
        │
        ▼
15. Beta, balance via tools/balance-sim, ship
```

### Rationale for the order

- **Domain before UI.** A common, costly mistake is to build screens first. Without a working tick + match engine, the UI is mocked, and the moment real data lands every screen is rewritten.
- **Football world before contracts.** Contracts depend on clubs, leagues, valuations, competition prestige. Build the world they live in first.
- **WorldSim before EventEngine for life.** The football world must feel alive even on day one of testing the life events; otherwise tester morale collapses ("nothing is happening around me").
- **Aggregate match before live match.** Aggregate is the more-used path (every NPC match in the world). It also forces the right math model. Live mode is a UI veneer on top of the same math.
- **EventEngine after life systems exist.** Effects need stats to mutate. Building events on top of an unfinished stat model leads to retrofits.
- **Persistence early enough to matter, but after core entities stabilize.** If migrations land at step 8 and the entity model is locked at step 6, you migrate three times during dev instead of fifty.
- **Ads/IAP last among feature work.** UI shell must be stable; ad placement is a tuning problem, not a foundation problem. Also: app-store policy review goes smoother when ads are mature, not exploratory.
- **Rename pass right before submission.** Anything earlier risks the team building muscle memory around real names that leaks into copy.

### Where the spectator-only match engine sits

The MatchEngine is a **pure domain module** (`src/domain/match/`) with two pure entry points: `playAggregate(state, matchId, rng)` and `playLive(state, matchId, rng)`. It is invoked by the **TimeEngine** as part of the weekly tick for every scheduled match in the world, and is invoked by a **command** (`PlayMatchLiveCommand`) when the player chooses to watch a late-knockout match. The UI subscribes to the live engine's event stream but never drives it. This keeps the engine testable in isolation, replayable from a seed, and shared between background simulation and the dramatic player-watched moments.

---

## 11. Save Schema Migration Strategy (explicit answer to the quality gate)

1. Every save begins with `{ schemaVersion: N, ... }`.
2. `CURRENT_VERSION` is a compile-time constant; `src/persistence/migrations/` exports an ordered list of migrations `from -> to`.
3. On load: if `save.schemaVersion < CURRENT_VERSION`, run migrations sequentially. Each migration is a pure `(stateAtV_i) -> stateAtV_{i+1}`.
4. Migrations are **forward-only and append-only**. Never edit a shipped migration; ship a new one.
5. Migrations are unit-tested with golden saves committed to the repo (one per historical version), proving every old save still loads.
6. Failed migrations don't overwrite the original — save is loaded read-only, the user sees a "save needs update — back up?" prompt; if they accept, the migrated save is written under a new filename and the old one is preserved as `.bak` for one release cycle.
7. The event log evolves separately from the snapshot. Snapshot migrations can take a "rebuild from event log" path if a field is derivable from history — this is the safest migration for new-derived fields.
8. Cloud saves are tagged with `schemaVersion` too. If a player runs an older binary against a newer cloud save, we refuse the sync and prompt update. The opposite direction (older save, newer binary) just runs migrations normally.

---

## Sources

- [Bitrise — What App Stores allow with OTA updates](https://bitrise.io/blog/post/what-app-stores-allow-with-ota-updates-apple-and-google-policy-explained) — content vs. native code, store policy.
- [React Native — Optimizing FlatList Configuration](https://reactnative.dev/docs/optimizing-flatlist-configuration) — virtualized lists for the history timeline.
- [pmndrs/zustand on GitHub](https://github.com/pmndrs/zustand) — lightweight store with selectors.
- [Redux Persist on GitHub](https://github.com/rt2zz/redux-persist) — caveats of JSON serialization for game state.
- [Football Manager Guru — How the match engine works](https://www.footballmanagerguru.com/how-football-manager-match-engine-works/) — attribute-driven match simulation reference.
- [WorkTheSpace tweet on FM match engines of varying detail](https://x.com/WorkTheSpace/status/1755937575775195156) — confirms the two-tier (live vs holiday) match-engine pattern is industry standard.
- [Rust Rand Book — Seeding RNGs](https://rust-random.github.io/book/guide-seeding.html) — named-RNG and reproducibility.
- [Reproducibility via fixed-algorithm seeded RNG, ManiSkill docs](https://maniskill.readthedocs.io/en/latest/user_guide/concepts/rng.html) — independent RNG streams for concurrent systems.
- [GameDev.tv — Saving systems and implementation updates](https://community.gamedev.tv/t/what-is-a-good-way-to-implement-saving-system-with-implementation-updates/223573) — save format breakage on data-type changes.
- [bool.dev — Data Versioning and Schema Evolution Patterns](https://bool.dev/blog/detail/data-versioning-patterns) — expand-switch-contract for safe schema evolution.
- [kuatsu/react-native-cloud-storage](https://github.com/kuatsu/react-native-cloud-storage) — unified iCloud + Google Drive cloud save.
- [Async Storage backup docs](https://react-native-async-storage.github.io/async-storage/docs/advanced/backup/) — controlling iCloud backup of local storage.
- [Wikipedia — Entity component system](https://en.wikipedia.org/wiki/Entity_component_system) — for context; ECS is overkill here, used as a "what we are NOT doing" reference.
- [Quora — Difficulty of building a BitLife-like game](https://www.quora.com/How-difficult-would-it-be-to-make-a-mobile-game-like-BitLife-and-how-would-I-put-it-on-the-app-store-after-I-did-so) — practitioner notes on BitLife-style depth vs polish trade-off.

---
*Architecture research for: BitLife-style football life-sim, single-player, cross-platform mobile*
*Researched: 2026-05-19*
