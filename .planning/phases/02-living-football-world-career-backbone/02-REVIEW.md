---
phase: 02-living-football-world-career-backbone
reviewed: 2026-05-21T11:39:55Z
depth: standard
files_reviewed: 55
files_reviewed_list:
  - src/content/contentProvider.ts
  - src/content/leagueProvider.ts
  - src/domain/career/agent.ts
  - src/domain/career/callup.ts
  - src/domain/career/marketValue.ts
  - src/domain/career/negotiation.ts
  - src/domain/career/offerGeneration.ts
  - src/domain/career/peakAge.ts
  - src/domain/career/releaseClause.ts
  - src/domain/career/squadRole.ts
  - src/domain/competitions/continental.ts
  - src/domain/competitions/domesticCup.ts
  - src/domain/competitions/tournament.ts
  - src/domain/competitions/worldClock.ts
  - src/domain/creation/generatePlayer.ts
  - src/domain/economy/scales.ts
  - src/domain/entities/index.ts
  - src/domain/npcs/generateClubSquad.ts
  - src/domain/progression/endOfSeasonDelta.ts
  - src/domain/progression/peakAge.ts
  - src/domain/rng/index.ts
  - src/domain/time/calendar.ts
  - src/domain/time/tickMatchday.ts
  - src/domain/time/tickSeason.ts
  - src/domain/world/agingWorld.ts
  - src/domain/world/awards.ts
  - src/domain/world/clubOverall.ts
  - src/domain/world/clubStrength.ts
  - src/domain/world/init.ts
  - src/domain/world/leagues.ts
  - src/domain/world/namedStars.ts
  - src/domain/world/newgen.ts
  - src/persistence/historyStore.ts
  - src/persistence/hydrate.ts
  - src/persistence/migrations/002_world_v2.ts
  - src/persistence/migrations/index.ts
  - src/persistence/schema.ts
  - src/persistence/sqliteHistoryStore.ts
  - src/platform/navigationRef.ts
  - src/stores/careerStore.ts
  - src/stores/commands/advanceMatchday.ts
  - src/stores/commands/createCareer.ts
  - src/stores/commands/intlWindow.ts
  - src/stores/commands/seasonGala.ts
  - src/stores/commands/transferWindow.ts
  - src/stores/worldSerialization.ts
  - src/stores/worldStore.ts
  - src/ui/navigation.tsx
  - src/ui/screens/career/call-up.tsx
  - src/ui/screens/career/eos-summary.tsx
  - src/ui/screens/career/hub.tsx
  - src/ui/screens/career/season-gala.tsx
  - src/ui/screens/career/tournament-summary.tsx
  - src/ui/screens/career/transfer-inbox.tsx
  - src/ui/screens/character-creation/attributes.tsx
  - src/ui/screens/character-creation/league-club.tsx
  - tools/balance-sim/invariants.ts
  - tools/balance-sim/run.ts
findings:
  critical: 4
  warning: 10
  info: 5
  total: 19
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-05-21T11:39:55Z
**Depth:** standard
**Files Reviewed:** 55
**Status:** issues_found

## Summary

Phase 02 delivers a large, architecturally coherent system: a 6-league world, multi-stream RNG, SQLite history split, domestic-cup and continental brackets, named-star roster, awards engine, transfer inbox, and international call-up flow. The determinism discipline (named sub-streams, no `Math.random` in sim code except the seed-fallback in `createCareer`, stable iteration orders) is consistently applied. The Zod migration and parameterized SQL are correctly implemented.

However the review surfaces four correctness blockers that affect live-game behavior and one break in the INFRA-05 harness, plus a cluster of warnings around state consistency and edge-case handling.

---

## Critical Issues

### CR-01: `seasonGala` and `tickSeason` run the domestic cups independently, producing different champions

**File:** `src/stores/commands/seasonGala.ts:45-52`, `src/domain/time/tickSeason.ts:259-275`

