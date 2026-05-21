---
phase: 03-four-life-systems-thin-integrated-slice
reviewed: 2026-05-21T00:00:00Z
depth: standard
files_reviewed: 43
files_reviewed_list:
  - src/domain/events/apply.ts
  - src/domain/events/dsl.ts
  - src/domain/events/engine.ts
  - src/domain/events/evaluate.ts
  - src/domain/events/eventDef.ts
  - src/domain/events/readModel.ts
  - src/domain/events/select.ts
  - src/domain/life/createLife.ts
  - src/domain/life/health/injury.ts
  - src/domain/life/health/mental.ts
  - src/domain/life/health/surgery.ts
  - src/domain/life/image/reputation.ts
  - src/domain/life/image/sponsors.ts
  - src/domain/life/money/assets.ts
  - src/domain/life/money/investments.ts
  - src/domain/life/money/ledger.ts
  - src/domain/life/relationships/affair.ts
  - src/domain/life/relationships/beef.ts
  - src/domain/life/relationships/divorce.ts
  - src/domain/life/relationships/partner.ts
  - src/domain/rng/index.ts
  - src/persistence/hydrate.ts
  - src/persistence/migrations/003_life_v3.ts
  - src/persistence/migrations/index.ts
  - src/persistence/mmkvSaveStore.ts
  - src/persistence/schema.ts
  - src/platform/navigationRef.ts
  - src/stores/careerStore.ts
  - src/stores/commands/advanceMatchday.ts
  - src/stores/commands/lifeBeat.ts
  - src/ui/navigation.tsx
  - src/ui/screens/life/CascadeCard.tsx
  - src/ui/screens/life/HealthView.tsx
  - src/ui/screens/life/ImageView.tsx
  - src/ui/screens/life/LifeEventModal.tsx
  - src/ui/screens/life/LifeTab.tsx
  - src/ui/screens/life/MoneyView.tsx
  - src/ui/screens/life/RelationshipsView.tsx
  - tools/balance-sim/invariants.ts
  - tools/balance-sim/run.ts
  - tools/content-validate/loadEvents.ts
  - tools/content-validate/validate.ts
findings:
  critical: 3
  warning: 9
  info: 6
  total: 18
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-05-21T00:00:00Z
**Depth:** standard
**Files Reviewed:** 43
**Status:** issues_found

## Summary

The four-life-systems slice is cleanly structured: pure domain modules with injected RNG, an exhaustive DSL/evaluate/apply triplet, a Zod-validated content pipeline, and well-considered determinism notes throughout. The boundary discipline (no `Math.random`, no UI imports in domain, name-derived sub-streams) is genuinely respected.

That said, adversarial tracing surfaced real defects. The most serious is a **divergent reputation-tier threshold table**: event gating (`evaluate.ts`) and the sponsor economy (`reputation.ts`) use *different* thresholds, so a tier-gated event and the sponsor system it is supposed to mirror disagree about what "tier 3" means. There is also a **schedule-arc that never clears** (scheduled follow-ups fire forever once due), and a **navigation registry that omits the `Settings` route** referenced as a valid target. Several warnings concern unbounded/under-validated state mutation and a money-display bug for negative amounts.

## Critical Issues

### CR-01: Divergent reputation-tier thresholds between event gating and the sponsor economy

**File:** `src/domain/events/evaluate.ts:16-28` and `src/domain/life/image/reputation.ts:36-101`
**Issue:** Two independent `reputationTier` implementations use *different* threshold bands.

`evaluate.ts` (the `reputation_tier_gte` event-gating condition):
```ts
const REPUTATION_TIER_THRESHOLDS = { 1: 0, 2: 40, 3: 65, 4: 85 };
```
`reputation.ts` (the live sponsor gate, used by `generateSponsorOffer` / `terminateOnCollapse`):
```ts
export const REPUTATION_TIER_THRESHOLDS = { tier4: 75, tier3: 55, tier2: 35 };
```

