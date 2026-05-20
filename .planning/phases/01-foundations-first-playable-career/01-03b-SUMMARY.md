---
phase: 01-foundations-first-playable-career
plan: 03b
subsystem: ui
tags: [funnel, character-creation, ui-primitives, navigation, command, raw-player-name, i18n-discipline, eas-deferred]

# Dependency graph
requires:
  - "01-01b: UI primitives (Screen/Text/Button/IconButton), navigation stack, Origin screen, App.tsx boot path, theme tokens, careerStore draft actions"
  - "01-03a: generatePlayer signature, leagueProvider.loadLeague, contentProvider displayName/countryIds, SPECIALTY_BOOSTS, funnel i18n keys, RawPlayerName regex, tightened PlayerV1"
provides:
  - "Four UI primitives: Card (rounded surface, elevated/accent), ListRow (48pt tappable row + selected accent border), Pill (tier/boost tag), Bar (value-banded attribute fill UI-SPEC L97-105)"
  - "Five-screen linear funnel: Origin (search+select) -> Position (10) -> Attributes/specialty (5 cards w/ boost pills) -> StartingClub (18 Eredivisie clubs + tier pill) -> Confirm (name TextInput + Random + summary + FIFA preview + Start career)"
  - "createCareer command (src/stores/commands/createCareer.ts) — materializes draft into committed Player via generatePlayer, writes initial world + rngState snapshot, flushes MMKV, resets to HubStub"
  - "dispatch(name, payload) command registry (src/stores/commands/index.ts)"
  - "commitCareer careerStore action — atomic player/world/seed/rngState write + draft clear"
  - "platform navigationRef (src/platform/navigationRef.ts) — imperative nav for the application layer without importing src/ui (boundaries)"
  - "Curated fictional random-name pool (50 first + 50 last, no active footballer names) + pickRandomName(rng.world)"
affects: [01-04b]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Commands navigate via the platform navigationRef (createNavigationContainerRef) — stores/commands never import src/ui (boundaries)"
    - "DISPLAY-only generatePlayer preview on Confirm seeded deterministically from the draft hash (separate from the committed persistent seed)"
    - "RawPlayerName.safeParse per keystroke gates the Start career CTA; error copy renders in destructive color"
    - "App.tsx routes to the first incomplete funnel step (Origin/Position/Attributes/StartingClub/Confirm) when a draft exists but no committed Player"

key-files:
  created:
    - src/ui/primitives/Card.tsx
    - src/ui/primitives/ListRow.tsx
    - src/ui/primitives/Pill.tsx
    - src/ui/primitives/Bar.tsx
    - src/ui/screens/character-creation/position.tsx
    - src/ui/screens/character-creation/attributes.tsx
    - src/ui/screens/character-creation/starting-club.tsx
    - src/ui/screens/character-creation/confirm.tsx
    - src/stores/commands/index.ts
    - src/stores/commands/createCareer.ts
    - src/platform/navigationRef.ts
    - src/content/randomNames.json
    - src/content/randomName.ts
    - tests/ui/screens/character-creation/origin.test.tsx
    - tests/ui/screens/character-creation/position.test.tsx
    - tests/ui/screens/character-creation/attributes.test.tsx
    - tests/ui/screens/character-creation/starting-club.test.tsx
    - tests/ui/screens/character-creation/confirm.test.tsx
    - tests/ui/screens/character-creation/renderFunnel.tsx
    - tests/ui/screens/character-creation/testUtils.ts
  modified:
    - src/ui/navigation.tsx (registered Position/Attributes/StartingClub/Confirm)
    - src/ui/screens/character-creation/origin.tsx (search box + Continue -> Position, reuse ListRow)
    - src/stores/careerStore.ts (added commitCareer action)
    - App.tsx (attach navigationRef + first-incomplete-step routing)
    - src/i18n/locales/en/common.json (a11y.back)
    - src/i18n/locales/en/ui.json (origin.searchPlaceholder, startingClub.tier, confirm.summary*)

key-decisions:
  - "Application-layer navigation seam: created src/platform/navigationRef.ts so createCareer can reset to HubStub WITHOUT importing src/ui (boundaries: stores must not depend on ui; platform is allowed)."
  - "Added commitCareer store action instead of overloading commitDraft — atomic player/world/seed/rngState write + draft clear in one set(); rngState is rng.snapshot() recorded at t0 per the INFRA-02 resume contract."
  - "Confirm FIFA preview uses a SEPARATE display-only generatePlayer seeded from a hash of the draft; createCareer mints/uses the persistent string seed for the committed Player (preview != committed stats by design — preview is illustrative)."
  - "Task 2 (on-device SC1 stopwatch playtest) DEFERRED — requires the deferred EAS dev-client build (no projectId/EXPO_TOKEN) + a Galaxy A14 5G/emulator, none available in this environment. Same root cause as 01-01b/01-02 deferrals. Code-scope hard gate (funnel commits a Player) is proven by tests."