**Issue:** `tickSeason` (the headless harness path) resolves all six domestic cups in its own call to `resolveDomesticCup`, storing the results in `summary.domesticCupChampions` and in `world.competitions`. The live-app path (`advanceMatchday`) never calls `tickSeason` — instead it calls `computeSeasonGala`, which re-runs the domestic cups a second time from the *same* `rng.cont` snapshot. Because `rng.cont` is a name-derived sub-stream whose state is NOT persisted separately (only `baseState` of the base stream is snapshotted), both calls start at the same `rng.cont` draw position and produce the same sequence — but this relies on the fact that no other command consumed `rng.cont` between EOS and the gala call.

The actual breakage is that `computeSeasonGala` calls `resolveDomesticCup` over the **post-EOS aged world** (the live world in `worldStore` at time of the gala call), while `tickSeason` calls it over the **pre-aging next-league world** (`nextState` before aging). The entrant overalls used for seeding differ because `evolveClubOverall` has already run and updated `clubOveralls` in the live world. The domestic-cup bracket seeding order is therefore different between the two code paths, meaning the champion stored in `world.competitions` (from `tickSeason`) differs from the champion displayed to the player on the gala screen (from `computeSeasonGala`). The player's-league domestic-cup champion shown on the tournament-summary screen (`intlWindow.ts:163-170`) reads from `world.competitions`, which compounds the discrepancy.

**Fix:** Compute the domestic cups once — either store the `domesticCupChampions` produced by `tickSeason` in the `SeasonSummary` and pass it through to the gala (the headless path already has it in `summary.domesticCupChampions`), or give `computeSeasonGala` access to the already-resolved cups stored on `world.competitions`. The simplest fix: read the cup champion from `world.competitions` in `computeSeasonGala` rather than re-resolving:

```typescript
// In computeSeasonGala — instead of re-running resolveDomesticCup:
const domesticCupChampions: Record<string, string> = {};
for (const lid of Object.keys(world.leagues).sort()) {
  // Find the most recent resolved domestic cup for this league.
  const keys = Object.keys(world.competitions)
    .filter((k) => k.startsWith(`domesticCup.${lid}.`))
    .sort()
    .reverse();
  const cup = keys[0] ? (world.competitions[keys[0]] as TournamentV2T) : null;
  if (cup) domesticCupChampions[lid] = cup.champion;
}
```

---

### CR-02: Player Ballon d'Or `consecutiveBallonDor` tracking is broken — player never accumulates the ledger

**File:** `src/domain/time/tickSeason.ts:305-317`, `src/stores/commands/seasonGala.ts:82-86`

**Issue:** When computing award candidates in `tickSeason`, the player is added to the pool with `consecutiveBallonDor: 0` and `lastBallonDorSeason: 0` unconditionally (lines 313-316). The ledger fields are never read from the player entity itself. This means the player can win the Ballon d'Or every season for 30 years without incurring the recency penalty that would be applied to an NPC winner — the rotation invariant (SC3 / invariant 5) is enforced only for NPCs stored in `namedStars`, not for the player. An infinite consecutive-win streak for the player is not only unrealistic but also causes the harness to silently pass invariant 5 (since the ledger tracks the winner id and a player can appear as winner every year — the ledger loop will throw when the player string `player.user.XXXX` appears more than 3 consecutive times).

Additionally, `computeSeasonGala` does the same (lines 82-86), and the star ledger update in `tickSeason` (lines 382-395) correctly updates `namedStars` but never updates the player entity. The player's Ballon d'Or history is therefore always empty (`ballonDorWins: 0`, `consecutiveBallonDor: 0`) regardless of how many they win.

**Fix:** Store Ballon d'Or palmare on the player entity or the career store, and read it when constructing the player's `AwardCandidate`. The simplest approach is to track a `ballonDorWins` and `consecutiveBallonDor` counter in `careerStore` and propagate them to the player candidate:

```typescript
// In tickSeason, after the starsWithLedger update:
const playerBallonDorWins = /* read from player or accumulated store */;
candidates.push({
  id: newPlayer.id,
  // ...
  ballonDorWins: playerBallonDorWins,
  consecutiveBallonDor: playerConsecutive,
  lastBallonDorSeason: playerLastSeason,
});
```

---

### CR-03: `createCareer` hardcodes the seed world to `'NL1'` regardless of the player's chosen league

