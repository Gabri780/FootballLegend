---
phase: 05-spectator-drama-live-match-engine
reviewed: 2026-05-22T00:00:00Z
depth: standard
files_reviewed: 14
files_reviewed_list:
  - src/domain/competitions/liveTrigger.ts
  - src/domain/match/liveTimeline.ts
  - src/domain/match/penalty.ts
  - src/domain/match/shootout.ts
  - src/domain/match/synthesizeLine.ts
  - src/domain/match/liveBeat.ts
  - src/domain/rng/index.ts
  - src/stores/commands/watchLive.ts
  - src/stores/commands/intlWindow.ts
  - src/stores/commands/advanceMatchday.ts
  - src/ui/screens/live/LiveMatchScreen.tsx
  - src/ui/screens/live/ShootoutScreen.tsx
  - src/ui/screens/live/PenaltyChooser.tsx
  - tools/balance-sim/invariants.ts
findings:
  critical: 2
  blocker: 2
  warning: 6
  info: 4
  total: 12
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-05-22
**Depth:** standard
**Files Reviewed:** 14
**Status:** issues_found

## Summary

Phase 5 adds a live-match presentation layer over the existing aggregate resolver. The determinism architecture (`rng.liveMatch` as a name-derived sub-stream consuming zero base draws) is sound and correctly never recomputes a scoreline. The penalty math, shootout loop, and SC5 consistency invariant are well-constructed and well-tested at the domain level.

However, the central UI-to-domain wiring contains a **headline correctness defect**: the player's penalty choice — described throughout the codebase as "the SOLE in-match input of the entire game" — is **silently discarded** and has zero effect on the outcome. The shootout is pre-resolved with a hardcoded default choice before the player ever taps a corner. This is the marquee feature of the phase and it does not work. The structural single-input *guard* is correctly enforced (only `player-penalty` mounts a chooser), but the input it gates is inert.

A second blocker: `watchLiveLeagueMatch` mislabels league matches as `kind: 'continental'` and, on a level league scoreline, builds a shootout context — meaning a drawn league match (which never goes to penalties) can append a penalty shootout.

## Critical Issues

### CR-01: Player penalty choice is discarded — the "sole in-match input" has no effect on the outcome

**File:** `src/ui/screens/live/ShootoutScreen.tsx:151`, `src/stores/commands/watchLive.ts:71-86`, `src/domain/match/liveTimeline.ts:204-205`

**Issue:** The entire phase is framed around the player's penalty `{corner, power}` being the single meaningful in-match decision (D-16, repeated in `penalty.ts:5-6`, `shootout.ts`, `PenaltyChooser.tsx:16-23`). The wiring does not deliver it:

1. `watchLive` (watchLive.ts:71-86) builds the timeline with a `shootout` context that **omits `playerChoice`**.
2. `buildLiveTimeline` → `appendShootout` (liveTimeline.ts:204-205, 232-241) calls `resolveShootout` immediately at mount time. With no `playerChoice`, `resolveShootout` falls back to `DEFAULT_CHOICE = { corner: 'BL', power: 'firm' }` (shootout.ts:87) and resolves the player's kick right there.
3. The shootout outcome (`kick.scored`, `kick.outcome`, the running tally, the winner) is therefore fully baked into the static timeline route param *before the player sees the chooser*.
4. In `ShootoutScreen`, the chooser is mounted as `<PenaltyChooser onTake={() => setPendingTaken(true)} />` (ShootoutScreen.tsx:151) — the callback **ignores the `choice` argument** entirely. `PenaltyChooser` correctly emits `onTake({ corner, power })` (PenaltyChooser.tsx:131), but the parent throws it away and merely unblocks the pre-computed reveal.

Net effect: the player picks a corner and power; the result was decided with `{corner: 'BL', power: 'firm'}` regardless. The single most-emphasized interaction in the game is a no-op. This is a correctness/feature-integrity defect, not a style issue.