requirements-completed: [CAR-01]
requirements-partial: [INFRA-04]

# Metrics
duration: ~50min
completed: 2026-05-20
---

# Phase 1 Plan 03b: Character-Creation Funnel Summary

**The first observable user capability — a player can create a footballer. The 5-screen linear funnel (Origin -> Position -> Specialty -> Starting Club -> Confirm) sits on four new UI primitives (Card/ListRow/Pill/Bar), validates the typed name through the RawPlayerName Zod regex per keystroke, previews a FIFA card via a display-only generatePlayer, and on `Start career` dispatches createCareer which materializes the draft into a committed Player (CAR-01) + initial world + rngState snapshot, flushes MMKV, and routes to HubStub. tsc 0, eslint 0, 73/73 tests (+16 funnel).**

## Performance
- **Duration:** ~50 min
- **Completed:** 2026-05-20
- **Tasks:** 1 of 2 executed (Task 1 code complete; Task 2 manual playtest DEFERRED)
- **Files:** 21 created, 6 modified

## Accomplishments

- **Four UI primitives** (`src/ui/primitives/`):
  - `Card` — rounded surface block, `elevated` (surfaceElevated bg) + `accent` (1px accent left border) variants.
  - `ListRow` — 48pt tappable row (UI-SPEC L240), optional leading icon, `selected` → 4px accent left border + elevated bg, mandatory `accessibilityLabel`.
  - `Pill` — elevated-surface tag with a label-variant Text child (league tiers, specialty boost previews).
  - `Bar` — value-banded attribute fill (UI-SPEC L97-105): label left, tabular value right, fill width = value/max, color band legend/high/mid/low/muted.
- **Five funnel screens** (`src/ui/screens/character-creation/`):
  - `origin` (updated) — country search filter + ListRow list; Continue → Position.
  - `position` — 10 positions as ListRows (Shirt icon); display names via `t()`; → Attributes.
  - `attributes` (specialty) — 5 specialties as Cards, each previewing its 3 boosted sub-stats as accent Pills (from `SPECIALTY_BOOSTS`); → StartingClub.
  - `starting-club` — all 18 Eredivisie clubs from `loadLeague('league.NL1')`, each row `displayName(id)` + a tier Pill (D-03: pick any club); → Confirm.
  - `confirm` — name `TextInput` validated per keystroke via `RawPlayerName.safeParse` (error in destructive color), Random suggestion `Dice5` IconButton (`pickRandomName(rng.world)`), summary Card of the 4 prior picks, FIFA-card preview Card (OVR Pill + 6 face Bars from a display-only `generatePlayer`), and the `Start career` CTA → `dispatch('createCareer', { rawName })`. Every screen has a top-left back IconButton (UI-SPEC L230 — back never discards prior picks).
- **createCareer command** — reads/mints the persistent string seed, builds a fresh `Rng`, calls `generatePlayer({ seed, position, specialty, countryId, clubId, rawName, rng })`, then `commitCareer({ seed, player, world, rngState: rng.snapshot() })`, flushes the debounced MMKV writes (D-13), and `resetTo('HubStub')`. Initial `world = { leagueId:'NL1', clubs:<18 IDs> }` — 01-04b's createWorld expands it with NPC squads + the fixture list.
- **Command registry** — typed `dispatch(name, payload)` (PATTERNS.md L1284).
- **commitCareer store action** — atomic write of player/world/currentDate(`{season:1,week:0}`)/rngSeed/rngState + draft reset.
- **Random-name pool** — `src/content/randomNames.json`: 50 fictional first names + 50 fictional last names, hand-curated to contain NO active footballer names (T-03b-02). `pickRandomName(rng)` consumes two `rng.world` draws.

## Random-name pool (50 first + 50 last, fictional)