**File:** `src/stores/commands/createCareer.ts:69-80`

**Issue:** The seed `WorldStateV2T` created at career start always uses `seedLeagueId = 'NL1'` with `league = loadLeague('league.NL1')`, regardless of which league the player picked in the LeagueClubScreen funnel step (D-39/D-40). The chosen club is written into `player.contract.clubId` correctly, but the seed world only registers `NL1` in `world.leagues`. When `toLiveWorld` later detects `anyPopulated === false` and calls `createWorld({ rng })`, it builds all 6 leagues correctly — so play is not immediately broken.

However, the `world.leagues` record in the committed save envelope contains only `{ NL1: { clubs: [...], squads: {}, ... } }`. If the save is migrated from v1 to v2 on a device that already has a save from before the full `createWorld` path fires, the `NL1`-only seed world is what gets migrated. Furthermore, on any future boot where `toLiveWorld` finds `anyPopulated === true` (e.g., if a future code change populates squads at creation), the player's chosen league will be silently absent from `world.leagues`, causing `leagueOfClub` to return `undefined` for their club and breaking `advanceMatchday`.

The comment says "toLiveWorld detects the unpopulated squads and expands the full 6-league world" — this is a fragile invariant that is not enforced by any type or runtime check.

**Fix:** Either build the full world at `createCareer` time and serialize it (preferred — removes the fragile `anyPopulated` deferred-expand pattern), or at minimum make the seed world league-agnostic (`leagues: {}`), so the deferred expand is always triggered:

```typescript
// Option B (minimal fix): use empty leagues to force full createWorld on first tick.
const world: WorldStateV2T = {
  leagues: {},
  row: { clubs: [] },
  competitions: {},
  namedStars: [],
  clubOveralls: {},
  seasonAwards: [],
  matchHistory: [],
};
```

---

### CR-04: `allocateSlots` infinite loop when all leagues are at capacity but `remaining > 0`

**File:** `src/domain/competitions/continental.ts:78-89`

**Issue:** The largest-remainder loop at lines 78-89 contains a guard: `if (i > order.length * SLOT_TOTAL) break;`. The condition is `i > order.length * SLOT_TOTAL` which for 6 leagues × 32 slots = 192 iterations before it breaks. However the logic increments `i` unconditionally but only decrements `remaining` when `floors[id] < (clubCounts[id] ?? 0)`. If all leagues are at capacity (every `floors[id] === clubCounts[id]`) and `remaining > 0` (which can happen with degenerate club counts), the break condition will eventually be hit after 192 no-op iterations — the loop exits without distributing the remaining slots, silently producing fewer than `SLOT_TOTAL` entrants. `resolveTournament` then receives fewer than 32 teams and the bracket's group-stage serpentine distribution places teams into groups that may have 3 instead of 4 members, producing `NaN` standings math when the single-group round-robin is computed on an odd team count.

In practice this only fires with degenerate input, but the silent slot-count mismatch reaching the tournament math rather than a clear error is a correctness risk.

**Fix:** After the loop, assert the slot total equals `SLOT_TOTAL` and throw explicitly if not, so callers get a clear error rather than corrupt bracket math:

```typescript
// After the while loop:
const totalAssigned = Object.values(floors).reduce((a, b) => a + b, 0);
if (totalAssigned !== SLOT_TOTAL) {
  // Fallback: distribute remaining to the leagues with the most capacity headroom.
  // Or throw with a clear message.
  throw new Error(
    `allocateSlots: could not fill ${SLOT_TOTAL} slots (assigned ${totalAssigned}). ` +
    `Club counts: ${JSON.stringify(clubCounts)}`
  );
}
```

---

## Warnings

### WR-01: `flushClosedSeasonToHistory` is fire-and-forget from `advanceMatchday` — a failed flush silently leaves match history un-offloaded

**File:** `src/stores/commands/advanceMatchday.ts:179`, `src/stores/careerStore.ts:352-366`