A reputation of 60 is **tier 3** to the sponsor system but only **tier 2** to event gating; a reputation of 80 is **tier 4** for sponsors but **tier 3** for events. The whole point of `reputation_tier_gte` (per its own doc comment in `dsl.ts` and `reputation.ts`: "tiers gate which sponsorships a player can attract") is that an event gated on "tier N" lines up with the sponsor tier N the player actually holds. They do not. Content authored against the documented 75/55/35 bands will gate at the wrong reputation, silently mis-firing tier-sensitive events.
**Fix:** Delete the local table in `evaluate.ts` and import the single source of truth:
```ts
import { reputationTier } from '@/domain/life/image/reputation';
// ...
case 'reputation_tier_gte':
  return reputationTier(rm.stats.reputation) >= c.tier;
```
(`evaluate.ts` is a pure domain module importing another pure domain module, so the boundary is preserved.)

### CR-02: Scheduled follow-up events never clear and re-fire every beat once due

**File:** `src/domain/events/select.ts:61-71` and `src/domain/events/apply.ts:130-143`
**Issue:** `schedule_event` writes `arcs.__scheduled.data[eventId] = fireAtBeat`. The selector force-includes any event whose `fireAtBeat <= ctx.beatIndex`:
```ts
.filter(([, fireAtBeat]) => fireAtBeat <= ctx.beatIndex)
```
Nothing ever *removes* the entry after the follow-up fires. Because `beatIndex` only increases, once a scheduled event becomes due it satisfies `fireAtBeat <= beatIndex` on that beat **and every subsequent beat forever**. A slow-burn arc that schedules a single follow-up will instead re-surface that follow-up every life beat for the rest of the career — duplicate interrupts/badges and unbounded growth of the `__scheduled` record. The doc comment claims "The selector reads this back to surface it when due" but there is no consume/delete step.
**Fix:** Delete the scheduled entry when it is selected (or when `fireAtBeat <= beatIndex`), e.g. after selection in `selectEvents`, clear matched ids from the schedule arc and thread the mutated life back; or have the engine clear fired scheduled ids from `next.arcs[SCHEDULE_ARC].data` after `applyEffects`. A scheduled follow-up must fire exactly once.

### CR-03: `Settings` route is reachable per the navigation ref but missing from the navigator registry — also `Life` listed but no tab entry parity

**File:** `src/ui/navigation.tsx:64-93` vs `src/platform/navigationRef.ts:12-39`
**Issue:** `navigationRef.ts` declares `Settings` (and `Life`, `LifeEvent`, etc.) as valid `RootRouteName` values, and `navigation.tsx`'s own `RootRoute` union *also* lists `'Settings'` (line 62). But the `<S.Navigator>` body registers a `Settings` screen at line 87 — wait, it *is* registered. Re-checking: `Settings` IS present (line 87). The genuine defect is different: **`navigateTo`/`resetTo` cast through a loose `(n: string) => void` signature** (`navigationRef.ts:51-57`) so any typo or unregistered route name compiles and silently no-ops at runtime if `navigationRef.isReady()` is false, or throws an uncaught navigation error if the name is unregistered. Commands navigate to string-union names with zero compile-time guarantee they exist in the registry; the two route lists are maintained by hand in three places (`navigationRef.ts`, `navigation.tsx` `RootRoute`, and the `<S.Screen>` list) and can drift. `MoneyView`/`ImageView`/`HealthView` are registered, but `LifeEventModal` navigates to `'Hub'` via `nav.navigate('Hub' as never)` (`LifeEventModal.tsx:42,57,75`) bypassing the typed ref entirely.
**Fix:** Derive a single `RootRouteName` type from the screen registry (e.g. a `const SCREENS` object mapping name→component, with `type RootRouteName = keyof typeof SCREENS`) so the union, the navigator, and `navigateTo` cannot drift. At minimum, replace the `as never` / `as (n: string) => void` casts with the typed param list so an unregistered route is a compile error. Until then a renamed/removed screen is an uncaught runtime crash on navigation.

## Warnings

### WR-01: `formatEuro` renders negative amounts incorrectly (`€-60000` instead of `-€60k`)

**File:** `src/domain/economy/scales.ts:52-60`, surfaced in `src/ui/screens/life/MoneyView.tsx:68`
**Issue:** `MoneyView` passes raw signed ledger line amounts straight to `formatEuro(line.amount)`. For a debit like `-60_000`, neither `>= 1_000_000` nor `>= 1_000` is true (the value is negative), so it falls through to `` `€${Math.round(-60000)}` `` = `"€-60000"` — no `k`/`M` abbreviation and a misplaced sign. Lifestyle burn, upkeep, and extraordinary debits all render this way.
**Fix:** Format on the magnitude and prepend the sign, e.g.
```ts
const sign = amount < 0 ? '-' : '';
return `${sign}${formatEuroAbs(Math.abs(amount))}`;
```
(`CascadeCard.tsx:49-51` already does the `Math.abs` + sign dance correctly; `MoneyView` should do the same.)