The domain layer is built correctly to support the real flow (`resolvePenalty`/`resolveShootout` accept `playerChoice` and the shootout test at shootout.test.ts:87-108 proves the choice changes the outcome) — it is purely the command/UI seam that fails to thread the choice through.

**Fix:** The shootout cannot be fully pre-resolved at mount if the choice is to matter. Either (a) defer the player's own kick resolution until `onTake` fires and resolve it then from the recorded choice, or (b) re-resolve the shootout in the screen once the choice is captured. Concretely, the chooser's choice must reach `resolvePenalty`:

```tsx
// ShootoutScreen.tsx — capture the choice and resolve the player's kick from it
<PenaltyChooser
  onTake={(choice) => {
    applyPlayerKick(choice); // resolve resolvePenalty(beat.penalty + choice, rng) here
    setPendingTaken(true);
  }}
/>
```

This requires restructuring so the player-penalty beat is resolved on input rather than baked in `appendShootout`. At minimum, `watchLive` must pass a real `playerChoice` — but since the choice is unknown at mount, the resolution of the player kick must move to the input handler. Add a regression test asserting that two different chooser selections can produce different shootout outcomes through the full screen path (the domain test exists; the screen path is untested — see WR-01).

### CR-02: A drawn league match can spawn a penalty shootout

**File:** `src/stores/commands/advanceMatchday.ts:293-320`, `src/stores/commands/watchLive.ts:60-86`

**Issue:** `watchLiveLeagueMatch` builds a `BracketTieV2T` from a resolved league scoreline and calls `watchLive(tie, { kind: 'continental', ... })` (advanceMatchday.ts:314-319). The comment at lines 302-310 explicitly notes "a league match never has [a shootout]" and relies on `drawnKO` to suppress it. But `watchLive` unconditionally builds a `shootout` context (watchLive.ts:78-83) for *any* tie, and `buildLiveTimeline` appends a shootout whenever `drawnKO && ctx.shootout` (liveTimeline.ts:204). `drawnKO = (homeGoals === awayGoals)` (liveTimeline.ts:197). A 1-1 / 2-2 league draw therefore satisfies `drawnKO === true` AND has a shootout context → the timeline appends penalty-shootout beats and routes the player into the `LiveShootout` micro-mode for a regular-season league fixture. League matches are not knockout ties and must never go to penalties.

The `kind: 'continental'` mislabel (advanceMatchday.ts:318) compounds this: the league fixture is tagged as a continental tie purely to satisfy the parameter, which is misleading and would mis-route any logic keying off `kind`.

**Fix:** `watchLive` must only attach a shootout context for genuine knockout ties. Thread a flag (e.g. `needsShootout` or reuse `kind`) so league matches pass no `shootout`:

```ts
// watchLive.ts — only build the shootout context for KO ties that can need a winner
const isKnockout = opts.kind !== 'league'; // or an explicit opts.needsShootout
const timeline = buildLiveTimeline(tie, {
  ...,
  ...(isKnockout ? { shootout: { playerSlot, playerSide, takerStats, keeperRating } } : {}),
}, rng.liveMatch);
```

and add a `'league'` member to the `kind` discriminator (or a dedicated flag) instead of mislabelling league matches as `'continental'`.

## Warnings

### WR-01: No test covers the player-penalty input → outcome path through the screen

**File:** `src/ui/screens/live/__tests__/liveMatch.guard.test.tsx`, `src/stores/commands/__tests__/liveTriggerWiring.test.ts`

**Issue:** The guard test proves exactly one chooser mounts (CD-06), and the domain shootout test proves the choice matters in isolation (shootout.test.ts:87-108). No test exercises the *integration*: tap a corner/power in `ShootoutScreen` and assert the outcome reflects the choice. That gap is precisely why CR-01 shipped undetected — every existing test passes despite the choice being discarded. The guard test even renders `onTake={() => setPendingTaken(true)}` indirectly without ever firing it with a real selection.

**Fix:** Add a screen-level test that selects a corner + power, presses "Take the kick", and asserts the resolved kick used the recorded choice (e.g. by injecting a deterministic rng and comparing against `resolvePenalty` with the same choice). This would have caught CR-01.