**Issue:** `void flushClosedSeasonToHistory(seasonResolved)` is called without awaiting. The comment says "a failed flush leaves the matches in MMKV (safe — they re-flush next close)". This is partially correct: the matches stay in MMKV. However, `dropClosedSeasonMatches` inside `flushClosedSeasonToHistory` runs only after the SQLite append succeeds. If the flush fails silently (e.g., SQLite init failure), the MMKV blob grows unboundedly across decades — the very save-size problem D-36 is designed to prevent. There is no retry mechanism and no error surfacing to the player.

**Fix:** At minimum log the failure to Sentry so it's visible in production; ideally surface a non-blocking toast warning. The pattern already exists in the codebase (error reporting convention):

```typescript
// In advanceMatchday:
flushClosedSeasonToHistory(seasonResolved).catch((err) => {
  // Sentry.captureException(err); // Phase 7
  console.warn('[advanceMatchday] season history flush failed:', err);
});
```

---

### WR-02: `pickWinner` in `awards.ts` draws from `rng.award` even for non-tied candidates — consuming extra draws on every non-tie

**File:** `src/domain/world/awards.ts:138-147`

**Issue:** The `pickWinner` loop at line 141 draws `rng.next() < 0.5` on a tie (`s === bestScore`). However, because floating-point scores are rarely exactly equal, this branch is almost never taken in practice. The issue is the inverse: when scores ARE equal, this is correct. But the draw consumption pattern is not documented as part of the SC5 golden contract, and more importantly, the `pickWinner` function is called FOUR times in `computeAwards` (Ballon d'Or, per-league MVPs × N, Golden Boot, national ranking is NOT via pickWinner). Each MVP call draws from `rng.award` depending on the number of leagues and whether ties occur. The number of leagues is runtime-variable (6 in Phase 2, potentially more later), so the draw count per season is not a fixed constant. This does not break correctness, but it does mean the `rng.award` stream position after `computeAwards` depends on how many league-MVP ties occurred, which could vary between the `tickSeason` and `computeSeasonGala` calls if the star roster or their stats differ between calls — which is exactly the scenario described in CR-01.

**Fix:** Document the expected draw range per `computeAwards` call in the resume-contract comment. This is a maintainability issue more than a correctness one given the name-derived stream, but it should be tracked for Phase 5 when the golden test pins may be extended.

---

### WR-03: `hydrate.ts` migrates without first validating the raw envelope — a malformed envelope's `schemaVersion` is cast unsafely

**File:** `src/persistence/hydrate.ts:20-35`

**Issue:** `validateAndMigrate` casts `raw` to `{ schemaVersion: number; payload: unknown }` without any validation (line 20-24). If `raw` is a non-object (e.g., a corrupt MMKV value returning a bare string or null), `candidate.schemaVersion` will be `undefined`, `runMigrations` receives `{ schemaVersion: undefined, payload: undefined }`, and the `while (cur.schemaVersion < current)` loop compares `undefined < 2` which is `false`, skipping migrations entirely. Then `SaveEnvelope.parse` is called with a `schemaVersion` of `undefined`, which fails with an unreadable Zod parse error rather than a clear "save corrupt" message.

The function is wrapped in a try/catch at the caller, so this doesn't crash the app — it falls through to the backup. But an envelope with a missing `schemaVersion` that is newer than `CURRENT_SCHEMA_VERSION` (e.g., a future build's save loaded on an older build) will be silently skipped to backup rather than throwing the intended "Save from newer app version" error.

**Fix:** Add a minimal structural check before the cast:

```typescript
function validateAndMigrate(raw: unknown): CurrentPayload {
  if (typeof raw !== 'object' || raw === null || typeof (raw as Record<string, unknown>).schemaVersion !== 'number') {
    throw new Error('hydrate: raw save is not a valid envelope (missing schemaVersion)');
  }
  const candidate = raw as { schemaVersion: number; payload: unknown };
  // ...
}
```

---

### WR-04: `002_world_v2` migration drops `matchHistory` silently when the v1 world carries one

**File:** `src/persistence/migrations/002_world_v2.ts:64-67`