Hand-authored, no active footballer names. First: Aldo, Bram, Cassian, Damir, Edvin, Florian, Gunnar, Hektor, Idris, Jorin, Kaspar, Lennart, Marius, Nilo, Osric, Pelle, Quill, Rafe, Sander, Theron, Ugo, Valerian, Wim, Xander, Yoran, Zeno, Bastien, Casper, Dorian, Emrys, Faolan, Goran, Halvar, Iver, Joren, Kuno, Loris, Milo, Nestor, Orson, Pavel, Renzo, Silvan, Tibor, Ulric, Vasco, Wendel, Yann, Zoran, Anselm. Last: Aldermoor, Brandt, Cazorla-Vey, Drexler, Ekberg, Falk, Grimaldi, Holzer, Iversen, Jansson, Korver, Larsson, Maartens, Novak, Oosthuis, Pernell, Quandt, Reinhart, Sandoval, Thorsen, Ullman, Varga, Westergaard, Yilmaz, Zegers, Brenner, Castellan, Dahl, Engberg, Ferraro, Granholm, Hesseldal, Ingram, Jokela, Kessler, Lindqvist, Moller, Nieminen, Ottoson, Persson, Renner, Stahl, Tessaro, Ueland, Vermeer, Wallace, Ybarra, Zandt, Boveri, Calderon. The next PR's Plan-02 real-name sweep is the empirical net against any inadvertent overlap.

## careerStore actions inventory (so 01-04b does not re-add them)

Already present (01-01a/01-01b): `setDraftCountry`, `setDraftPosition`, `setDraftSpecialty`, `setDraftClub`, `setDraftName`, `commitDraft`, `advanceMatchday`, `setRngState`, `rehydrateFromPayload`, `clearAll`.
**Added by 01-03b:** `commitCareer({ seed, player, world, rngState })` — atomic draft→committed materialization. (01-04b should drive the season loop through `advanceMatchday` + `setRngState`; do NOT re-add `commitCareer`.)

## Files 01-04b will edit

- `src/ui/navigation.tsx` — replace `HubStub` with the real career Hub (FIFA card + league snippet + Advance matchday CTA).
- `src/stores/careerStore.ts` — wire the real `advanceMatchday` season/match tick (currently a flush+no-op stub) + `Rng.fromSnapshot(rngState)` resume.
- `App.tsx` — Hub routing once a Player exists (the `player != null → HubStub` branch is already in place; 01-04b extends nav targets).
- `src/stores/commands/createCareer.ts` — the initial `world` (`{ leagueId, clubs }`) is the seam 01-04b's `createWorld` expands with NPC squads + the double-round-robin fixtures.
- `src/i18n/locales/en/ui.json` — 01-04b adds career/match keys (funnel keys are final).

## Verification Results

| Gate | Result |
|------|--------|
| `npx tsc --noEmit` | exits 0 |
| `npx eslint src/ui src/stores src/platform src/content --max-warnings 0` | exits 0 (only the documented informational `boundaries/element-types` deprecation notices, same as 01-01a/01-03a) |
| `npx jest tests/ui/screens/character-creation` | 16/16 pass |
| `npx jest` (full suite) | 73/73 pass (was 57, +16 funnel) |
| `tests/i18n/missingKeys.test.ts` | passes — all new `t()` keys resolve |
| No `@/ui` import in `createCareer.ts` | confirmed (grep == 0) |
| `confirm.tsx` references `RawPlayerName` | confirmed (3 refs) |
| `createCareer.ts` calls `generatePlayer` + records `rng.snapshot()` | confirmed |
| navigation registers Position/Attributes/StartingClub/Confirm | confirmed (4) |

## Task 2 (checkpoint: human-verify, gate=blocking) — DEFERRED

