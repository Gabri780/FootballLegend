# Phase 5: Spectator Drama — Live Match Engine - Research

**Researched:** 2026-05-22
**Domain:** Deterministic live-match presentation layer over an aggregate KO resolver (RN/Expo SDK 55, prando named sub-streams, Zod schema, react-navigation modal route, Reanimated 4)
**Confidence:** HIGH (codebase-grounded; all key files read and verified this session)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Trigger ruleset (CAR-03):**
- **D-01 (AUTO-LIVE ON LATE KO):** Auto-switch to live when the player participates in a continental club KO **from R16 onward**, a World Cup KO, a Euros KO, **or a Copa América KO** (D-03). Skip always available.
- **D-02 (OPT-IN ELSEWHERE):** Every other match defaults to **aggregate**. The matchday screen offers a **"watch live" opt-in** on any of the player's own matches (incl. league). Natural Phase-7 rewarded-ad hook.
- **D-03 (COPA AMÉRICA INCLUDED):** Copa KO triggers live too. Minimally extends CAR-03's literal list.
- **D-04 (PLAYER-MUST-PLAY GATE):** If the player's team is in a qualifying KO but the player is **not playing** (injured / not called up / unused sub), the match **resolves in aggregate** — no protagonist, no live.

**Drama model & SC5 (CAR-04/SC5):**
- **D-05 (HYBRID MODEL):** Live = a **presentation layer over the aggregate result**. Final scoreline from the **same aggregate resolver** → SC5 holds by construction. A lightweight layer distributes goals across minutes + synthesizes non-goal beats. Rejected: full 90-tick sim, pure score-first scripting.
- **D-06 (AUTO-PACED BEATS):** Beats auto-time themselves with a dramatic pause; skip always visible. Accessibility-driven minimum dwell required.
- **D-07 (SKIP = QUICK KEY-MOMENTS RECAP, not a hard cut):** Skip shows a fast recap (goals + climax) then the scoreline. Consequences apply identically watched or skipped.

**Player framing & rating (CAR-04/SC2):**
- **D-08 (EARNED PROMINENCE):** Player is one of the team; prominence earned by synthesized involvement. Quiet game → fewer player beats.
- **D-09 (BROAD POSITION-AWARE LIVE RATING):** Starts ~6.0, moves on broad position-weighted contributions. CB/GK rating moves from their own actions. Synthesized line writes the same `PlayerLineV1` shape; stays SC5-consistent.
- **D-10 (PERSISTENT HEADER VALUES):** scoreline (+ crest glyph) + minute clock + live rating + competition·round. ≤5 elements. Tallies in beats, not header.

**Consequences (CAR-04):**
- **D-11 (100% SPECTATOR DURING OPEN PLAY):** Only input is the penalty (D-16).
- **D-12 (ORGANIC CONSEQUENCES):** Injury → Phase-3 injury engine; performance → form/morale; press reacts afterward as a normal reactive image event. Not bolted-on flavor hooks.
- **D-13 (NO PRE/POST FLAVOR HOOKS):** Press-declaration / celebration mini-choices dropped as arcade.

**Penalty shootout (CAR-05):**
- **D-14 (SLOW KICK-BY-KICK):** Dedicated micro-mode, slower pacing, own beat templates.
- **D-15 (PLAYER TAKES BY ORDER):** Player takes a kick if their turn comes up; shootout can end before their turn. Their kick is a max-tension highlighted beat moving the rating significantly.
- **D-16 (SOLE IN-MATCH INPUT — PENALTY ONLY):** On the player's own penalty, choose corner + power. Outcome blends choice + penalty/composure stat + keeper reaction — a good choice does NOT guarantee a goal; must be balanced + realistic. Codebase must structurally prevent generalization.

**Beat copy (SC4) — Claude's discretion:**
- **D-17 (TONE):** Second-person, concise, realistic, BitLife-punchy; intensity rises for big moments.
- **D-18 (VARIETY):** Reuse Phase-3 D-06b: each beat category = a pool of locale-key variants, picked deterministically. All via `t()`; zero real names.

### Claude's Discretion
- **CD-01:** goal-distribution-over-minutes rule + non-goal beat synthesis model (totals never contradict scoreline; 8–15 count reliably hit).
- **CD-02:** how the player's individual live line is synthesized for continental/national matches (which carry only team overall today), `PlayerLineV1`-shaped, SC5-consistent.
- **CD-03:** penalty-resolution math (choice + penalty/composure vs keeper → balanced make/miss) + NPC-kick model.
- **CD-04:** live-screen architecture (interrupt layer vs dedicated route) → **UI-SPEC resolved: dedicated route**.
- **CD-05:** opt-in "watch live" entry point placement + how it flags the resolver to render live without altering outcome → **UI-SPEC resolved: matchday surface**.
- **CD-06:** structural guard keeping D-16 the only in-match input.
- **CD-07:** SC5 1k-match comparison harness in `tools/balance-sim`.

### Deferred Ideas (OUT OF SCOPE)
- Rewarded-ad gating of the opt-in live view (Phase 7).
- Full 90-tick emergent match simulation (cut for SC5 risk).
- Auto-with-tap-to-accelerate beat pacing (cut for pure auto-timed).
- Live mode for matches the player isn't in (cut; no protagonist → aggregate).
- Generalizing in-match input beyond penalties (forbidden, D-16).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| **CAR-03** | Match-by-match live simulation triggers for late KO rounds (Champions from R16, WC KO, Euros KO; +Copa per D-03) — trigger ruleset locked. | §Architecture Pattern 1 (trigger detection), §Pitfall 3 (the resolver does NOT currently surface per-tie player participation — refactor needed), §Validation (SC1 trigger ruleset tests). |
| **CAR-04** | Persistent header (scoreline/minute/rating) + 8–15 second-person beats; spectator-only open play, no in-match decisions (sole exception CAR-05). | §Architecture Pattern 2 (beat synthesis from aggregate scoreline), §Pattern 3 (synthesized PlayerLine), §UI-SPEC dedicated route + structural guard. |
| **CAR-05** | Penalty shootout micro-mode; on player's own penalty choose corner+power (blends choice + penalty/composure + keeper; not guaranteed); never generalized. | §Architecture Pattern 4 (penalty math + NPC model + shootout resolution), §Pattern 5 (structural single-input guard CD-06). |
</phase_requirements>