**Issue:** The migration correctly reads `w.matchHistory ?? []` and places it at `world.matchHistory`. However it places match history at `world.matchHistory` (the v2 world-level field, D-35), while the v1 schema's `matchHistory` was per-league (also at the top level of `WorldStateV1` but semantically the same). This migration is correct. However the migrated player's `minutesPlayed` is defaulted by `{ minutesPlayed: 0, ...p.player }` — a spread where the new key comes FIRST. If `p.player` already carries a `minutesPlayed` key (e.g., a v1 save written by a pre-Phase-2 build that somehow has a `minutesPlayed: 500`), the player spread OVERWRITES the `0` default. This is the correct behavior (existing value wins). But the comment says "Default minutesPlayed to 0 on the migrated player" — the implementation is correct but the comment implies the default always wins, which is misleading.

More critically: the spread `{ minutesPlayed: 0, ...p.player }` means if `p.player` has NO `minutesPlayed` key, the result has `minutesPlayed: 0`. If `p.player` has `minutesPlayed: null` (possible from an older Zod `.nullable()` variant), the result has `minutesPlayed: null`, which violates `PlayerV1`'s `z.number().int().default(0)` schema and will fail the post-migration `SaveEnvelope.parse`. The schema uses `.default(0)` which only fires for `undefined`, not `null`.

**Fix:** Use nullish coalescing explicitly instead of relying on spread order:

```typescript
player: { ...p.player, minutesPlayed: (p.player.minutesPlayed as number | null | undefined) ?? 0 },
```

---

### WR-05: `runQualifiers` draws from `rng.intl` AFTER `buildGroups` has already drawn from the same stream — the stat-line draws are NOT documented in the resume contract

**File:** `src/domain/career/callup.ts:147-160`

**Issue:** `runQualifiers` calls `buildGroups(teams, 1, rng)` which draws from `rng` for every group-stage match (3 matches for 4 teams, each consuming 2 Poisson draws). Then, after the group stage, it calls `resolveAggregateMatch(nation, rival, rng)` again for each rival (lines 148-149) to get `homeGoals` for the player stat-line, consuming additional draws. This means the stat-line resolution re-runs the match outcomes on the same `rng` stream AFTER the group-stage draws have already advanced it — the `homeGoals` values for the stat line are NOT the same as the match outcomes recorded in the group standings. The stat line (goals, assists) is therefore computed from different match outcomes than the displayed group standings, which is internally inconsistent.

Additionally, the draw count consumed by `runQualifiers` is variable (depends on `rivals.length` and on `homeGoals` per match for the per-goal probability loops), making the `rng.intl` post-call state non-deterministic in goal count without knowing the exact Poisson samples.

**Fix:** Either derive the stat line from the group-standings results (reuse the scores that were already computed and stored in `group.standings`), or document that the stat-line draws are additional post-group draws and verify the golden test covers this path.

---

### WR-06: `createCareer` fallback seed uses `Math.random()` — non-reproducible on platforms without `crypto.randomUUID`

**File:** `src/stores/commands/createCareer.ts:22-25`

**Issue:** The `newSeed()` fallback at line 24 uses `Math.floor(Math.random() * 0xffffffff)`. This is only reached when `globalThis.crypto?.randomUUID` is absent — which CLAUDE.md says is available in RN 0.83/Hermes. However the fallback path exists and uses `Math.random()`, which CLAUDE.md explicitly bans from the sim/domain code. While this particular call is in the command layer (not the sim core), it seeds the deterministic Rng — if the seed itself is non-reproducible (not stored before first use), a save loaded on a different device cannot reproduce the career. In practice the seed IS stored in `rngSeed` in the committed career immediately, so resume is fine after the first save. The real risk is if `newSeed()` produces a seed that collides with another career's seed on the same device (the `Date.now()` component can repeat within the same millisecond in fast CI tests).

**Fix:** Remove the `Math.random()` fallback; it is provably unreachable on the target platform. If kept for safety, document it as unreachable and seed it from `Date.now()` plus a monotonic counter instead:

```typescript
// If crypto.randomUUID is truly absent:
let _fallbackCounter = 0;
function newSeed(): string {
  return `seed-${Date.now()}-${(++_fallbackCounter).toString(36)}`;
}
```

---

### WR-07: `computeSeasonGala` player Ballon d'Or stats come from the current-season store slice, which has already been reset before the gala screen renders