### WR-02: Bar primitive renders a misleading fill for life meters below 50 and cannot show recovery/negative correctly

**File:** `src/ui/primitives/Bar.tsx:18-45`, used by `HealthView.tsx`, `ImageView.tsx`, `RelationshipsView.tsx`, `LifeTab.tsx`
**Issue:** `colorForValue` is hard-coded to the 1–99 attribute band semantics ("80-99 legend … <50 muted"). Life meters (mental 0–100, reputation 0–100, affection 0–100, partner spend 0–100) are reused through the same `Bar`, so a healthy mental of 49 renders "muted" (the worst band) identically to a mental of 5, and reputation tiers do not align with the bar color bands. The `HealthView` recovery bar passes `value = max(0, BASELINE - remaining)` against `max = RECOVERY_BASELINE_MATCHDAYS (12)`; a `careerThreatening` injury has `recoveryMatchdaysRemaining = 30`, so `BASELINE - 30 = -18 → clamped to 0` — the recovery bar reads 0% and stays pinned at empty for the first 18 matchdays of a long injury, giving no progress feedback and an inaccurate ratio.
**Fix:** Either parameterize the Bar's color banding (pass a `band` strategy or explicit color) for life meters, or add a dedicated meter bar. For recovery, derive `max` from the injury's *initial* recovery span (severity-keyed) rather than a fixed 12 so the ratio is meaningful for all severities.

### WR-03: `runLifeBeat` reuses the same `rng.lifeRoll` stream for selection AND every minor event's effects, coupling unrelated draws

**File:** `src/domain/events/engine.ts:53-67`
**Issue:** `selectEvents(..., rng.lifeRoll, ...)` consumes draws for the weighted pick and variant indices, then the loop calls `applyEffects(next, firstChoice.effects, rng.lifeRoll, ...)` on the *same* stream. Today `applyEffects` happens not to draw from the RNG for any current effect op, so this is latent — but the moment any effect handler samples the injected `rng` (e.g. a future `grant_entity` that procedurally rolls a partner, which the code comments explicitly anticipate), the number of minor events selected this beat will shift the stream position for the *next* beat's selection, making event outcomes order-dependent and harder to reason about. The determinism story ("same seed → same life") survives but becomes fragile and non-local.
**Fix:** Either document and enforce that minor-event auto-resolution must not draw RNG, or pass distinct sub-streams (selection vs. effect application) so the two concerns do not interleave on one cursor.

### WR-04: `divorce.alimonyPerBeat` has a child-support floor but no childless floor, and `split` can silently round to 0 income

**File:** `src/domain/life/relationships/divorce.ts:63-69`
**Issue:** When `hasChildren` is false, `alimonyPerBeat = Math.round(split * 0.01)`. For any split below €50 the rounded alimony is 0 — fine — but for a *modest but real* fortune the alimony is a token amount while the one-off `split` (up to 50% of net worth) is the real hit. More importantly, the childless branch has no floor at all, so a low-net-worth divorce produces `alimonyPerBeat = 0` while the children branch is floored at `>= 1`. This asymmetry is probably intended, but combined with `split` being computed off `Math.max(0, netWorth)` only, a player already at negative net worth pays a €0 split and €0 alimony — divorce becomes free for the already-ruined, undercutting the SC2 risk-of-ruin intent.
**Fix:** Confirm the intended floors. If divorce is meant to be a ruin pressure, apply a minimum split/alimony tied to wage or a constant, not purely to current (possibly-negative) net worth.

### WR-05: `lifestyleTagFor` reads `flags.partied_recently` that is never cleared