## Summary

Phase 5 is a **presentation layer**, not a simulation. The aggregate resolver in `src/domain/competitions/tournament.ts` (`resolveAggregateMatch` → one Poisson scoreline per KO tie, deterministic draw tiebreak) already produces the final outcome. SC5 ("statistically consistent over 1k matches") holds **by construction** if the live layer reads that scoreline and only adds *texture* — goal-minute distribution, non-goal beats, a synthesized player line, and a shootout — all drawn from a **new `liveMatch` named sub-stream** seeded by name (zero base-stream draws, mirroring the existing `flavor`-vs-`match` split). The #1 risk is perturbing the existing `rng.match`/`rng.cont`/`rng.intl` streams and breaking every committed golden fixture (Phase-1 LEARNINGS, Pitfall 1).

The single biggest **structural** finding: tournaments (continental + intl) are currently **batch-resolved end-to-end inside `acceptCallup`** (`src/stores/commands/intlWindow.ts`) and `tickSeason.ts` — `resolveTournament` runs the entire group stage + every KO round in one call and returns only the bracket tree. There is **no existing seam where the player's own KO tie is surfaced for live presentation**, and **continental/national matches carry no per-player line at all** (only team overall). Phase 5 must (a) detect *which* tie in the bracket is the player's (D-04 player-must-play gate), (b) intercept that tie's resolution to drive the live screen, and (c) synthesize a `PlayerLineV1` for it. This is a command-layer refactor of the tournament-resolution flow, not just a new screen.

The UI architecture is already resolved by the approved `05-UI-SPEC.md`: a **dedicated modal route** (`LiveMatch`, optional chained `LiveShootout`) over the Carrera stack with `gestureEnabled:false`, suppressing the global `PersistentHeader`, with a structural single-input guard (only `beat.kind === 'player-penalty'` mounts a chooser). Beat copy is a new i18n namespace (likely `live.json`) of locale-key variant pools (D-18, the Phase-3 pattern). Penalty math uses real existing sub-stats (`penalties` under shooting, `composure` under dribbling — both verified present in `SUB_STATS_BY_FACE`).

**Primary recommendation:** Build the live layer as a **pure-domain `buildLiveTimeline(tie, players, rng.liveMatch)` function** (testable headlessly, SQLite-free, importable by `tools/balance-sim`) that takes an already-resolved aggregate tie + the synthesized player line and emits a deterministic `LiveTimeline` (ordered beats + shootout). Wire it in the command layer (`intlWindow.ts` / a new live-match command), navigate to the dedicated route, and persist the synthesized `PlayerLineV1` through the existing `SqliteHistoryStore` path. Never fork the scoreline math.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Final scoreline (KO tie) | Domain (`tournament.ts` `resolveAggregateMatch`) | — | One match-outcome engine (D-05); SC5 by construction. NEVER duplicated. |
| Goal-minute distribution + non-goal beats | Domain (new `liveTimeline.ts`, pure) | — | Deterministic, headlessly testable, harness-importable; reads `rng.liveMatch`. |
| Synthesized player live line | Domain (new, mirrors `playerLine.ts`) | — | Must emit `PlayerLineV1`; SC5-consistent; reused by harness for distribution check. |
| Penalty shootout resolution + penalty math | Domain (new `shootout.ts`, pure) | — | Deterministic; player's choice is an *input parameter*, not RNG. |
| Trigger detection (player in late KO, must-play) | Command (`intlWindow.ts` refactor + new live command) | Domain (bracket walk helper) | Randomness + navigation belong in the command layer (Phase-1 lesson); domain stays pure. |
| Opt-in "watch live" flagging | Command (matchday flow) | UI (matchday surface button) | Flags the resolver to render live without altering outcome (CD-05). |
| Live screen / beat feed / header / chooser | UI (`src/ui/screens/...` new route) | — | Dedicated modal route per UI-SPEC; composes Phase-4 primitives + shell. |
| Auto-pace timing + screen-reader gating | UI (screen controller) | Platform (`AccessibilityInfo`) | Timer in the controller, never per-frame render work (D-18 perf). |
| Synthesized-line persistence | Persistence (`SqliteHistoryStore` via `HistoryStore` port) | Command | Same append-only path league matches use; domain stays SQLite-free (Pitfall 5). |

## Standard Stack

No new external packages required. Phase 5 composes the existing stack verbatim. **`## Package Legitimacy Audit` is therefore N/A — zero new installs.**

### Core (existing, reused)
| Library | Version (installed) | Purpose | Why Standard Here |
|---------|---------|---------|--------------|
| `prando` | (existing `Rng`) | Deterministic seeded PRNG via named sub-streams | Add ONE `liveMatch` sub-stream to `PHASE5_SUBSTREAMS` following the seed-by-name / zero-base-draw rule. [VERIFIED: src/domain/rng/index.ts] |
| `zod` | 4.x | Persisted-shape source of truth | New `LiveTimelineV1` / extended `PlayerLineV1` usage land in `schema.ts`. [VERIFIED: src/persistence/schema.ts] |
| `@react-navigation/native-stack` | 7.x | Modal route for the live screen | UI-SPEC CD-04: dedicated route, `gestureEnabled:false`, presented over Carrera stack. [VERIFIED: src/ui/navigation.tsx] |
| `react-native-reanimated` | 4.x | Beat reveal + rating/scoreline flash | Reuse the EXACT `PersistentHeader` D-07 pattern (`useSharedValue`+`withTiming`+`useAnimatedStyle`, color/opacity only). [VERIFIED: src/ui/shell/PersistentHeader.tsx] |
| `@shopify/flash-list` | 2.x | Beat feed virtualization | Existing FeedEntry pattern; `animateIn={false}` for recycled rows. [CITED: 05-UI-SPEC.md] |
| `react-i18next` | + expo-localization | Beat copy via `t()` variant pools | New `live.json` namespace; `displayName(id)` for all names (INFRA-04). [VERIFIED: src/ui/shell/PersistentHeader.tsx uses useTranslation] |
| `@expo/vector-icons` | (existing `Glyph`) | Beat/control glyphs | Confirm indicative names exist in Ionicons/MaterialIcons before wiring (UI-SPEC flag 6). |
| `expo-sqlite` | 16.x | Synthesized-line persistence | ONLY via `SqliteHistoryStore` (the one file that imports it). [VERIFIED: src/persistence/sqliteHistoryStore.ts] |

