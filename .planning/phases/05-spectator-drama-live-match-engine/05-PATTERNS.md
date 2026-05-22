# Phase 5: Spectator Drama — Live Match Engine - Pattern Map

**Mapped:** 2026-05-22
**Files analyzed:** 16 new/modified files
**Analogs found:** 16 / 16 (every file has a concrete in-repo analog)

> Phase 5 is composition + a thin texture layer. There is **no new external package** and almost no new pattern — every file below mirrors a battle-tested existing file. The genuinely new work is (1) the trigger-detection + tie-interception command refactor, (2) the pure `buildLiveTimeline`/`resolveShootout` domain functions, and (3) the dedicated live-screen UI. Each is mapped to its closest analog with line-anchored excerpts to mirror.

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/domain/rng/index.ts` (MODIFY) | rng-registry | transform | `PHASE3_SUBSTREAMS` block in same file (L68-76, L145-150, L206-214) | exact (self-precedent) |
| `src/domain/match/liveTimeline.ts` (NEW) | service (pure domain) | transform | `src/domain/competitions/tournament.ts` `resolveKnockout` + `src/domain/match/oneShotResolver.ts` `resolveMatch` | role-match |
| `src/domain/match/synthesizeLine.ts` (NEW) | service (pure domain) | transform | `src/domain/match/playerLine.ts` `resolvePlayerLine` | exact (same output type) |
| `src/domain/match/shootout.ts` (NEW) | service (pure domain) | transform | `src/domain/competitions/tournament.ts` `resolveKnockout` (alternating-loop + tiebreak) | role-match |
| `src/domain/match/penalty.ts` (NEW) | service (pure domain) | transform | `src/domain/match/playerLine.ts` (clamp + attribute-weighted probability) | partial (math discipline only) |
| `src/domain/competitions/liveTrigger.ts` (NEW) | service (pure domain predicate) | transform | `src/domain/competitions/tournament.ts` `resolveKnockout` (bracket-walk over `BracketRoundV2T`/`BracketTieV2T`) | role-match |
| `src/stores/commands/watchLive.ts` (NEW) | command | event-driven | `src/stores/commands/intlWindow.ts` `acceptCallup` + `advanceMatchday.ts` (flavor-in-command + navigate + persist) | exact |
| `src/stores/commands/intlWindow.ts` (MODIFY) | command | event-driven | self (acceptCallup L116-192) | exact (self) |
| `src/stores/commands/advanceMatchday.ts` (MODIFY) | command | event-driven | self (L160-276) | exact (self) |
| `src/persistence/schema.ts` (MODIFY, IF persisting) | model (Zod) | CRUD | `PlayerLineV1`/`TournamentV2` additive blocks (L265-273, L389-447) | exact (self) |
| `src/ui/navigation.tsx` (MODIFY) | route | request-response | self (CarreraStack modal `Group` L118-121) | exact (self) |
| `src/ui/screens/live/LiveMatchScreen.tsx` (NEW) | component (screen) | streaming (paced feed) | `src/ui/screens/carrera/CarreraFeed.tsx` (FlashList) + `matchday.tsx` (route param) | role-match |
| `src/ui/screens/live/BeatRow.tsx` (NEW) | component | streaming | `src/ui/screens/carrera/FeedEntry.tsx` (memoized FadeInDown card) | exact |
| `src/ui/screens/live/LiveHeader.tsx` (NEW) | component (header) | request-response | `src/ui/shell/PersistentHeader.tsx` | exact |
| `src/ui/screens/live/PenaltyChooser.tsx` + `ShootoutTally.tsx` (NEW) | component | request-response | `FeedEntry.tsx` (Pill/Glyph/Card composition) + `PersistentHeader` repColor band | role-match |
| `src/ui/screens/career/matchday.tsx` (MODIFY — `WatchLiveButton`) | component | request-response | self (Button footer L64-66) | exact (self) |
| `src/i18n/locales/en/live.json` (NEW) | config (i18n) | n/a | `src/i18n/locales/en/flavor.json` (numbered variant pools) | exact |
| `tools/balance-sim/invariants.ts` + `run.ts` (MODIFY — SC5) | test (harness) | batch | `invariants.ts` `assertLifeInvariants` / `LifeInvariantContext` accumulator | exact (self) |

---

## Shared Patterns

### Determinism: the named sub-stream (THE #1 trap — Pitfall 1)
**Source:** `src/domain/rng/index.ts` (PHASE3 block — verbatim model)
**Apply to:** `liveTimeline.ts`, `synthesizeLine.ts`, `shootout.ts`, `penalty.ts` (all read `rng.liveMatch` ONLY)

The new `liveMatch` stream MUST be name-derived (zero base draws) so `baseState` stays at 3 and every committed golden fixture (`match.golden.test.ts`) stays byte-identical. Mirror PHASE3 exactly — add a `PHASE5_SUBSTREAMS` const, a field, a constructor line, and the `RngBundle` Pick entry:

```typescript
// MODIFY src/domain/rng/index.ts — mirror PHASE3_SUBSTREAMS (L68-76)
export const PHASE5_SUBSTREAMS = ['liveMatch'] as const;
export type Phase5SubStream = (typeof PHASE5_SUBSTREAMS)[number];