The on-device SC1 stopwatch playtest cannot run in this environment for the same root cause as the 01-01b / 01-02 deferrals:
- No EAS dev-client build is possible — `app.json.extra.eas.projectId` is `NOT SET` and there is no `EXPO_TOKEN` (EAS provisioning deferred pending the user's Expo account).
- No Galaxy A14 5G or emulator is attached.

The **code-scope hard gate** the plan defines ("the funnel completes and commits a Player record") is satisfied and proven by the 16 component tests + the createCareer/commitCareer wiring. What remains is the manual stopwatch + relaunch verification.

**Resume steps when a dev-client build exists (preserved verbatim from the plan's Task 2):**
1. `npm run build:android-dev` OR `npx expo run:android`; install on A14 5G or emulator.
2. Cold launch + stopwatch.
3. Funnel at representative pace: Origin → "Brazil" → Continue; Position → "Striker" → Continue; Attributes → "Finisher" → Continue; Starting Club → an Eredivisie club → Continue; Confirm → type name OR "Random" → "Start career". Target ≤120s. Record actual.
4. HubStub appears; funnel screens gone from the back stack.
5. Persistence: force-stop, wait 3s, relaunch → boots DIRECTLY to HubStub (proves the committed Player survived MMKV+Zod round-trip).
6. Fictional names: preview-profile build shows "AM Red Whites" (not "Ajax") — also Plan 02's CI sweep.
7. FIFA preview: 6 bars with 60-75 OVR ranges, color-banded per UI-SPEC L97-105.
8. Name regex: paste a control char → error appears + Start career disabled.
9. i18n discipline: no raw locale keys visible.

Resume signal: `funnel-verified time=NNs` (or `funnel-verified-too-slow time=NNs` / `relaunch-broke` + symptom).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] No navigation seam for the application layer**
- **Found during:** Task 1 (writing createCareer).
- **Issue:** The plan requires createCareer to `nav.reset({ index:0, routes:[{name:'HubStub'}] })` but ALSO mandates "screen/command files MUST NOT import `src/ui/*` into `src/stores/commands/*`". The existing navigation lived only inside `src/ui/navigation.tsx`, so the command had no boundary-legal way to navigate.
- **Fix:** Created `src/platform/navigationRef.ts` (`createNavigationContainerRef` + `resetTo`). The boundaries config allows `stores → platform`; App.tsx attaches the ref to `NavigationContainer`. createCareer imports `@/platform/navigationRef`, never `@/ui`.
- **Files modified:** src/platform/navigationRef.ts (new), App.tsx, src/stores/commands/createCareer.ts
- **Verification:** `grep -c "from '@/ui" src/stores/commands/createCareer.ts` == 0; eslint boundaries pass.
- **Committed in:** `ffcc63b`

**2. [Rule 2 - Missing critical] No atomic draft→committed store action**
- **Found during:** Task 1 (writing createCareer).
- **Issue:** The existing `commitDraft` only flushed MMKV; there was no action that writes player + world + currentDate + rngSeed + rngState and clears the draft in a single transition. Doing this as separate `set` calls risks a torn intermediate state (player set but draft not yet cleared) being persisted by the debounce.
- **Fix:** Added `commitCareer({ seed, player, world, rngState })` doing one atomic `set()`. createCareer calls it, then flushes.
- **Files modified:** src/stores/careerStore.ts
- **Committed in:** `ffcc63b`

No Rule 1 (bug) or Rule 4 (architectural) fixes were required. The 01-03a/01-01b APIs (generatePlayer, loadLeague, displayName, SPECIALTY_BOOSTS, RawPlayerName, draft setters, tokens, funnel i18n keys) were all consumed exactly as documented.

## Known Stubs

- `HubStub` (navigation.tsx) still renders the placeholder body — **intentional**, 01-04b replaces it with the real Hub. createCareer routes there as the clean seam the plan specified.
- `createCareer`'s initial `world` carries only `{ leagueId, clubs }` (no squads/fixtures) — **intentional**, 01-04b's createWorld expands it at first matchday. Not a goal-blocking stub: the Player record itself is fully committed and survives relaunch.

## Threat surface scan

No new security-relevant surface beyond the plan's `<threat_model>`:
- T-03b-01 (name control chars) — mitigated: `RawPlayerName.safeParse` per keystroke on Confirm gates the CTA; the createCareer command stays defensive (returns early on an incomplete draft).
- T-03b-02 (random pool real-name leak) — mitigated: pool hand-curated with no active footballer names; Plan 02 sweep is the empirical net.
- T-03b-03 (Eredivisie real-name leak) — handled by the existing Metro resolver + `EXPO_PUBLIC_USE_REAL_NAMES` (01-02 repair); unchanged here.

## Self-Check: PASSED

- All 21 created files verified present on disk (4 primitives, 4 new screens, 2 command files, navigationRef, 2 random-name files, 7 test files).
- Task-1 commit `ffcc63b` present in git history.
- Verification gate green: `npx tsc --noEmit` exits 0; `npx eslint` exits 0; `npx jest` 73/73 pass; missingKeys passes; createCareer has no `@/ui` import.

**Open item (deliberate deferral, not a failure):** Task 2 on-device SC1 playtest is DEFERRED pending the deferred EAS dev-client build + a device/emulator. Phase verification should track SC1 (manual funnel timing) as not-yet-measured until that build exists.

---
*Phase: 01-foundations-first-playable-career*
*Completed (code scope): 2026-05-20 — manual on-device playtest (Task 2) deferred*