### WR-02: `playerSlot` can exceed the standard kick order, making the player's kick unreachable in regulation

**File:** `src/stores/commands/watchLive.ts:70`, `src/domain/match/shootout.ts:94`

**Issue:** `playerSlot` is mapped to `{1,2,4,5}` from composure (watchLive.ts:70). Slot 4 and 5 are only reached if the shootout runs that deep without being decided. A low-composure player (slot 5) frequently never gets a kick because the standard 5 often decides earlier — so the "sole input moment" silently never arrives for a meaningful fraction of low-composure players. This is arguably intended (D-15 "it can end first"), but slot 5 specifically is the *last* standard kick and is skipped by `decidedInStandard` early-exit in the majority of shootouts, heavily biasing the input-moment availability against low-composure players. Combined with CR-01 this is masked; once CR-01 is fixed, low-composure takers will rarely ever choose a penalty. Worth confirming this is the intended UX rather than a slot-derivation bug.

**Fix:** Confirm the design intent. If the penalty moment should reliably occur for the protagonist, bias `playerSlot` toward earlier slots (1–3) regardless of composure, or guarantee the player kicks in sudden death.

### WR-03: `nTotal` clamp can drop below `goalBeats + 1`, silently losing goal beats for high-scoring ties

**File:** `src/domain/match/liveTimeline.ts:157-161`

**Issue:** `nTotal = Math.min(MAX_BEATS, Math.max(floor, eventfulness))` caps total beats at 15. `nonGoalCount = Math.max(0, nTotal - goalBeats - 1)`. The goal beats themselves are always emitted (the loop at 166-182 iterates all `goalSlots`), and the final whistle is always pushed — so a tie with `goalBeats + 1 > 15` (i.e. 15+ total goals) would produce *more* than `MAX_BEATS` beats, violating the documented "8..15 beats" invariant. The fuzz test (liveTimeline.test.ts:37-45) only ranges `hg` 0-5 and `ag` 0-4 (max 9 goals), so this boundary is untested. A 9-9 continental tie (implausible but not impossible from the aggregate resolver if it ever produces high scorelines) would emit 19 goal beats + whistle = 20 beats. The clamp protects `nonGoalCount` but not the goal beats.

**Fix:** Either document that the [8,15] bound assumes `goalBeats <= 13`, or clamp goal-beat emission. Given real KO scorelines are low, severity is bounded, but the invariant comment (liveTimeline.ts:30, 156) overstates the guarantee. Add an explicit assertion or a fuzz case covering `goalBeats > 13`.

### WR-04: `PENALTY_CORNERS.includes(input.corner)` relies on a non-narrowing `as const` array — runtime-correct but type-fragile

**File:** `src/domain/match/penalty.ts:79-84`

**Issue:** `PENALTY_CORNERS.includes(input.corner)` works at runtime, but `input.corner` is typed `PenaltyCorner`, so `Array.prototype.includes` on the `readonly [...]` tuple type-checks against the narrow type and TypeScript may reject a runtime-arbitrary value without the `String(input.corner)` cast already present. The validation is correct (good — it genuinely guards the trust boundary), but the pattern is subtly relying on the value actually being untrusted at runtime while the type system believes it is already constrained. This is fine in practice; flagging because the security guarantee depends on the caller actually being able to pass an invalid value (which it can, via the route param / serialized save), and a future refactor that trusts the type could remove the check.

**Fix:** Keep the runtime check. Consider validating the choice with the project's Zod layer at the route-param boundary (the timeline is a navigation param and could be deserialized) so the enum constraint is enforced at the trust boundary, not only inside `resolvePenalty`.

### WR-05: League fixture timeline carries a shootout context that wastes an `rng.liveMatch` run and is discarded

**File:** `src/stores/commands/watchLive.ts:78-86`, `src/domain/match/liveTimeline.ts:204`

**Issue:** Even setting aside CR-02 (drawn league draw → shootout), for a non-drawn league match the `shootout` context is built and passed but never used (`drawnKO === false` short-circuits at liveTimeline.ts:204). This is dead data threaded through the command for every league watch-live. Minor, but it muddies the contract and is the same root cause as CR-02.