// field (alongside L110-115 Phase-3 fields):
liveMatch: Prando;

// constructor (alongside L145-150) — name-derived, ZERO base draws:
this.liveMatch = new Prando(hashSeed(`${this.numericSeed}:liveMatch`));

// RngBundle union (alongside L207-213):
| 'liveMatch'
```
**Critical:** seed from the STRING form `` `${numericSeed}:liveMatch` `` (the L122-127 comment: a raw float seed collapses prando to ~0.5). Do NOT add base draws; do NOT touch `match`/`cont`/`intl`.

### One match-outcome engine (D-05 — SC5 by construction)
**Source:** `src/domain/competitions/tournament.ts` `resolveAggregateMatch` (L62-72) + `resolveKnockout` (L250-280)
**Apply to:** `liveTimeline.ts`, `watchLive.ts`, the `intlWindow.ts` refactor

NEVER recompute a scoreline in the live layer. The aggregate tie's `{homeGoals, awayGoals, advancerId}` is already on the resolved `BracketTieV2T`. `buildLiveTimeline` READS it; it only adds texture from `rng.liveMatch`. The constants `HOME_ADVANTAGE_GOALS/BASELINE_XG/DIFF_SCALE` (`oneShotResolver.ts` L9-11) are the SC5 tables — never re-imported into the texture layer.

### Flavor/texture computed in the COMMAND, never in render (Phase-1 lesson)
**Source:** `src/stores/commands/advanceMatchday.ts` (L36-44, L187-191)
**Apply to:** `watchLive.ts`, the `intlWindow.ts` refactor

The entire timeline (beats + shootout + synthesized line) is built in the command layer from `rng.liveMatch`, then passed as a static route param. The screen replays it; render NEVER samples RNG. Exactly mirrors how `advanceMatchday` computes `flavorKey` from `rng.flavor` and hands the UI a resolved key.

### i18n + real-name discipline (INFRA-03 / INFRA-04 — Pitfall 6)
**Source:** `src/ui/screens/carrera/FeedEntry.tsx` (L132-133, L137-142 — `displayName(id)` + `t()`)
**Apply to:** every `live/*` component + `live.json`

Every beat string is a `t()` key in `live.json`; every club/player name interpolates `displayName(id)` (never a raw id). Keeps `tools/realname-sweep/sweep.ts` green. Compose ONE `accessibilityLabel` per row (FeedEntry `composeFeedA11yLabel` L196-239) — never a fragment per glyph.

### The D-07 value-tick flash (reuse VERBATIM)
**Source:** `src/ui/shell/PersistentHeader.tsx` (L68-101)
**Apply to:** `LiveHeader.tsx` (scoreline + rating tick), `LiveRatingIndicator`

`useSharedValue` rests at 0, pulses to 1 then back via `withTiming(..., TICK_MS/2)` on value change; `useAnimatedStyle` maps to opacity. Color/opacity only, ≤400ms, native driver. Reuse `TICK_MS = 350` and the `prevRef` diff-guard so unrelated state changes don't re-animate.

### Append-only history persistence (the ONE SQLite file)
**Source:** `src/persistence/sqliteHistoryStore.ts` `appendClosedSeason` (L128-149, `player_match` rows) + `advanceMatchday.ts` `flushClosedSeasonToHistory` (L236)
**Apply to:** the synthesized `PlayerLineV1` for tournament ties

Write the synthesized line through the SAME `player_match(career_id, season, week, fixture_id, line_json)` path league matches use. Domain stays SQLite-free (Pitfall 5) — persistence happens in the command/persistence layer only.

---

## Pattern Assignments

### `src/domain/match/synthesizeLine.ts` (service, transform)

**Analog:** `src/domain/match/playerLine.ts` `resolvePlayerLine` (L51-97) — same output type, same sampling discipline.

**Core pattern to mirror — cap-by-team-goals + 6.0 baseline rating** (L67-96):
```typescript
const teamGoals = inHome ? homeGoals : awayGoals;
const finishing = member.attributes.subStats.finishing;
const vision = member.attributes.subStats.vision;
let goals = 0;
const goalChance = clamp(0, 0.6, finishing / 200);
for (let g = 0; g < teamGoals; g++) if (rng.next() < goalChance) goals++;
let assists = 0;
const assistChance = clamp(0, 0.5, vision / 220);
for (let g = 0; g < teamGoals - goals; g++) if (rng.next() < assistChance) assists++;
const rawRating = 6.0 + goals * 1.2 + assists * 0.7 + (rng.next() - 0.5) * 0.6;
const rating = Math.round(clamp(1, 10, rawRating) * 10) / 10;
return { playerId, clubId, minutes: 90, goals, assists, rating };
```

**What differs (CD-02 / D-09):** tournament ties carry NO squad — the player IS the protagonist (D-04 gate guarantees they play), so source `teamGoals` from the resolved tie's scoreline (the player's side), not a fixture squad. Read `rng.liveMatch` not `rng.match`. D-09 broad position-weighting: the existing formula is striker-centric (`goals*1.2 + assists*0.7`); ADD position-aware contribution terms (GK/CB rating moves on saves/defensive beats) while keeping the `PlayerLineV1` shape and the `6.0 + …`/`clamp(1,10)`/one-decimal discipline. **The rating value computed here is the SAME value persisted AND shown in the header (UI-SPEC flag 8) — compute once.**

**Output type:** `PlayerLineV1T` from `src/persistence/schema.ts` (L265-273): `{ playerId, clubId, minutes, goals, assists, rating }`.

---

### `src/domain/match/liveTimeline.ts` (service, transform — the pure CAR-04 core)

**Analog:** `tournament.ts` `resolveKnockout` (L250-280, the deterministic round-walk) + `oneShotResolver.ts` `resolveMatch` (L33-73, the ordered-draw discipline).

**Reads (never recomputes) the aggregate scoreline.** Signature shape: `buildLiveTimeline(tie: BracketTieV2T, homeCtx, awayCtx, playerLine: PlayerLineV1T, rng: Prando /* rng.liveMatch */): LiveTimeline`.

**CD-01 algorithm (planner locks constants — A1):**
1. Assign each of `homeGoals + awayGoals` goals a distinct minute in `[1,90]` (draw → scale → sort → de-dupe from `rng.liveMatch`), tag the scoring side.
2. Choose `N ∈ [8,15]` deterministically; guarantee `N ≥ goalBeats + 2`.
3. Fill non-goal beats by position/scoreline-weighted category sampling (chance/save/foul-card/injury/sub/tension) — D-08 earned prominence.
4. Always append `final-whistle`; if drawn KO tie → append shootout sub-timeline (`shootout.ts`).

**Constraint (mirror `resolvePlayerLine` cap discipline):** beat totals must never contradict the scoreline (no "you score" beat that pushes player goals above the team's actual goals).

**Beat type — the structural single-input guard (CD-06 / Pattern 5):** make `player-penalty` the ONLY beat variant carrying a "needs input" marker, so the type system prevents a chooser elsewhere. No generic `choice`/`onChoice` field on any other beat kind.

---

### `src/domain/match/shootout.ts` (service, transform — CAR-05)

**Analog:** `tournament.ts` `resolveKnockout` (L257-277) — the alternating loop + deterministic tiebreak structure.

`resolveShootout(...)` produces a deterministic kick-by-kick sequence: standard 5-kick alternating order then sudden death. The player kicks ONLY if their slot comes up (D-15 — the shootout can end before their turn; mirror the `while (alive.length > 1)` early-exit shape). NPC kicks auto-resolve from `rng.liveMatch`; the player's kick takes `{corner, power}` as an **input parameter** (not RNG) and calls `penalty.ts`.

---

### `src/domain/match/penalty.ts` (service, transform — D-16 / CD-03)

**Analog:** `playerLine.ts` clamp + attribute-weighted-probability discipline (L15-17, L74).

**Verified attributes (`attributes/schema.ts` L24, L26):** `penalties` (shooting face), `composure` (dribbling face) — both in `SUB_STATS_BY_FACE`.

**Math shape (planner tunes constants — A2):**
- NPC: base ~0.75 modulated by taker vs keeper, drawn from `rng.liveMatch`.
- Player: `P(score) = base(penalties, composure) × cornerKeeperFactor(corner, keeperGuess) × powerFactor(power)`. Keeper guesses a corner from `rng.liveMatch` independently of the player's choice. Tune so a strong taker + good choice ~80-90%, a poor choice ~50-60% — balanced + realistic (D-16, NOT a guaranteed goal).
- Choice is a runtime input → validate it's one of the allowed enum values (6 corners × 3 power) before resolving (Security V5).

---

### `src/domain/competitions/liveTrigger.ts` (service, predicate — CAR-03, the LOCKED ruleset)

**Analog:** `tournament.ts` bracket walk over `BracketRoundV2T`/`BracketTieV2T` (the `knockout` array shape, schema L406-412).

**Pattern (RESEARCH Pattern 1):**
```typescript
const QUALIFYING_CONTINENTAL = new Set(['R16', 'QF', 'SF', 'F']);
function playerLiveTie(t: TournamentV2T, teamId: string, kind: TournamentV2T['kind']) {
  const rounds = kind === 'continental'
    ? t.knockout.filter(r => QUALIFYING_CONTINENTAL.has(r.round))
    : t.knockout; // WC/Euros/Copa: any KO round (D-01/D-03)
  for (const round of rounds) {
    const tie = round.ties.find(x => x.homeId === teamId || x.awayId === teamId);
    if (tie) return { round: round.round, tie };
  }
  return null; // player not in a qualifying KO tie → aggregate only
}
```
D-04 player-must-play gate is a SEPARATE command-layer predicate (injury state + national call-up acceptance) — see `watchLive.ts`. `kind` enum is on `TournamentV2` (schema L440): `'worldCup' | 'euros' | 'copa' | 'continental' | 'domesticCup'`.

---

### `src/stores/commands/watchLive.ts` (command, event-driven)

**Analog:** `intlWindow.ts` `acceptCallup` (L116-192) — resume-snapshot → resolve → persist → navigate; AND `advanceMatchday.ts` (L160-276) — flavor-in-command + persist + navigate.

**Resume + persist contract to mirror** (`acceptCallup` L121, L188-191):
```typescript
const rng = Rng.fromSnapshot(rngState);
// ... build timeline from rng.liveMatch (zero base draws) ...
useCareerStore.getState().setRngState(rng.snapshot());
void persistCareerNow();
navigateTo('LiveMatch', { timeline });
```
**Navigation:** use `navigateTo` from `@/platform/navigationRef` (commands NEVER import `src/ui` — boundary noted in both analogs' headers). The opt-in (D-02/CD-05) flags the SAME resolved outcome through `LiveMatch` without altering the scoreline.

---

### `src/stores/commands/intlWindow.ts` + `advanceMatchday.ts` (MODIFY — the trigger seam, Pitfall 2)

**Analog:** self. `acceptCallup` (L116-192) batch-resolves the whole bracket today and surfaces NO per-tie seam. Refactor: after `resolveTournament`/`resolveContinental` resolves (L149, L156), call `liveTrigger` to locate the player's tie, gate on D-04, and IF passing route to `watchLive` for that one tie — the rest of the bracket stays batched and the aggregate outcome is UNCHANGED.

**Open Q2 (planner must resolve):** there are TWO continental resolution call sites — `tickSeason.ts` (persisted bracket) AND `acceptCallup` L156. Audit and pick ONE as the live-trigger source to avoid double-resolution.

---

### `src/persistence/schema.ts` (MODIFY — only IF persisting the timeline)

**Analog:** self. `PlayerLineV1` (L265-273) + the additive `TournamentV2` block (L389-447, whose header comment documents the additive forward-only pattern).

**Recommendation (A3 / Open Q1):** treat the live timeline as EPHEMERAL — persist ONLY the synthesized `PlayerLineV1` (already a schema type) + the resolved outcome via the existing history path. If a `LiveTimelineV1` is needed for mid-presentation force-quit resume, add it additively with a version field exactly like `TournamentV2`. The synthesized `PlayerLineV1` itself needs NO schema change.

---

### `src/ui/navigation.tsx` (MODIFY — the dedicated route, CD-04)

**Analog:** self. The CarreraStack modal `Group` (L118-121):
```tsx
<CarreraNav.Group screenOptions={{ presentation: 'transparentModal' }}>
  <CarreraNav.Screen name="ContractRenewal" component={ContractRenewalScreen} />
  <CarreraNav.Screen name="LifeEvent" component={LifeEventModal} />