**File:** `src/stores/commands/advanceMatchday.ts:163-169`, `src/stores/commands/seasonGala.ts:80-86`

**Issue:** In `advanceMatchday` (lines 163-169), the call order is:
1. `computeSeasonGala(player, seasonResolved)` — reads `career.playerSeasonStats.goals` and `.assists`
2. `useCareerStore.getState().setGala(gala)` — stores the gala
3. `useCareerStore.getState().applyEosDelta(eos)`
4. `useCareerStore.getState().decrementContract()`

The gala is computed BEFORE `resetSeasonStats()`, which is good. However `dismissEos()` (lines 238-251) calls `resetSeasonStats()` BEFORE routing. The gala screen is navigated to from `dismissEosToGala()` which navigates AFTER `setGala`. If the player reaches the gala screen before `dismissEos` clears the stats, the stats are fine. But `computeSeasonGala` is called once and stored in `lastGala` — if `computeSeasonGala` itself reads `career.playerSeasonStats.goals` at the moment of the call (line 83 in `seasonGala.ts`), this is fine. The actual risk is CR-01's domain (different award results), not a stats-read race. This is confirmed correct.

However there is a subtler issue: `computeSeasonGala` (line 82) reads `career.playerSeasonStats` from the store at command-call time, but `careerStore.playerSeasonStats` includes `ratings[]` which grows throughout the season. If `advanceMatchday`'s `applyMatchResult` has already run for the current (just-ended) matchday (line 155), the stats are current. This is also correct. Marking as Warning because the ordering is non-obvious and fragile — a future refactor that moves `resetSeasonStats()` earlier would break the gala stats silently.

**Fix:** Add an explicit comment documenting the ordering invariant, and consider extracting the season-stat snapshot needed by the gala into a local variable before any mutations:

```typescript
// In advanceMatchday, at EOS branch:
const seasonStatsSnapshot = { ...useCareerStore.getState().playerSeasonStats };
// Pass seasonStatsSnapshot explicitly to computeSeasonGala instead of reading from store.
```

---

### WR-08: `ageCurve` post-peak formula returns values below -3 for players many years past peak — `endOfSeasonDelta` does not clamp the decline rate

**File:** `src/domain/progression/peakAge.ts:143-145`, `src/domain/progression/endOfSeasonDelta.ts:63`

**Issue:** `ageCurve` for a player 10 years past peak (e.g., age 40, peakAge 30, group `W_ST`) returns:
`-0.24 * 10 - 0.5 = -2.9`. Combined with `minutesFactor = 1` and a `rng.next() * 0.5` jitter up to 0.5, the raw delta per sub-stat is up to `1 * -2.9 * 1.5 = -4.35`, rounded to `-4`. For a player with 28 sub-stats, this is up to -112 OVR points per season, which will clamp at 1 but produces an implausibly steep cliff rather than a gradual decline. The Phase-2 INFRA-05 harness does NOT assert a minimum OVR floor for active players — only an age ceiling — so a 38-year-old player with OVR 1 will not trigger any invariant, but the gameplay result is that a player who survives to 38 is unplayable and any transfer offer generation will break down (market value approaches 0, no bids).

For D-34 (player does not retire in Phase 2), this is especially visible: the player ages indefinitely into a degenerate state.

**Fix:** Cap `ageCurve`'s post-peak return value so the worst-case per-season OVR drop stays realistic (e.g., max -1.5 even for a winger 15 years past peak):

```typescript
// In ageCurve, post-peak branch:
const yearsPast = age - peakAge;
return Math.max(-1.5, -DECLINE_RATE[group] * yearsPast - 0.5);
```

---

### WR-09: `selectQualifiers` builds `others` as a sparse array — positions beyond `advancePerGroup` create `undefined` holes

**File:** `src/domain/competitions/tournament.ts:192-197`