### Alternatives Considered (and rejected per CONTEXT)
| Instead of | Could Use | Tradeoff | Verdict |
|------------|-----------|----------|---------|
| Hybrid presentation over aggregate | Full 90-tick discrete-event sim | More emergent, but a second resolution path = SC5 calibration risk + maintenance debt | REJECTED (D-05; deferred) |
| Dedicated route | Phase-4 `InterruptLayer` | Interrupt layer is shaped for a single one-shot decision modal, not a paced scrolling feed | REJECTED (UI-SPEC CD-04) |
| Discrete 3-step power selector | Draggable power slider | Slider = worse a11y, perf, and determinism | REJECTED (UI-SPEC) |

## Architecture Patterns

### System Architecture Diagram

```
SEASON ADVANCE / INTL WINDOW (command layer)
  │
  ├─ tickSeason / acceptCallup resolves competitions via rng.cont / rng.intl
  │     resolveTournament(...) → full bracket tree (groups + KO rounds)   [UNCHANGED outcome]
  │
  ├─ NEW: trigger detection (CAR-03 / D-01..D-04)
  │     • find the player's KO tie in the bracket (continental R16+ / WC / Euros / Copa)
  │     • player-must-play gate (D-04): injured / not called up / unused sub → AGGREGATE (no live)
  │     • opt-in flag (D-02) for any other own match
  │           │
  │           ▼  (only if a qualifying tie + player plays + opt-in/auto)
  ├─ NEW: buildLiveTimeline(tie, homeLine, awayCtx, rng.liveMatch)   [PURE DOMAIN]
  │     • distribute homeGoals/awayGoals across minutes 1..90 (deterministic)
  │     • synthesize 8–15 beats (chances/saves/fouls/cards/injury/sub/tension) — totals ≤ scoreline
  │     • synthesize PlayerLineV1 (D-09/CD-02) from attributes/form/position
  │     • if KO tie drawn → append shootout sub-timeline (kick order, player's turn flag)
  │           │
  │           ▼
  ├─ persist synthesized PlayerLineV1 → SqliteHistoryStore (same path as league matches)
  │
  └─ navigate('LiveMatch', { timeline })  ──────────────►  UI: dedicated modal route
                                                              • LiveHeader (suppresses global header)
                                                              • FlashList beat feed, auto-paced (timer)
                                                              • SkipControl → KeyMomentsRecap → Continue
                                                              • penalty path: ONLY beat.kind==='player-penalty'
                                                                  mounts PenaltyChooser (CD-06 guard)
                                                                    └─ corner+power → resolvePenalty(choice, stats, keeper, rng)
                                                              • Continue applies consequences (injury→Phase3, form, press)
```

### Pattern 1: Trigger detection by walking the resolved bracket (CAR-03)
**What:** After the aggregate tournament resolves, walk `TournamentV2T.knockout` rounds to find the tie containing the player's club (continental) or nation (WC/Euros/Copa), at the qualifying round (R16+ for continental; any KO for national).
**When to use:** Once per resolved tournament, in the command layer.
**Critical finding:** `resolveTournament` resolves the WHOLE bracket in one call and returns only the tree. To present the player's tie *live*, the command must (a) identify the player's club/nation in the entrant pool, (b) locate its tie per round, and (c) gate on D-04. The player's club may be eliminated in the group stage or before R16 — handle "player not in any qualifying KO tie" → no live.
**Example:**
```typescript
// Source: derived from src/persistence/schema.ts BracketRoundV2/BracketTieV2
// + src/domain/competitions/tournament.ts resolveKnockout
const QUALIFYING_CONTINENTAL = new Set(['R16', 'QF', 'SF', 'F']);
function playerLiveTie(t: TournamentV2T, teamId: string, kind: TournamentV2T['kind']) {
  const rounds = kind === 'continental'
    ? t.knockout.filter(r => QUALIFYING_CONTINENTAL.has(r.round))
    : t.knockout; // WC/Euros/Copa: any KO round (D-01/D-03)
  // The FIRST KO round the player's team appears in is the first live match.
  for (const round of rounds) {
    const tie = round.ties.find(x => x.homeId === teamId || x.awayId === teamId);
    if (tie) return { round: round.round, tie };
  }
  return null; // player not in a qualifying KO tie → aggregate only
}
```