</CarreraNav.Group>
```
Register `LiveMatch` (+ optional chained `LiveShootout`) over the Carrera stack with `gestureEnabled: false` (CD-04 blocking). Add the names to the `RootRoute` union (L61-84) AND the `navigationRef.ts` `RootRouteName` union (L12-40). The live route mounts its own `LiveHeader`; the global `PersistentHeader` is not on this route (PersistentHeader already returns `null` for interrupts — same suppression intent).

---

### `src/ui/screens/live/LiveMatchScreen.tsx` (component, streaming)

**Analog:** `CarreraFeed.tsx` (FlashList virtualization + `animateIn` only-newest-row) + `matchday.tsx` (route-param read, L22-27).

Compose: pinned `LiveHeader` (top) + FlashList of `BeatRow` (auto-paced) + pinned `SkipControl` (bottom, always visible). The auto-pace timer lives in the screen controller (NOT render) — base ~2.2s standard / ~3.0s big-moment, length-scaled, screen-reader-aware via `AccessibilityInfo.isScreenReaderEnabled` (Pitfall 3 — the headline a11y risk). Read `route.params.timeline` like `matchday.tsx` reads `result`.

---

### `src/ui/screens/live/BeatRow.tsx` (component, streaming)

**Analog:** `FeedEntry.tsx` (the entire file — memoized card, FadeInDown, composite a11y, discriminated `kind`).

Mirror VERBATIM:
- `memo(..., (prev, next) => prev.entry.id === next.entry.id && prev.animateIn === next.animateIn)` (L246-249) — prevents recycled rows re-animating.
- `entering = animateIn ? FadeInDown.duration(ENTER_MS) : undefined` (L98), `ENTER_MS = 280` (≤300ms native).
- ONE composite `accessibilityLabel` per row (L104, L196-239).
- Discriminated `kind` union (L24-69) → here the beat `kind` drives standard vs big-moment tier.
- **CD-06 guard:** NO `onChoice`/input prop. Display-only. Only `kind === 'player-penalty'` (handled by the parent screen) mounts a chooser.

---

### `src/ui/screens/live/LiveHeader.tsx` + `LiveRatingIndicator` (component, request-response)

**Analog:** `PersistentHeader.tsx` (the whole file — 56px row, safe-area inset, D-07 flash, repColor band, composite a11y).

Mirror: `HEADER_HEIGHT = 56` + `insets.top` (L21, L131); the D-07 flash mechanism (L68-101) for the scoreline tick + rating tick; `repColor` banding (L177-183) **remapped 0-100 → 0-10** (UI-SPEC flag 4: ≥8 legend / ≥7 high / ≥6 mid / ≥5 low / <5 muted — reuse the same `colors.bar.*` tokens, no new colors); the `shield` crest glyph (L141); ONE composite `accessibilityLabel` (L114-120). Header is NOT tappable during the match.

---

### `src/ui/screens/live/PenaltyChooser.tsx` + `ShootoutTally.tsx` (component, request-response)

**Analog:** `FeedEntry.tsx` Pill/Glyph/Card composition + `PersistentHeader` band logic.

`PenaltyChooser` mounts ONLY on `beat.kind === 'player-penalty'` (CD-06). 6-cell corner grid + 3-step power selector, each ≥44×44 `Pressable` with `t()` `accessibilityLabel` + `accessibilityRole="button"`; selected cell highlights accent. `accent` "Take the kick" disabled until both chosen. `ShootoutTally` is a per-kick `Pill` row (Scored=accent / Missed-Saved=destructive / pending=textMuted) + a `display` aggregate score.

---

### `src/ui/screens/career/matchday.tsx` (MODIFY — `WatchLiveButton`, D-02/CD-05)

**Analog:** self. The footer `Button` (L64-66):
```tsx
<Button label={t('common:cta.next')} variant="accent" onPress={() => resetTo('Hub')} />
```
Add a secondary `accent`/`outline-accent` "Watch live" Button beside/above the advance flow; on press it routes the same resolved outcome through `watchLive` (CD-05 — flags live, never changes the scoreline). NOT shown for auto-live late-KO (D-01 fires automatically).

---

### `src/i18n/locales/en/live.json` (config, i18n)

**Analog:** `flavor.json` (L1-40 — the numbered variant-pool structure).

Mirror the nested numbered-key pool shape exactly:
```json
{
  "playerGoal": { "1": "You meet the cross flush — top corner! {{club}} lead {{h}}-{{a}}.", "2": "..." },
  "teammateGoal": { "1": "{{scorer}} is played in by your touch and finishes...", "2": "..." }
}
```
~11 beat categories (D-18) each a pool of variants, picked deterministically from `rng.liveMatch` (the engine selects the index, like `advanceMatchday` L189 selects `n` from `FLAVOR_COUNTS`). All names via `displayName(id)` interpolation (INFRA-04). Plus the fixed chrome copy from UI-SPEC §Copywriting (skip control, recap, shootout, penalty labels).

---

### `tools/balance-sim/invariants.ts` + `run.ts` (MODIFY — the SC5 harness, CD-07)

**Analog:** self. The `LifeInvariantContext` accumulator + `assertLifeInvariants` (invariants.ts L371-444) — the cross-run accumulate-then-assert-with-tolerance pattern.

Add a new invariant: accumulate `PlayerLineV1` goal/assist/rating distributions from BOTH the aggregate `resolvePlayerLine`/`synthesizeLine` paths over 1k matches, then assert they match within tolerance (mirror the `RUIN_MAX_FRACTION`/`INJURY_RATE_MIN..MAX` band-assertion style L359-364, L420-444 with descriptive throw messages naming the failing condition). **Boundary (Pitfall 5):** `run.ts` imports ONLY `src/domain/` + `src/content/` (L29-33 header) — the new `liveTimeline.ts`/`synthesizeLine.ts`/`shootout.ts` MUST be importable headlessly (no `src/ui`, `src/stores`, or `expo-sqlite`).

---

## No Analog Found

None. Every Phase-5 file has a concrete in-repo analog. The only genuinely novel logic (goal-minute distribution constants CD-01, penalty math constants CD-03) is *tuning within a known algorithm shape*, not a new pattern — the planner locks constants (A1/A2) against the existing clamp/probability discipline in `playerLine.ts`.

---

## Metadata

**Analog search scope:** `src/domain/{rng,match,competitions,attributes}`, `src/stores/commands`, `src/persistence`, `src/ui/{shell,navigation,screens/{carrera,career,live}}`, `src/i18n/locales/en`, `tools/{balance-sim,realname-sweep}`
**Files read this session:** rng/index.ts, playerLine.ts, oneShotResolver.ts, tournament.ts, continental.ts, advanceMatchday.ts, intlWindow.ts, PersistentHeader.tsx, navigation.tsx, navigationRef.ts, FeedEntry.tsx, matchday.tsx, schema.ts (PlayerLineV1 + TournamentV2 blocks), attributes/schema.ts, flavor.json, balance-sim/invariants.ts + run.ts, sqliteHistoryStore.ts (grep)
**Pattern extraction date:** 2026-05-22