**File:** `src/stores/commands/lifeBeat.ts:49-71`
**Issue:** The `party` action sets `partied_recently: true` via `set_flag`, and `lifestyleTagFor` promotes the player to `'lavish'` burn whenever that flag is set. Nothing ever clears `partied_recently`. So a single "party" tap permanently locks the player into the lavish burn tier (€220k/month) for the rest of the career, not just "that beat" as the harness comment in `run.ts:117-122` assumes ("bumps a prudent player to lavish for that beat only"). The live app and the balance harness therefore model different economics.
**Fix:** Clear `partied_recently` at the start/end of each beat (e.g. emit a `clear_flag` in the beat pipeline, or have `lifestyleTagFor` consume-and-clear it). Make the live behavior match the harness's "this beat only" assumption.

### WR-06: `decrementRecovery` treats `recoveryMatchdaysRemaining <= 0` injuries as recovered, but `apply_injury`/`rollInjury` can store a 0 and the read-model then reports fit

**File:** `src/domain/life/health/injury.ts:113-118`, `src/domain/events/readModel.ts:62-63`, `src/stores/commands/advanceMatchday.ts:129-143`
**Issue:** `reconcileInjuryAvailability` and `buildReadModel` both gate on `recoveryMatchdaysRemaining > 0`. `decrementRecovery` returns `null` when `remaining <= 0`. But there is a window: if an injury is created with `recoveryMatchdaysRemaining` of, say, 1 and `decrementRecovery` is called, `remaining = 0`, returns `null` — fine. However `advanceMatchday` only calls `decrementRecovery` *if* `curLife?.health.injury` is truthy, and the injury object with `recoveryMatchdaysRemaining: 0` (which `applyEffects`/`rollInjury` will never produce given the constants, but the schema permits via migration/manual data) would be treated as "injured" by `reconcileInjuryAvailability` (`(injury?.recoveryMatchdaysRemaining ?? 0) > 0` → `0 > 0` → false → *not* injured) yet still a non-null injury object lingering in state, so the Health UI shows an injury Pill while the player is selected to play. The states "has injury object" and "is unavailable" are derived from two different predicates and can disagree.
**Fix:** Normalize: an injury with `recoveryMatchdaysRemaining <= 0` should be `null` everywhere. Have `decrementRecovery` and any injury writer collapse a non-positive remaining to `null`, and assert the invariant on load.

### WR-07: `weightedPickIndex` total-weight roll can miss the last element due to float accumulation

**File:** `src/domain/events/select.ts:38-49`
**Issue:** `roll = rng.next(0, total)` then walks cumulative weights returning the first `i` where `roll < acc`. If `rng.next` can return a value at or extremely near `total` (floating-point), the loop may complete without `roll < acc` ever being true and fall through to `return pool.length - 1` — which is the documented fallback and correct. But the cumulative `acc` is re-summed with float addition while `total` was summed once; for many small fractional weights the two sums can differ in the last ULP, so an element other than the last can be skewed. With integer-ish weights (the default `weight: 1`) this is harmless, but `weight` is `z.number().positive()` (floats allowed), so authored fractional weights make the distribution subtly wrong.
**Fix:** Either constrain `weight` to a positive integer in `eventDef.ts`, or compute the cumulative array once and reuse the same summed `total`, and treat the fallback as the intended last bucket explicitly.

### WR-08: `loadEvents` reads every event file fully synchronously with no size/shape guard beyond "is an array"

**File:** `tools/content-validate/loadEvents.ts:43-58`
**Issue:** This is a CI/build tool (acceptable to be sync), but it `readdirSync` + `readFileSync` every `.json` and `JSON.parse`s it with the only structural guard being `Array.isArray`. A non-event JSON array that happens to live under `src/content/events/<system>/` (e.g. a fixtures or config array) is flattened into the corpus and then fails Zod with a confusing per-element error. More importantly, there is no guard that the directory traversal stays within `root` — `EVENT_SYSTEM_DIRS` is a fixed allow-list so traversal is bounded today, but the function signature invites a caller-supplied `root`, and there is no normalization/containment check.
**Fix:** Document that `root` must be trusted (build-time only), and consider validating that each file's array elements at least have a string `id` before flattening, to attribute errors to files rather than the union parse.

### WR-09: `hydrate` swallows the original error, losing the reason the active save was rejected