**Issue:** `others` is declared as `TournamentTeam[][]` and populated at `others[pos]` where `pos` ranges from 1 to `format.advancePerGroup - 1`. If `advancePerGroup > 2`, the inner arrays are pushed at `others[1]`, `others[2]`, etc. The final loop (lines 217-219) iterates `for (let pos = 1; pos < format.advancePerGroup; pos++)` and accesses `others[pos]`. Since `others` is initialized as `[]`, accessing `others[1]` before any group runner-up has been pushed returns `undefined`, and `qualifiers.push(...undefined)` throws a TypeError at runtime. This only occurs when `advancePerGroup >= 2` and at least one group has fewer than `advancePerGroup` teams in its standings (e.g., the Euros format where `bestThirds > 0` and a group has only 3 teams). The current Euros format (`advancePerGroup: 2`) is safe, but the guard `if (!others[pos]) others[pos] = []` is already present — the issue is that this guard is inside the `for (const group of groups)` loop (line 194-197) not in the final `qualifiers.push` loop. The final push loop does not guard against `others[pos]` being `undefined`:

```typescript
for (let pos = 1; pos < format.advancePerGroup; pos++) {
  if (others[pos]) qualifiers.push(...others[pos]); // undefined check missing
}
```

Wait — re-reading line 218: `if (others[pos]) qualifiers.push(...others[pos])` — the check IS present. Actually on re-reading: line 217 is `for (let pos = 1; pos < format.advancePerGroup; pos++) {` and line 218 is `if (others[pos]) qualifiers.push(...others[pos]);`. This IS guarded. This finding is retracted.

Replacing with actual finding: `others[pos]` is initialized lazily (`if (!others[pos]) others[pos] = []`) inside the group loop, so for `pos=1` the first-group runner-up is always set. This is safe. Downgrading this to Info.

---

### WR-09 (revised): `buildClosedSeasonRecord` writes `domesticCupChampion` as the league champion rather than capturing the actual league table winner

**File:** `src/stores/careerStore.ts:311-318`

**Issue:** `buildClosedSeasonRecord` populates `championPerLeague` by iterating `gala.domesticCupChampions` (the domestic-cup champions), NOT the league table winners. The `ClosedSeasonSummary` interface's `championPerLeague` field is documented as "the league champion club id per modeled league id" (historyStore.ts:22), but the implementation stores the domestic-cup champion instead. The league table winner is available on the live world at EOS time (`leagueChampions` in `tickSeason`'s summary), but `buildClosedSeasonRecord` does not have access to it — it only reads from `lastGala`, which carries `domesticCupChampions` but not `leagueChampions`.

This means the SQLite `season_summary` table records the wrong champion for each league. The history view (Phase 4) will surface incorrect league winners.

**Fix:** Either extend `GalaView` to carry `leagueChampions` alongside `domesticCupChampions`, or read the league table winner from the live world at flush time (before the season stats are reset):

```typescript
// In GalaView, add:
leagueChampions: Record<string, string>;

// In computeSeasonGala, populate it from league.table.rows[0]?.clubId.

// In buildClosedSeasonRecord, use s.lastGala.leagueChampions for championPerLeague.
```

---

### WR-10: `newgen.ts` `serial` counter is local to `backfillNewgens` and not seeded from any stable source — newgen IDs collide across seasons

**File:** `src/domain/world/newgen.ts:117`

**Issue:** The `serial` counter starts at 0 each time `backfillNewgens` is called. Newgen IDs are `newgen.${lid}.${clubId}.${serial.toString(36)}` and star replacements are `star.new.${serial.toString(36)}`. Across seasons, the first retirement each season produces `newgen.NL1.club.eredivisie.AJX.0`, the second produces `...1`, etc. Season 2's first retirement also produces `...0`. These IDs are used as keys in squads but only for the current season's state — they are not persisted across seasons as stable permanent IDs. However, if two different clubs in different seasons retire their index-0 NPC, both get the same ID `newgen.NL1.club.eredivisie.AJX.0`. If a newgen ever appears simultaneously in two league states (e.g., transferred), the duplicate ID will cause the `removePlayerFromSquad` function to filter out BOTH players when removing by ID.

The harness doesn't detect this because it doesn't track cross-season NPC ID stability. In the live app, NPC IDs are not surfaced to the player, but the transfer-window offer generation filters by `clubId` and `id`, so a duplicate ID in `league.squads` is a latent correctness issue.