### Pattern 2: Goal-minute distribution + non-goal beat synthesis (CD-01)
**What:** A pure function that takes an already-resolved scoreline `{homeGoals, awayGoals}` and produces an ordered beat list of length 8–15, where the *count and minutes of goal beats exactly match the scoreline*. Non-goal beats fill the remaining budget. All draws from `rng.liveMatch`.
**Determinism-safety:** `rng.liveMatch` is a NEW name-derived sub-stream (zero base draws). The aggregate scoreline is computed FIRST from `rng.cont`/`rng.intl`; the timeline only *reads* it — it never re-rolls the outcome. This mirrors the proven `flavor`-vs-`match` split.
**Algorithm sketch (planner to lock the exact constants):**
1. Assign each of the `homeGoals + awayGoals` goals a distinct minute in [1,90] by drawing sorted uniform minutes from `rng.liveMatch` (e.g. draw, scale, sort, de-dupe). Tag each with the scoring side.
2. Choose total beat count `N ∈ [8,15]` deterministically (a draw scaled by match "eventfulness" = goals + position factor). Guarantee `N ≥ goal beats + 2` so there's always texture.
3. Fill `N − goalBeats` non-goal beats by sampling categories (chance / save / foul-card / injury / substitution / tension) with position- and scoreline-aware weights (D-08 earned prominence: more player-action beats when the player's involvement is high). Interleave by minute.
4. Always append a `final-whistle` beat. If the KO tie is drawn (`homeGoals === awayGoals`) → append the shootout sub-timeline (Pattern 4).
**Constraint (CD-01):** beat totals must never contradict the scoreline (e.g. no "you score" beat that would push the player's goals above the team's actual goals — reuse the `resolvePlayerLine` cap-by-team-goals discipline).

### Pattern 3: Synthesized player live line for tournament matches (CD-02)
**What:** Continental/national matches carry only team overall (no squad). Synthesize a `PlayerLineV1` (`{playerId, clubId, minutes, goals, assists, rating}`) for the player from their attributes/form/position, capped by the team's actual goals, written to `SqliteHistoryStore` like league matches.
**What differs from `resolvePlayerLine`:** the league path (`src/domain/match/playerLine.ts`) reads the player from a real squad and the team's goals from the fixture. The tournament path has no squad — the player IS the protagonist by definition (D-04 gate guarantees they play). Mirror the existing finishing/vision-weighted goal/assist sampling and the `6.0 + contributions` rating formula, but:
- Source team goals from the aggregate tie scoreline (player's side).
- The live **rating** must be the SAME value persisted to history AND shown in the header (UI-SPEC flag 8 — no UI-only divergence). Compute it in the domain timeline build, persist it, and have the header read the persisted value.
- D-09 broad position-weighting: a GK/CB rating moves on saves / defensive beats, not just goals. The existing formula is striker-centric (goals×1.2 + assists×0.7) — extend with position-aware contribution terms while keeping it `PlayerLineV1`-shaped and SC5-consistent.
**SC5 reconciliation:** the synthesized line's goal/assist distribution must be statistically consistent with the aggregate `resolvePlayerLine` path (CD-07 harness asserts this).
**Example (the existing pattern to mirror):**
```typescript
// Source: src/domain/match/playerLine.ts resolvePlayerLine (verbatim discipline)
const goalChance = clamp(0, 0.6, finishing / 200);
let goals = 0;
for (let g = 0; g < teamGoals; g++) if (rng.next() < goalChance) goals++; // capped by teamGoals
// rating: 6.0 baseline + contributions, clamped 1..10, one decimal
```

### Pattern 4: Penalty shootout + the D-16 input (CAR-05 / CD-03)
**What:** A pure `resolveShootout` that produces a deterministic kick-by-kick sequence; the player's own kick (when their turn comes up — D-15) takes the player's `{corner, power}` choice as an **input parameter** and blends it with `penalties`/`composure` sub-stats vs a keeper save probability into a balanced make/miss (NOT a guaranteed goal — D-16).
**Penalty math (planner to lock constants):**
- NPC kicks: a base conversion probability (~0.75 realistic) modulated by taker strength vs keeper, drawn from `rng.liveMatch`. No input.
- Player kick: `P(score) = base(penalties, composure) × cornerKeeperFactor(corner, keeperGuess) × powerFactor(power)`. The keeper "guesses" a corner from `rng.liveMatch` (independent of the player's choice — the choice must matter but not be telegraphed). A corner the keeper guessed → lower P(score); a high-power placed shot → higher base but a small mishit risk. Tune so a strong taker with a good choice is ~80–90%, a poor choice ~50–60% — balanced + realistic (D-16).
- The chosen corner/power are NOT RNG — they are inputs from the UI. Determinism: given the same seed AND the same choice, the outcome is identical. (The choice is a runtime input, so a shootout's full determinism is conditional on the recorded choice — persist the choice if a shootout must replay.)
**Verified attributes exist:** `penalties` (shooting face) and `composure` (dribbling face) are both in `SUB_STATS_BY_FACE`. [VERIFIED: src/domain/attributes/schema.ts L24,L26]
**Shootout structure:** standard 5-kick alternating order, then sudden death; the player's slot in their team's order determines if/when they kick (D-15 — shootout can end before their turn).

### Pattern 5: Structural single-input guard (CD-06)
**What:** The codebase must make the penalty the ONLY interactive surface *by construction*, not by convention.
**How (UI-SPEC resolved):** `BeatRow` has NO `onChoice`/input prop — every beat is display-only. The ONLY branch that mounts `PenaltyChooser` is `beat.kind === 'player-penalty'`. A non-penalty beat structurally cannot render an input. Enforce with a test asserting no other beat kind mounts an input surface (UI-SPEC flag 3).
**Domain mirror:** the `LiveTimeline` beat type should make `player-penalty` the only variant carrying a "needs input" marker, so the type system prevents adding a chooser elsewhere.

### Anti-Patterns to Avoid
- **A second match resolver.** NEVER recompute the scoreline in the live layer. Read the aggregate result. (D-05; the #1 SC5 risk.)
- **Drawing live-texture randomness from `rng.match`/`rng.cont`/`rng.intl`.** This perturbs the resolved outcome AND every golden fixture. Use `rng.liveMatch` exclusively. (Pitfall 1.)
- **Sampling RNG in render.** Build the entire timeline in the command/domain layer; the screen replays a static timeline. (Phase-1 lesson — flavor computed in command, never render.)
- **A UI-only rating** that diverges from the persisted `PlayerLineV1.rating`. Compute once, persist, display the persisted value. (UI-SPEC flag 8.)
- **Generalizing input.** No generic `choice` prop on beats. (D-16/CD-06.)

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Match outcome | A live match engine | `resolveAggregateMatch` (existing) | One engine; SC5 by construction (D-05) |
| Deterministic RNG sub-stream | A new PRNG / `Math.random` | `Rng` + a `liveMatch` name-derived sub-stream | Zero base draws keeps goldens byte-identical (Pitfall 1) |
| Player stat line shape | A new line type | `PlayerLineV1` + the `resolvePlayerLine` sampling discipline | History path + SC5 consistency already exist |
| Persisting the line | A new table | `SqliteHistoryStore.appendClosedSeason` `player_match` rows | Append-only, Zod-validated, parameterized; the only SQLite file |
| Value-tick animation | A new animation | The `PersistentHeader` D-07 `useSharedValue`+`withTiming` flash | Inside the proven motion budget; identical look |
| Beat-copy variety | Inline strings / a new system | The Phase-3 D-06b locale-key variant pool, picked from `rng.liveMatch` | i18n + INFRA-04 real-name sweep stay green; deterministic |
| Modal blocking | A custom overlay | A react-navigation modal route with `gestureEnabled:false` + back→Skip | Honors D-08 blocking via navigation (UI-SPEC CD-04) |

**Key insight:** Almost every primitive Phase 5 needs already exists and is battle-tested for determinism. The genuinely *new* work is (1) the trigger-detection + tie-interception refactor of the tournament command flow, (2) the pure `buildLiveTimeline`/`resolveShootout` domain functions, and (3) the dedicated live-screen UI. Everything else is composition.

## Runtime State Inventory

Not a rename/refactor/migration phase in the data sense — but Phase 5 adds new persisted shapes, so the **persistence/migration seam** is relevant:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | A synthesized `PlayerLineV1` for tournament matches will be written to `SqliteHistoryStore.player_match` (new rows for continental/national fixtures — previously these wrote NONE). | Code: extend the history-flush path to include tournament player lines. No migration of existing rows (append-only). |
| New persisted shape | A `LiveTimelineV1` MAY be persisted if a live match must survive a force-quit mid-presentation. **Decision needed (Open Q):** persist the timeline + chosen-penalty, or treat live as ephemeral (rebuild-or-skip on resume since the outcome is already resolved by the aggregate engine). | Schema: if persisted, add `LiveTimelineV1` to `schema.ts` with a version field; else document live as ephemeral. |
| Live service config | None — fully client-side. | None — verified (no server, CLAUDE.md §4). |
| Secrets/env vars | None. | None — verified. |
| Build artifacts | None. | None. |

**The migration seam:** `src/persistence/schema.ts` is the single source of truth. Any new persisted live shape lands there with a version field, additive + forward-only (the established pattern — see `BracketTieV2`/`TournamentV2` which were added additively for exactly this Phase-5 handoff).

## Common Pitfalls

### Pitfall 1: Perturbing an existing RNG stream (THE #1 trap)
**What goes wrong:** Drawing live-texture randomness from `rng.match`/`rng.cont`/`rng.intl`, or adding base-stream draws, shifts every downstream outcome and breaks every committed golden fixture + SC5.
**Why it happens:** It's tempting to "just roll" inside the existing resolution path.
**How to avoid:** Add a `liveMatch` sub-stream to a new `PHASE5_SUBSTREAMS` array in `src/domain/rng/index.ts`, seeded by `hashSeed(`${numericSeed}:liveMatch`)` — consuming ZERO base draws (the documented invariant: `baseState` stays at 3). Compute the aggregate scoreline FIRST, then build texture.
**Warning signs:** Any existing golden test (`match.golden.test.ts`, multi-league golden) goes red after Phase-5 changes. That is a determinism regression, not a test-update task.
**Source:** [VERIFIED: src/domain/rng/index.ts PHASE2/PHASE3_SUBSTREAMS comments], [CITED: 01-LEARNINGS.md "prando sub-streams collapse to ~0.5 if seeded from a raw float" — seed from the string/name form].

### Pitfall 2: The tournament flow doesn't surface the player's tie
**What goes wrong:** Assuming you can "hook the live screen onto the existing match" — but `resolveTournament`/`acceptCallup` resolve the ENTIRE bracket in one batch call and never expose a per-tie, player-centric seam. There is no `advanceMatchday`-equivalent for tournament KO ties.
**Why it happens:** League matches have a per-matchday tap (`advanceMatchday`) that yields the user's match; tournaments do not — they're a season-boundary batch (D-26).
**How to avoid:** Refactor the command flow (`intlWindow.ts` `acceptCallup`, `tickSeason.ts` continental resolution) so that, after the aggregate bracket resolves, the player's qualifying tie is located (Pattern 1), its outcome is read, and IF the gate passes the live screen is driven for that one tie — while the rest of the bracket stays batched. The aggregate outcome must remain identical whether or not live fires.
**Warning signs:** A plan that adds a live screen but no command-layer change to surface the tie — it would have nothing to render.
**Source:** [VERIFIED: src/stores/commands/intlWindow.ts acceptCallup, src/domain/time/tickSeason.ts, src/domain/competitions/tournament.ts resolveTournament].

### Pitfall 3: Auto-pace racing the screen reader (the headline SC4 a11y risk)
**What goes wrong:** Beats auto-advance faster than TalkBack/VoiceOver can announce them → a screen-reader user misses the drama → SC4 fail.
**How to avoid:** A minimum dwell scaled by copy length (floor ~2.2s standard / ~3.0s big-moment) AND, when `AccessibilityInfo.isScreenReaderEnabled()`, pause auto-advance until the announcement completes (or extend the dwell). The Skip control stays the escape hatch.
**Warning signs:** Beats advance on a fixed timer regardless of accessibility state.
**Source:** [CITED: 05-UI-SPEC.md §Accessibility Contract + Open Flag 1].

### Pitfall 4: Low-end Android jank from timers + animation
**What goes wrong:** Per-frame work in render, animating recycled FlashList rows, or layout animation drops frames below the ≥50fps emulator-proxy bar (D-18).
**How to avoid:** Timer lives in the screen controller (not render); only the NEWEST beat animates (`animateIn={false}` on recycled rows); color/opacity/transform only on the native driver; memoized `BeatRow`.
**Warning signs:** Dropped-frame stalls on the low-end emulator profile during auto-play.
**Source:** [CITED: 05-UI-SPEC.md §Motion & Performance Budget; 04-CONTEXT D-18].

### Pitfall 5: Importing SQLite/UI into the domain or harness
**What goes wrong:** `tools/balance-sim` (pure Node) crashes if it imports `expo-sqlite` or `src/ui`. The new live-timeline domain code must stay importable by the harness for CD-07.
**How to avoid:** `buildLiveTimeline`/`resolveShootout`/`synthesizePlayerLine` live in `src/domain/*` and import ONLY domain + prando. Persistence happens in the command/persistence layer. The harness imports the domain functions directly.
**Warning signs:** `tools/balance-sim` import graph reaching `src/ui`, `src/stores`, or `expo-sqlite`.
**Source:** [VERIFIED: tools/balance-sim/run.ts header comment; src/persistence/sqliteHistoryStore.ts "ONLY FILE that imports expo-sqlite"].

### Pitfall 6: Real-name leakage in beat copy
**What goes wrong:** A beat variant inlines a club/player string or a raw id instead of `displayName(id)` → the INFRA-04 CI sweep goes red (or worse, real names ship).
**How to avoid:** Every beat string is a `t()` locale key in `live.json`; all names interpolated via `displayName(id)`; run `tools/realname-sweep/sweep.ts` green. A static import bundles regardless of runtime flags (Phase-1 lesson).
**Source:** [CITED: 05-UI-SPEC §Copywriting; 01-LEARNINGS "A static import bundles regardless of any runtime flag"].

### Pitfall 7: ROADMAP/PROJECT scope text vs D-16
**What goes wrong:** The CONTEXT warns three docs say "no in-match input" and need amendment per D-16.
**Finding (verify, don't assume):** `PROJECT.md` (L41, L73) and `REQUIREMENTS.md` (CAR-04 L36, CAR-05 L37) and `ROADMAP.md` Phase-5 Goal (L119) + SC2 (L125) **already carry the D-16 corner+power exception language** as read this session. The remaining stale phrasing is `ROADMAP.md` L26 ("pre/post-match agency hooks") which D-13 drops. The planner should verify each doc and amend only what is genuinely stale (likely just the ROADMAP one-line phase summary L26), rather than re-amending already-correct text.
**Source:** [VERIFIED: PROJECT.md L25/L41/L73, REQUIREMENTS.md L36/L37, ROADMAP.md L26/L119/L125].

## Code Examples

### The D-07 value-tick flash (reuse verbatim for live rating + scoreline)
```typescript
// Source: src/ui/shell/PersistentHeader.tsx L68-101 (VERIFIED, in repo)
const flash = useSharedValue(0);
const prev = useRef(value);
useEffect(() => {
  if (value !== prev.current) {
    flash.value = withTiming(1, { duration: TICK_MS / 2 }, () => {
      flash.value = withTiming(0, { duration: TICK_MS / 2 });
    });
  }
  prev.current = value;
}, [value]);
const flashStyle = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * (1 - flash.value) }));
// TICK_MS = 350 (≤400ms budget). Tint accent on rise, destructive on drop.
```

### Adding the liveMatch sub-stream (the determinism-safe pattern)
```typescript
// Source: mirror src/domain/rng/index.ts PHASE3_SUBSTREAMS (VERIFIED)
export const PHASE5_SUBSTREAMS = ['liveMatch'] as const;
export type Phase5SubStream = (typeof PHASE5_SUBSTREAMS)[number];
// In the Rng constructor, alongside the Phase-3 streams:
this.liveMatch = new Prando(hashSeed(`${this.numericSeed}:liveMatch`)); // ZERO base draws
// Add 'liveMatch' to the RngBundle Pick<> union.
```

### Persisting the synthesized line (existing append-only path)
```typescript
// Source: src/persistence/sqliteHistoryStore.ts appendClosedSeason (VERIFIED)
// player_match rows are { week, fixtureId, line: PlayerLineV1 } — parameterized, Zod-validated on read.
// Phase 5 writes a tournament tie's synthesized PlayerLineV1 through the same flush path
// the league season uses (flushClosedSeasonToHistory).
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Tournaments resolve fully in `tickSeason`/`acceptCallup`, no player tie surfaced | Phase 5 intercepts the player's KO tie for live presentation | This phase | Command-layer refactor; outcome unchanged |
| Continental/national matches carry NO player line | Synthesized `PlayerLineV1` for the player's live tie | This phase (CD-02) | New history rows; SC5-consistent |
| No in-match input anywhere | ONE bounded input: corner+power on the player's own penalty | This phase (D-16) | Structural single-input guard required |
| `InterruptLayer` for blocking decisions | Dedicated modal route for the paced live feed | This phase (CD-04) | New route registration in `navigation.tsx` |

**Deprecated/outdated:**
- The ROADMAP Phase-5 one-liner "pre/post-match agency hooks" (L26) — dropped by D-13.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The exact goal-minute distribution + non-goal beat synthesis constants (CD-01) are Claude's discretion to design; planner locks specifics. | Pattern 2 | Low — algorithm shape is constrained by "totals ≤ scoreline, 8–15 count"; tuning is iterative. |
| A2 | The penalty math constants (base conversion ~0.75, corner/keeper/power factors) are illustrative; planner/balance tunes for D-16 "balanced + realistic". | Pattern 4 | Medium — must be playtested (SC4) and balance-checked; wrong tuning = arcade or frustrating. |
| A3 | A live timeline is treated as EPHEMERAL (rebuilt or skipped on resume) unless the planner decides to persist it. | Runtime State Inventory | Medium — a force-quit mid-live with an unresolved penalty choice needs a decision; outcome is already safe (aggregate-resolved) so worst case is re-watch/skip. |
| A4 | `@expo/vector-icons` indicative glyph names (football, hand-left, medkit, swap-horizontal, arrow-up-left…) exist in Ionicons/MaterialIcons. | Stack / UI-SPEC | Low — substitute within the same family if a name is missing (UI-SPEC flag 6). |
| A5 | The D-09 broad position-weighted rating extends the existing striker-centric formula additively while staying `PlayerLineV1`-shaped. | Pattern 3 | Low-Medium — must keep SC5 distribution consistency (CD-07 harness catches drift). |
| A6 | REQUIREMENTS/PROJECT D-16 amendments are already present; only ROADMAP L26 is stale. | Pitfall 7 | Low — planner verifies each doc directly. |

**These are the decisions that need user/planner confirmation before becoming locked.** A1, A2, A3 in particular are design choices within Claude's discretion (CD-01/CD-03) that the planner should pin precisely.

## Open Questions (RESOLVED)

1. **Persist the live timeline, or treat it as ephemeral?**
   - What we know: the aggregate engine already resolved the outcome, so the result is never lost. The synthesized `PlayerLineV1` MUST be persisted (it's the history record).
   - What's unclear: whether a mid-presentation force-quit should resume the live screen (requires persisting the timeline + any in-progress penalty choice) or simply land on the result.
   - Recommendation: treat the timeline as ephemeral; persist only the synthesized `PlayerLineV1` + the resolved outcome. On resume, if a live tie was mid-flight, show the recap (consequences already safe). Simpler, lower schema risk. (A3.)

2. **Where exactly does the continental (club) live trigger fire vs the national one?**
   - What we know: national tournaments resolve in `acceptCallup` (intlWindow.ts); the continental cup resolves BOTH in `tickSeason.ts` (the persisted bracket) AND again in `acceptCallup` (line 156) for the summary.
   - What's unclear: which resolution is canonical for the player's live continental tie — the one in `tickSeason` or the one in `acceptCallup`. There appear to be two `resolveContinental` call sites.
   - Recommendation: planner audits the two continental call sites and chooses ONE as the live-trigger source to avoid double-resolution / divergence. (This is a real ambiguity surfaced by reading the code.)

3. **D-04 player-must-play data source.**
   - What we know: league availability uses the injury reconcile (`reconcileInjuryAvailability`) and call-up uses `evaluateCallup`. For a continental club KO, the player plays if fit; for a national KO, only if called up (`pendingCallup`/accepted).
   - What's unclear: a clean "is the player playing this specific tie?" predicate doesn't exist yet.
   - Recommendation: build a small command-layer predicate combining injury state + (for national) call-up acceptance; default to aggregate if false (D-04).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Existing RN/Expo toolchain | All UI work | ✓ | SDK 55 / RN 0.83 | — |
| `expo-sqlite` | Synthesized-line persistence | ✓ | 16.x (bundled) | — |
| Low-end Android **physical device** | SC5 perf re-validation (D-18) | ✗ | — | Emulator proxy (interim); flag SC5 perf PARTIALLY verified |
| TalkBack (real device) | SC4 screen-reader validation | ✗ (deferred with device) | — | Emulator screen-reader as proxy |

**Missing dependencies with no fallback:** none (the device is a *verification* gap, not a build blocker).
**Missing dependencies with fallback:** physical low-end Android device → emulator proxy (D-18 inherited; phase verification must flag SC5 perf as PARTIALLY verified, mirroring Phase-1/4).

## Validation Architecture

> nyquist_validation is enabled (config.json `workflow.nyquist_validation: true`).

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Jest 29 (pinned; `jest-expo@55` ships jest-29 internals) + `@testing-library/react-native` |
| Config file | `jest.config` via `jest-expo` preset (existing) |
| Quick run command | `npx jest <file> -x` |
| Full suite command | `npm test` + `npm run harness:smoke` / `npm run harness:long` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CAR-03 | Trigger ruleset: continental R16+/WC/Euros/Copa KO + player-must-play gate (D-04) fires live; everything else aggregate | unit (domain trigger predicate) | `npx jest src/domain/competitions/__tests__/liveTrigger.test.ts -x` | ❌ Wave 0 |
| CAR-03 | Opt-in (D-02) flags live without altering outcome | unit (command) | `npx jest src/stores/commands/__tests__/watchLive.test.ts -x` | ❌ Wave 0 |
| CAR-04 | `buildLiveTimeline` emits 8–15 beats; goal beats == scoreline; totals never exceed | unit (pure domain) | `npx jest src/domain/match/__tests__/liveTimeline.test.ts -x` | ❌ Wave 0 |
| CAR-04 | Synthesized `PlayerLineV1` shape valid + position-weighted rating | unit | `npx jest src/domain/match/__tests__/synthesizeLine.test.ts -x` | ❌ Wave 0 |
| CAR-04 | Beat copy: every key resolves via `t()`; zero real names | integration | `npx jest` i18n key test + `node tools/realname-sweep/sweep.ts` | ❌ Wave 0 |
| CAR-05 | Shootout kick-by-kick deterministic; player's-turn detection (D-15) | unit | `npx jest src/domain/match/__tests__/shootout.test.ts -x` | ❌ Wave 0 |
| CAR-05 | Penalty math balanced (good choice ≠ guaranteed goal; ranges plausible) | unit (statistical) | `npx jest src/domain/match/__tests__/penalty.test.ts -x` | ❌ Wave 0 |
| CAR-05 / CD-06 | Structural single-input guard: only `player-penalty` beat mounts a chooser | component | `npx jest src/ui/screens/__tests__/liveMatch.guard.test.tsx -x` | ❌ Wave 0 |
| SC5 | Aggregate-vs-live outcome distributions match within tolerance (1k matches) | harness | `npm run harness:long` (extended) | ⚠️ extend `tools/balance-sim` |
| Determinism | Existing goldens stay byte-identical after `liveMatch` stream added | golden | `npx jest match.golden.test.ts -x` + multi-league golden | ✅ exists (must stay green) |

### Sampling Rate
- **Per task commit:** `npx jest <touched-file> -x` (sub-30s) + the golden test if RNG touched.
- **Per wave merge:** `npm test` (full unit) + `npm run harness:smoke`.
- **Phase gate:** `npm test` + `npm run harness:long` green; SC4 playtest (≥3 testers, ≥3/5 "exciting"); SC5 perf flagged PARTIALLY verified (emulator only, D-18).

### Wave 0 Gaps
- [ ] `src/domain/match/liveTimeline.ts` + test — CAR-04 beat synthesis (the pure core).
- [ ] `src/domain/match/shootout.ts` + `penalty.ts` + tests — CAR-05.
- [ ] `src/domain/competitions/liveTrigger.ts` + test — CAR-03 trigger predicate (the LOCKED ruleset, SC1).
- [ ] `src/domain/rng/index.ts` — add `PHASE5_SUBSTREAMS = ['liveMatch']` + the stream + `RngBundle` entry.
- [ ] `tools/balance-sim` — extend with the SC5 aggregate-vs-live distribution comparison (CD-07) — a new invariant asserting live-mode and aggregate-mode `PlayerLineV1` goal/assist/rating distributions match within tolerance over 1k matches.
- [ ] `src/i18n/locales/en/live.json` — beat-copy variant pools (D-18) + chrome copy (UI-SPEC §Copywriting).
- [ ] Component test harness for the live route guard (CD-06).

## Security Domain

> `security_enforcement` not present in config; treat as enabled. Phase 5 is a client-side single-player presentation layer — minimal attack surface.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No auth in this phase (single-player, local) |
| V3 Session Management | no | No sessions |
| V4 Access Control | no | No multi-user / no server |
| V5 Input Validation | yes | The penalty `{corner, power}` input is a constrained enum (6 corners × 3 power steps); validate it's one of the allowed values before resolving. Persisted history rows are Zod-validated on read (existing `SqliteHistoryStore` gate). |
| V6 Cryptography | no | No new crypto (save checksum unchanged) |

### Known Threat Patterns for this stack
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Malformed persisted live/line row on read | Tampering | Zod-validate every on-disk JSON before use (existing `SqliteHistoryStore` pattern — parameterized SQL, schema parse) |
| Real-name leakage in beat copy | Information disclosure | INFRA-04 build-time resolver + CI sweep; `displayName(id)` only (Pitfall 6) |
| Non-determinism (unreproducible careers) | Tampering/Integrity | Named sub-stream, zero base draws, choice persisted if replay needed (Pitfall 1) |

## Sources

### Primary (HIGH confidence — codebase, read this session)
- `src/domain/competitions/tournament.ts` — `resolveAggregateMatch`/`resolveKnockout`/`resolveTournament`/`FORMATS`, draw tiebreak.
- `src/domain/match/oneShotResolver.ts` — `HOME_ADVANTAGE_GOALS`/`BASELINE_XG`/`DIFF_SCALE` (the SC5 tables), `resolveMatch` draw order.
- `src/domain/match/playerLine.ts` — `resolvePlayerLine` cap-by-team-goals discipline + `PlayerLineV1` shape.
- `src/domain/match/poisson.ts` — `samplePoissonInt`.
- `src/domain/rng/index.ts` — `PHASE2/PHASE3_SUBSTREAMS`, name-derived zero-base-draw rule, resume contract.
- `src/domain/competitions/continental.ts` — `resolveContinental` (rng.cont).
- `src/domain/time/tickSeason.ts` — season-boundary continental/cup resolution.
- `src/stores/commands/intlWindow.ts` — `acceptCallup` batch tournament resolution (the trigger seam).
- `src/stores/commands/advanceMatchday.ts` — flavor-in-command pattern, navigation, persistence.
- `src/domain/career/callup.ts` — `runQualifiers` aggregate player-line pattern, `evaluateCallup`.
- `src/persistence/schema.ts` — `PlayerLineV1`, `BracketTieV2`/`BracketRoundV2`/`TournamentV2`, additive migration pattern.
- `src/persistence/sqliteHistoryStore.ts` — the one SQLite file, append-only `player_match`, Zod-on-read.
- `src/ui/navigation.tsx` — Carrera stack, modal group pattern, route registry.
- `src/ui/shell/PersistentHeader.tsx` — the D-07 flash mechanism (verbatim reuse), repColor banding.
- `src/platform/navigationRef.ts` — `navigateTo`/`resetTo` command-layer navigation.
- `src/domain/attributes/schema.ts` — `penalties` + `composure` sub-stats VERIFIED present.
- `tools/balance-sim/run.ts` + `invariants.ts` — harness boundary (domain-only) + invariant pattern for CD-07.
- `.planning/phases/05-spectator-drama-live-match-engine/05-CONTEXT.md` + `05-UI-SPEC.md` — locked decisions + UI contract.
- `.planning/phases/01-foundations-first-playable-career/01-LEARNINGS.md` — determinism traps, static-import bundling, goal-backward verification.
- `.planning/ROADMAP.md` (Phase 5), `.planning/REQUIREMENTS.md` (CAR-03/04/05), `.planning/PROJECT.md` (scope/D-16).

### Secondary (MEDIUM)
- `CLAUDE.md` — stack pins, match-engine guidance ("output a timeline of events; the UI replays it as a text feed"), seeded-PRNG mandate.

### Tertiary (LOW)
- None — all findings are codebase- or planning-doc-grounded.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; all reused libs verified installed/used in repo.
- Architecture: HIGH — every integration point read from source; the trigger-seam refactor (Pitfall 2) and the double-`resolveContinental` ambiguity (Open Q2) are concrete, code-grounded findings.
- Pitfalls: HIGH — determinism rules and SQLite/harness boundary are documented in repo comments + 01-LEARNINGS.
- Penalty/timeline tuning: MEDIUM — algorithm shape is constrained; exact constants are Claude's discretion (CD-01/CD-03) and need playtest + balance tuning (A1/A2).

**Research date:** 2026-05-22
**Valid until:** ~2026-06-21 (30 days — stack is stable; codebase is the moving part, re-verify if Phase 5 plans touch the tournament command flow before then).