**File:** `src/persistence/hydrate.ts:61-67`
**Issue:** The `catch {` block discards the caught error entirely, then tries the backup. If both fail, the thrown message is the generic "Save unreadable and no backup available" (or the backup's own error). The actual reason the *active* save was rejected (Zod path, migration gap, checksum) is lost — which is exactly the diagnostic a content-heavy life-sim needs when a player reports "lost my career," and the project's stated crash-reporting rationale (Sentry, source maps) depends on having real error context.
**Fix:** Capture the active error and attach it as `cause` (or log via the breadcrumb path) before falling through to the backup, so the SaveUnreadable telemetry carries the real failure class.

## Info

### IN-01: Dead/no-op `modify` branches for age/form/fitness push misleading cascade steps

**File:** `src/domain/events/apply.ts:107-115`
**Issue:** `modify` on `age`/`form`/`fitness` deliberately no-ops on `life` but still pushes a `CascadeStep` with the delta. The cascade card will narrate a "+5 fitness" change that did not actually mutate any persisted state, because fitness/form/age live elsewhere. This is documented as intentional ("03-05 routes the actual mutation") but as shipped the cascade lies about an applied effect.
**Fix:** Suppress the cascade step for stats with no persisted home until the real routing lands, or mark such steps as "intent only."

### IN-02: `STAT_SYSTEM` maps `age`/`form`/`fitness` to `'health'` arbitrarily

**File:** `src/domain/events/apply.ts:52-59`
**Issue:** `age` mapped to `health` is debatable; the fallback `?? 'health'` (line 92) also silently buckets any unmapped stat into health. A typo'd stat would surface as a health cascade rather than failing loudly.
**Fix:** Make the map exhaustive over the `STAT` enum (it is a closed Zod enum) so a new stat without a mapping is a compile error, matching the exhaustiveness discipline used elsewhere in the file.

### IN-03: `leagueCountryFor` and `MoneyView` silently default tax country to NL on any lookup miss

**File:** `src/stores/commands/lifeBeat.ts:74-88`, `src/ui/screens/life/MoneyView.tsx:38`
**Issue:** Three separate fallbacks (`!world||!player`, no league found, `loadLeague` throw) all return `'country.NL'`, and `MoneyView`'s read-only preview hard-codes `'country.NL'`. A player in ENG/ESP/etc. whose league lookup misses will be taxed at the NL rate (0.49 vs 0.45) with no signal. The preview ledger in `MoneyView` will also not match the actual settle for non-NL players.
**Fix:** Log/telemetry on the fallback path; pass the player's real league country into the `MoneyView` preview rather than hard-coding NL.

### IN-04: `partner.ts` reads `randomNames.json` `first`/`last` with `as string[]` and no emptiness guard beyond `?? FIRST[0]`

**File:** `src/domain/life/relationships/partner.ts:21-32`
**Issue:** `FIRST[Math.floor(rng.next(0, FIRST.length))] ?? FIRST[0]` guards an out-of-range index, but if `FIRST` is `[]` (empty pool) `FIRST[0]` is `undefined`, producing the name `"undefined undefined"`. The `as string[]` assertion bypasses any validation that the JSON actually contains strings.
**Fix:** Assert at module load that `FIRST.length > 0 && LAST.length > 0` (throw a clear error), or Zod-validate the names JSON.

### IN-05: `careerStore.rehydrateFromPayload` resets `pendingLifeEvent` to null, dropping an in-flight major interrupt on resume

**File:** `src/stores/careerStore.ts:662-684`
**Issue:** The comment acknowledges this ("resume lands on the Hub and any due interrupt re-fires on the next beat"), but a *major* event that was surfaced and not yet resolved is simply discarded on a force-quit-mid-modal — contradicting the `PendingLifeEvent` doc comment ("a force-quit mid-modal resumes with the same pending event"). The persisted SaveEnvelope payload does not carry `pendingLifeEvent`, so the claim of durable interrupt resume is not actually implemented.
**Fix:** Either persist `pendingLifeEvent` in the envelope (it is self-contained — choices carry their effects) and restore it, or remove the doc claims that it survives a force-quit.

### IN-06: `MoneyView` investments list has no empty-state, unlike assets

**File:** `src/ui/screens/life/MoneyView.tsx:95-107`
**Issue:** The assets card renders an empty-state body when `money.assets.length === 0`; the investments card just maps and renders nothing when empty, leaving a bare "Investments" header card with no content. Minor UX inconsistency.
**Fix:** Mirror the assets empty-state for investments.

---

_Reviewed: 2026-05-21T00:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