**Fix:** Include the season number (available from the world's calendar) in the newgen ID to make IDs globally unique across seasons:

```typescript
const season = Object.values(world.leagues)[0]?.calendar.season ?? 0;
const id = `newgen.${lid}.${clubId}.s${season}.${(serial++).toString(36)}`;
```

---

## Info

### IN-01: `createCareer` seed world league-club mismatch goes undetected — no assertion that `player.contract.clubId` belongs to the registered seed league

**File:** `src/stores/commands/createCareer.ts:54-80`

**Issue:** The seed world registers `NL1`'s clubs but the player's `clubId` from the draft may be from any of the 6 leagues. There is no assertion that `clubId` is a member of `league.clubs`. The deferred `createWorld` expansion will rebuild all leagues correctly, but until then the seed world contains a player whose club is not in any registered league — `leagueOfClub` returns `undefined` if called on the seed world before the first tick.

**Fix:** Add a dev-mode assertion at the end of `createCareer` for the seed path.

---

### IN-02: `summerYearForSeason` uses `addYears` from `date-fns` unnecessarily for a simple arithmetic operation

**File:** `src/domain/competitions/worldClock.ts:37-40`

**Issue:** `addYears(base, season - 1).getUTCFullYear()` is equivalent to `BASE_YEAR + (season - 1)` since the base date is anchored to January 1 UTC with no timezone edge cases. The `date-fns` call adds a dependency and creates an implicit assumption that `BASE_YEAR` aligns with Jan 1 UTC. The function is pure and correct, but importing `date-fns` in a pure-math world-clock module is unnecessary overhead.

**Fix:** Replace with `BASE_YEAR + (season - 1)`.

---

### IN-03: `hydrate.ts` — `validateAndMigrate` does not verify the checksum on the pre-migration envelope

**File:** `src/persistence/hydrate.ts:17-36`

**Issue:** The save envelope contains a `checksum` field (visible in `SaveEnvelopeV1` / `SaveEnvelopeV2` in schema.ts), but `validateAndMigrate` never checks it. The checksum is presumably computed and verified elsewhere (likely in `MmkvSaveStore.write/read`), but the hydrate path does not re-verify it before migrating. A bit-flipped save that passes Zod structural validation but has a corrupt payload could be migrated and applied silently.

**Fix:** Verify the checksum at the start of `validateAndMigrate` before any migration runs.

---

### IN-04: `season-gala.tsx` — `headline` parsing splits on `:` which will fail for IDs containing colons

**File:** `src/ui/screens/career/season-gala.tsx:133`

**Issue:** `const [kind, id] = h.replace('headline.', '').split(':')` produces only two elements when the headline key has exactly one colon (`headline.ballonDor:player.user.abc123`). However, `id` would be `player.user.abc123` only if `.split(':')` returns the rest — but `String.split` without a limit splits on ALL colons, so `player.user.abc123` (no additional colons) is fine. However if an NPC star id were ever to contain a colon (unlikely but not validated), the destructuring would silently drop the remainder. This is low risk but worth noting given the pattern.

**Fix:** Use `split(':')` with a `maxSplit` of 2: `h.replace('headline.', '').split(':', 2)` — or use `indexOf` to split on the first colon only.

---

### IN-05: `leagueProvider.ts` — `LeagueClub` schema does not validate the `overall` field present on ROW clubs

**File:** `src/content/leagueProvider.ts:29-32`

**Issue:** `LeagueClub` only validates `id` and `tier`, but `RowClubMeta` separately validates `id`, `tier`, and `overall`. The `LeagueMeta.clubs` array uses `LeagueClub` — so if a league JSON accidentally includes an `overall` field on a club, it is silently dropped by Zod's default strict parsing (unless passthrough is configured). This is not a bug — Zod strips unknown fields by default — but it means a content authoring mistake (putting `overall` on a league club instead of a ROW club) will be silently swallowed rather than flagged as a validation error.

**Fix:** Add `.strict()` to `LeagueClub` if the intent is that league clubs never carry `overall`, so CI content validation catches accidental field additions.

---

_Reviewed: 2026-05-21T11:39:55Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