**Fix:** Resolved by the CR-02 fix (don't build the shootout context for league matches).

### WR-06: `LiveMatchScreen` empty-beats path calls `proceed()` during render-phase effect without guarding double-invocation cleanly

**File:** `src/ui/screens/live/LiveMatchScreen.tsx:118-129`

**Issue:** The effect at 118-129 calls `proceed()` when `beats.length === 0`. `proceed` either navigates to `LiveShootout` (guarded by `doneRef`) or calls `setShowRecap(true)`. If `beats.length === 0` and there is no shootout, `setShowRecap(true)` runs on every effect re-run until the component unmounts (the effect deps include `proceed`, which is stable, so it runs once — acceptable). But the empty-beats branch returns no cleanup and shares the effect with the `revealed >= beats.length` branch; the control flow is hard to follow and a future edit could re-trigger navigation. The `hasShootout && timeline` branch in `proceed` is `doneRef`-guarded, but `setShowRecap(true)` is not idempotent-guarded. Low risk today; flag for clarity.

**Fix:** Split the empty-beats handling into its own effect, or guard `setShowRecap` behind `doneRef`/`showRecap` to make the single-transition intent explicit.

## Info

### IN-01: `keeperRating` is hardcoded to 68 in the command layer

**File:** `src/stores/commands/watchLive.ts:83`

**Issue:** The shootout/penalty keeper rating is a magic `68` (and `NPC_KEEPER_RATING = 68`, `NPC_TAKER_STRENGTH = 70` in shootout.ts:29-30). The comment at watchLive.ts:64-65 says "the keeper rating uses the opponent's aggregate defending-night signal," but it does not — it is a constant. Either wire the opponent's real strength or fix the comment.

**Fix:** Derive `keeperRating` from the opponent club's overall, or correct the misleading comment.

### IN-02: `synthesizeLine` defaults `defending`/`physical` silently to 50 / via `?? 50` in two places

**File:** `src/domain/match/synthesizeLine.ts:75`, `src/stores/commands/watchLive.ts:51-54`

**Issue:** `attrs.defending ?? 50` (synthesizeLine.ts:75) and `subStats.finishing ?? 50` etc. (watchLive.ts) scatter the same `50` default across layers. If a sub-stat is genuinely missing this silently produces an average-defender line. Acceptable as a defensive default; flagging the duplicated magic number.

**Fix:** Extract a shared `DEFAULT_SUBSTAT = 50` constant, or validate `subStats` completeness upstream.

### IN-03: `advancerId` computed but never used by the live layer for league matches

**File:** `src/stores/commands/advanceMatchday.ts:302-310`

**Issue:** `advancerId` is computed for the synthetic league tie purely to satisfy the `BracketTieV2T` shape and is acknowledged as irrelevant in the comment. This is a schema-shape smell — the live layer reuses a knockout-tie type for a non-knockout fixture. Not a bug, but indicates the `BracketTieV2T` type is being overloaded.

**Fix:** Consider a narrower input type for the live layer that doesn't require `advancerId`, decoupling league watch-live from the bracket schema.

### IN-04: Shootout NPC kick variant cycles deterministically by index, not by rng

**File:** `src/domain/match/liveTimeline.ts:272`

**Issue:** NPC shootout-kick copy variant is `((kick.index - 1) % SHOOTOUT_KICK_VARIANTS) + 1` — a fixed cycle, while every other beat uses `pickVariant(kind, rng)`. This is harmless (cosmetic copy) and deterministic, but inconsistent with the rest of the beat-flavor system and means the first three NPC kicks always show variants 1,2,3 in order. Minor polish.

**Fix:** For consistency, use `pickVariant('shootout-kick', rng)` — but verify it does not perturb the determinism the shootout tests pin (it consumes from the same `rng.liveMatch` stream, which is fine since the scoreline is never on that stream).

---

_Reviewed: 2026-05-22_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
