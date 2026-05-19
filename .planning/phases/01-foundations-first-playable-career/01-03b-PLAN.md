---
phase: 01-foundations-first-playable-career
plan: 03b
type: execute
wave: 4
depends_on:
  - 01-03a
files_modified:
  - src/ui/primitives/Card.tsx
  - src/ui/primitives/ListRow.tsx
  - src/ui/primitives/Pill.tsx
  - src/ui/primitives/Bar.tsx
  - src/ui/navigation.tsx
  - src/ui/screens/character-creation/origin.tsx
  - src/ui/screens/character-creation/position.tsx
  - src/ui/screens/character-creation/attributes.tsx
  - src/ui/screens/character-creation/starting-club.tsx
  - src/ui/screens/character-creation/confirm.tsx
  - src/content/randomNames.json
  - src/stores/careerStore.ts
  - src/stores/commands/index.ts
  - src/stores/commands/createCareer.ts
  - App.tsx
  - tests/ui/screens/character-creation/origin.test.tsx
  - tests/ui/screens/character-creation/position.test.tsx
  - tests/ui/screens/character-creation/attributes.test.tsx
  - tests/ui/screens/character-creation/starting-club.test.tsx
  - tests/ui/screens/character-creation/confirm.test.tsx
autonomous: false
requirements:
  - CAR-01
  - INFRA-04
must_haves:
  truths:
    - "User completes the 5-step linear funnel (Origin → Position → Specialty → Starting Club → Confirm) in under 2 minutes on the Galaxy A14 5G (SC1 timing — manual playtest verifies) (D-01 linear 4–5 screen funnel, one choice per screen)"
    - "User picks country from full list, position from 10, specialty from 5, starting club from any of 18 Eredivisie clubs (D-02 origin is country-only; D-03 starting-club picker = pick any club, no auto-assign-by-tier)"
    - "Confirm screen accepts a user-typed name passing RawPlayerName regex; rejects control chars; Random name button produces a name from a curated fictional pool (no real player names) consuming rng.world (D-04 fixed starting age 17 + user-typed name with Random suggestion button)"
    - "Hitting `Start career` dispatches createCareer → writes a committed Player record to careerStore + persists via Zustand+MMKV; navigation pushes HubStub"
    - "Public bundle (preview profile) renders only fictional club names for the 18 Eredivisie clubs — verified by Plan 02's sweep on the next PR build"
    - "Force-quit + relaunch on a committed save routes to HubStub (proves the schema tightening round-trips through Zod validation)"
  artifacts:
    - path: "src/ui/screens/character-creation/confirm.tsx"
      provides: "Final funnel screen: name TextInput + Random button + summary Card + FIFA card preview + Start career button; RawPlayerName regex validates before commit"
      contains: "RawPlayerName"
    - path: "src/ui/primitives/Bar.tsx"
      provides: "Attribute-bar fill with value-banded color (legend/high/mid/low/muted) per UI-SPEC L97-105"
      contains: "bar"
    - path: "src/stores/commands/createCareer.ts"
      provides: "Command: receives draft, generatePlayer(seed, draft), commit to careerStore.player, clear playerDraft, persist.flush, navigate to HubStub"
      contains: "generatePlayer"
    - path: "src/stores/commands/index.ts"
      provides: "dispatch(name, payload) command registry"
      contains: "dispatch"
    - path: "src/content/randomNames.json"
      provides: "~50 first + ~50 last fictional names (no active footballer names) for the Random button"
      contains: "first"
    - path: "src/ui/navigation.tsx"
      provides: "navigation stack extended with Position/Attributes/StartingClub/Confirm in funnel order"
      contains: "Confirm"
  key_links:
    - from: "src/ui/screens/character-creation/confirm.tsx"
      to: "src/stores/commands/createCareer.ts"
      via: "dispatch on `Start career` press"
      pattern: "createCareer"
    - from: "src/stores/commands/createCareer.ts"
      to: "src/domain/creation/generatePlayer.ts"
      via: "function call with the persistent seed + rng.world"
      pattern: "generatePlayer"
    - from: "src/ui/screens/character-creation/starting-club.tsx"
      to: "src/content/leagueProvider.ts"
      via: "loadLeague('league.NL1') at render time"
      pattern: "loadLeague"
    - from: "src/ui/screens/character-creation/attributes.tsx"
      to: "src/domain/creation/specialty.ts"
      via: "SPECIALTY_BOOSTS imported to show sub-stat preview"
      pattern: "SPECIALTY_BOOSTS"
---

<objective>
Complete the linear character-creation funnel (D-01: 5 screens, one choice per screen) on top of 01-03a's domain math + content. This is the second half of the original 01-03 (split per checker scope-sanity warning). Vertical slice: Origin → Position → Specialty → Starting Club → Confirm → committed `Player` record in `careerStore.player` → navigation pushes to HubStub (01-04b replaces with the real Hub). Delivers SC1 (manual timing) and SC2 partially (player exists, contract present — first season runs in 01-04b).

Purpose: 01-03b produces the first observable user capability — the player can create a footballer — and validates the architectural seams (Zustand draft slice, contentProvider env discipline, i18n discipline, RawPlayerName Zod regex, deterministic generatePlayer).

Output: 5 funnel screens + 4 supporting primitives (Card, ListRow, Pill, Bar) + the random-name pool + the createCareer command + RawPlayerName validation + component tests. After 01-03b lands, a manual playtest can stopwatch the funnel and report SC1 timing.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/phases/01-foundations-first-playable-career/01-CONTEXT.md
@.planning/phases/01-foundations-first-playable-career/01-RESEARCH.md
@.planning/phases/01-foundations-first-playable-career/01-PATTERNS.md
@.planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md
@.planning/phases/01-foundations-first-playable-career/01-VALIDATION.md
@.planning/phases/01-foundations-first-playable-career/01-01b-SUMMARY.md
@.planning/phases/01-foundations-first-playable-career/01-03a-SUMMARY.md
@CLAUDE.md

<interfaces>
- UI primitive guidance (Card/ListRow/Pill/Bar): 01-PATTERNS.md L107-110
- Navigation pattern (extend 01-01b's stack): 01-PATTERNS.md L979-1014
- Surface inventory for funnel screens: 01-UI-SPEC.md L199-203 (Surfaces #2-#6)
- Funnel screen copy contract: 01-UI-SPEC.md L146-164
- Color tokens for player card preview: 01-UI-SPEC.md L97-105
- RawPlayerName regex (Security V5): 01-RESEARCH.md L1434 + 01-PATTERNS.md L297

01-03b consumes 01-03a's `src/domain/attributes/*`, `src/domain/creation/*`, `src/content/leagueProvider.ts`, the tightened `PlayerV1`, the 18-club roster, and the funnel i18n keys; and 01-01b's primitives (Screen/Text/Button/IconButton), `careerStore`, navigation stack, theme tokens. 01-03b runs in Wave 4 alone (depends_on 01-03a). It re-edits `careerStore.ts` and `navigation.tsx` (01-01b's SUMMARY documents this is expected).
</interfaces>
</context>

<tasks>

<task type="auto">
  <name>Task 1: Implement 4 UI primitives (Card, ListRow, Pill, Bar) + extend navigation.tsx + write all 5 funnel screens + wire createCareer command + Confirm-screen RawPlayerName validation + the random-name pool</name>
  <files>
    src/ui/primitives/Card.tsx
    src/ui/primitives/ListRow.tsx
    src/ui/primitives/Pill.tsx
    src/ui/primitives/Bar.tsx
    src/ui/navigation.tsx
    src/ui/screens/character-creation/origin.tsx
    src/ui/screens/character-creation/position.tsx
    src/ui/screens/character-creation/attributes.tsx
    src/ui/screens/character-creation/starting-club.tsx
    src/ui/screens/character-creation/confirm.tsx
    src/content/randomNames.json
    src/stores/careerStore.ts
    src/stores/commands/index.ts
    src/stores/commands/createCareer.ts
    App.tsx
    tests/ui/screens/character-creation/origin.test.tsx
    tests/ui/screens/character-creation/position.test.tsx
    tests/ui/screens/character-creation/attributes.test.tsx
    tests/ui/screens/character-creation/starting-club.test.tsx
    tests/ui/screens/character-creation/confirm.test.tsx
  </files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L196-211 (Surface Inventory: surfaces 2-6)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L34-117 (design system tokens)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L229-241 (interaction contracts — back affordance, hit targets, modal vs screen)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L107-110 (Card/ListRow/Pill/Bar guidance)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L979-1014 (navigation pattern — extend 01-01b's stack)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md L1434 (RawPlayerName regex)
    src/ui/primitives/{Screen,Text,Button,IconButton}.tsx (01-01b produced)
    src/stores/careerStore.ts (01-01a/01-01b produced — add setDraftPosition/Specialty/Club/Name + commitDraft if not present)
    src/domain/creation/generatePlayer.ts (01-03a produced)
    src/content/leagueProvider.ts (01-03a produced)
    src/ui/theme/tokens.ts (01-01a produced)
  </read_first>
  <action>
    **A. UI primitives:** Write `Card.tsx`: View wrapper `backgroundColor: tokens.colors.surface`, `borderRadius:12`, `padding: spacing.md`; props `{children, elevated?, accent?}` (`elevated`→surfaceElevated bg; `accent`→1px accent left border per UI-SPEC L92). Write `ListRow.tsx`: Pressable row height 48 (UI-SPEC L240), `paddingHorizontal: spacing.md`, `borderBottomWidth:1`/`borderBottomColor: surface`; props `{children, onPress, selected?, icon?, iconColor?, accessibilityLabel}`; `selected`→4px accent left border (UI-SPEC L93); `accessibilityLabel` mandatory. Write `Pill.tsx`: View+Text `backgroundColor: surfaceElevated`, `paddingHorizontal: spacing.sm`, `paddingVertical: spacing.xs`, `borderRadius:12`, child `Text variant="label"`; props `{label, color?}`. Write `Bar.tsx` (UI-SPEC L97-105): props `{value, max?, label}`; Row: label left (Text label), value right (Text label tabular), middle fill width = `value/max`, fill color from `tokens.colors.bar.{legend|high|mid|low|muted}` by band (80-99 legend, 70-79 high, 60-69 mid, 50-59 low, <50 muted).

    **B. Extend navigation.tsx:** 01-01b registered Origin/SaveUnreadable/HubStub. Add Position, Attributes, StartingClub, Confirm in funnel order. Update App.tsx boot routing (edit 01-01b's App.tsx): no save + `playerDraft.countryId == null` → Origin; draft incomplete → first incomplete step; `player != null` → HubStub. Implement via `nav.reset(...)` inside the post-hydration useEffect.

    **C. Five funnel screens:** Common pattern per screen — `Screen` wrapper; `Text variant="heading"` → `t('ui:characterCreation.<step>.heading')`; `Text variant="body" color="textMuted"` → `.body`; choices area; bottom `Button variant="accent"` label `t('common:cta.continue')` (Confirm uses `cta.startCareer`), disabled until selection, onPress writes `careerStore.playerDraft.<field>` then `nav.navigate('NextScreen')`; top-left `IconButton` `arrow-left` 44pt → back (UI-SPEC L230 "back never discards prior choices"). Update `origin.tsx` to reuse ListRow + load countries via contentProvider; bind selection from `playerDraft.countryId`; Continue → `nav.navigate('Position')`; add a debounced search box (empty-state copy `ui:emptyState.countryPicker.body`). Write `position.tsx`: 10 positions as ListRows (`shirt` icon), display names via `t('ui:characterCreation.position.<lower>')`, bind `playerDraft.positionId`, Continue → Attributes. Write `attributes.tsx`: 5 specialties as Cards, each showing `t('ui:characterCreation.specialty.<key>')` + 3 Pills previewing the boosted sub-stats (from `SPECIALTY_BOOSTS`), bind `playerDraft.specialty`, Continue → StartingClub. Write `starting-club.tsx`: 18 clubs via `loadLeague('league.NL1')`, each row `displayName(club.id)` + tier Pill, bind `playerDraft.clubId`, Continue → Confirm. Write `confirm.tsx` (most complex): name `TextInput` bound to `playerDraft.rawName` validated per keystroke via `RawPlayerName.safeParse` (show `ui:characterCreation.confirm.nameError` in destructive color if invalid); Random button (`dice-5` IconButton) calling `pickRandomName(rng.world)` (inline util picking from `src/content/randomNames.json` — ~50 first + ~50 last fictional names, NO active footballer names); summary Card of the 4 prior picks; FIFA card preview Card with 6 face Bars from a PREVIEW `generatePlayer({seed:'preview-'+hash, ...draft, rng})` (display only); bottom `Button variant="accent"` `t('common:cta.startCareer')` disabled unless all 4 fields set AND name valid, onPress dispatches `createCareer`; back works.

    **D. createCareer command:** Write `src/stores/commands/index.ts` exporting a simple `dispatch(name, payload)` registry (`Record<string, (state, payload) => state>`) per PATTERNS.md L1284. Write `src/stores/commands/createCareer.ts`: input `{rawName}`; read seed `careerStore.rngSeed` (generate once via `crypto.randomUUID()`-derived numeric seed if absent; persist); construct `new Rng(seed)`; call `generatePlayer({seed, position: draft.positionId, specialty: draft.specialty, countryId: draft.countryId, clubId: draft.clubId, rawName, rng})` (pass `rng.world`); write result to `careerStore.player`, set `currentDate={season:1,week:0}`, set `world={leagueId:'league.NL1', clubs:<18 IDs from loadLeague>}` (01-04b expands world with NPC squads + fixtures via createWorld); **store `careerStore.setRngState(rng.snapshot())`** (the 01-01a resume contract — so resume is deterministic from the start); clear `playerDraft`; call `careerStore.persist.flush()` (D-13); `nav.reset({index:0, routes:[{name:'HubStub'}]})`. Ensure `rehydrateFromPayload` exists on careerStore (01-01a added it — verify it sets player/world/currentDate/rngSeed/rngState).

    **E. Component tests:** `@testing-library/react-native`. Per funnel screen: renders without throwing; heading matches resolved `t()`; tapping a row fires the appropriate `setDraft<X>` action; Continue disabled until selection. Confirm: RawPlayerName rejects a control char and accepts `"José O'Brien-Smith"`. Wrap each in `I18nextProvider` with `@/i18n`; use `act()`.

    **Boundaries:** screen/command files MUST NOT import `src/ui/*` into `src/stores/commands/*` (commands are application-layer; navigate via nav, do not import UI). domain stays pure.
  </action>
  <verify>
    <automated>npx tsc --noEmit &amp;&amp; npx eslint src/ui src/stores --max-warnings 0 &amp;&amp; npx jest tests/ui/screens/character-creation --bail --silent</automated>
  </verify>
  <acceptance_criteria>
    - 5 funnel screen files exist + navigation registers Position/Attributes/StartingClub/Confirm (assert `grep -cE "name=['\\\"](Position|Attributes|StartingClub|Confirm)['\\\"]" src/ui/navigation.tsx` >= 4)
    - 4 new primitives exist: Card, ListRow, Pill, Bar (assert `ls src/ui/primitives/{Card,ListRow,Pill,Bar}.tsx`)
    - `confirm.tsx` references `RawPlayerName` (assert `grep -E "RawPlayerName" src/ui/screens/character-creation/confirm.tsx`)
    - `createCareer.ts` calls generatePlayer AND `setRngState(rng.snapshot())` (assert `grep -E "generatePlayer" src/stores/commands/createCareer.ts` AND `grep -c "setRngState\|snapshot" src/stores/commands/createCareer.ts` >= 1)
    - all 5 component tests pass (`npx jest tests/ui/screens/character-creation` exits 0)
    - every funnel screen passes ESLint with no raw JSX text (`npx eslint 'src/ui/screens/character-creation/**/*.tsx' --max-warnings 0` exits 0)
    - `npx tsc --noEmit` exits 0
    - no imports from `src/ui/*` in `createCareer.ts` (assert `grep -c "from '@/ui" src/stores/commands/createCareer.ts` == 0)
  </acceptance_criteria>
  <done>All 5 funnel screens implemented, navigation chained, draft writes through careerStore actions and persist via debounced MMKV, createCareer commits a deterministic Player + records rngState on `Start career`, RawPlayerName validates input, component tests cover render + interaction. Funnel end-to-end runnable.</done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 2 — Checkpoint: Run the funnel end-to-end on the Galaxy A14 5G (or emulator) — stopwatch the time-to-first-decision per SC1 + verify the funnel commits a Player that survives relaunch</name>
  <files>(none — verification only)</files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L229 (tap budget = 15 taps total, <8s per tap → sub-2-minute SC1)
    .planning/phases/01-foundations-first-playable-career/01-VALIDATION.md L77 (Manual-Only: sub-2-minute character creation)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Discretion Resolutions → CD-06" L971-985 (Galaxy A14 5G)
  </read_first>
  <what-built>
    The user can tap through Origin → Position → Attributes (specialty) → Starting Club → Confirm → Start career. First manual SC1 playtest happens here. The funnel commits a Player to `careerStore.player`; on relaunch the Player persists (proves D-13 + D-14 after the draft-to-committed transition + the schema tightening round-trips).
  </what-built>
  <how-to-verify>
    1. **Build & install:** `npm run build:android-dev` OR `npx expo run:android`. Install on A14 5G or emulator.
    2. **Cold launch + stopwatch.**
    3. **Sub-2-minute funnel** at representative pace: Origin → "Brazil" → Continue; Position → "Striker" → Continue; Attributes → "Finisher" → Continue; Starting Club → an Eredivisie club → Continue; Confirm → type name OR "Random" → "Start career". Stop the stopwatch at "Start career". Target ≤120s. Record actual.
    4. **HubStub appears** (placeholder text); funnel screens gone from back stack.
    5. **Persistence:** force-stop, wait 3s, relaunch → boots DIRECTLY to HubStub (NOT Origin/SaveUnreadable). Proves the committed Player survived the MMKV+Zod round-trip after the schema tightening.
    6. **Fictional names:** dev build shows real names ("Ajax"); confirm via the next PR's preview-profile build (or temporarily set USE_REAL_NAMES=false) that "AM Red Whites" appears — also Plan 02's CI sweep test.
    7. **FIFA preview** on Confirm: 6 bars with 60-75 OVR ranges, color-banded per UI-SPEC L97-105.
    8. **Name regex:** paste a control char → error appears + Start career disabled.
    9. **i18n discipline:** no raw locale keys visible on any funnel screen.
  </how-to-verify>
  <resume-signal>Type "funnel-verified time=NNs" with the stopwatch time. If >120s, "funnel-verified-too-slow time=NNs" + which step felt slow. If relaunch routes to Origin (not HubStub), "relaunch-broke" + symptom.</resume-signal>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| User-typed name → persistence | Untrusted input crosses into careerStore.player.rawName |
| Random name generator → player record | Curated fictional pool reads from JSON in bundle |
| Build flag → displayed club names | EXPO_PUBLIC_USE_REAL_NAMES gates real vs fictional names |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-03b-01 | Tampering / Injection | Player name control chars | mitigate | RawPlayerName Zod regex enforced per keystroke in Confirm (Task 1); rejects control chars + >40 chars |
| T-03b-02 | Information Disclosure | Real-name leak in preview bundle (random-name pool contains an active footballer) | mitigate | Plan 02 real-name sweep runs against the preview bundle on every PR; the random-name pool is curated to avoid active player names |
| T-03b-03 | Information Disclosure | Eredivisie metadata real names survive to bundle | mitigate | `EXPO_PUBLIC_USE_REAL_NAMES=false` swaps to public dictionary; CI sweep verifies empirically |
| T-03b-04 | Tampering | Player edits draft state via MMKV hex-edit between screens | accept | Draft is transient; PlayerV1 strict subStats (01-03a) catches malformed commits at commit time |
</threat_model>

<verification>
1. `npx tsc --noEmit` exits 0.
2. `npm run lint` exits 0 (no-literal-string + boundaries).
3. `npm test` (full Jest) exits 0 — domain + UI tests pass.
4. `npm run sweep:realnames` (after `npx expo export`, preview profile) on the next PR exits 0 — no real Eredivisie name leaks. (Sweep ships in Plan 02.)
5. Manual playtest (Task 2): funnel ≤120s on A14 5G (SC1); if >120s, log for Phase 4 polish but do NOT block — the hard gate is "funnel completes and commits a Player record".
6. `tests/i18n/missingKeys.test.ts` passes for the new screens.
</verification>

<success_criteria>
- A user on cold launch with no save can tap through the 5-step funnel and arrive at HubStub in ≤120s (SC1 manual playtest).
- The committed Player has 28 sub-stats in [1,99], OVR in [60,75].
- All funnel copy resolves through `t()`; `no-literal-string` blocks raw JSX text.
- The preview bundle contains NO real club names; the dev bundle shows real names.
- Force-quit + relaunch on a committed save routes to HubStub, proving the schema tightening round-trips through Zod validation.
</success_criteria>

<output>
Create `.planning/phases/01-foundations-first-playable-career/01-03b-SUMMARY.md`. Record:
- The ~50-name random pool (or its public-domain source).
- Manual playtest result from Task 2 (funnel time).
- Confirmation `missingKeys.test.ts` still passes.
- The exact list of careerStore actions added (setDraftPosition/Specialty/Club/Name, commitDraft, rehydrateFromPayload) so 01-04b does not re-add them.
- Files 01-04b will edit: `navigation.tsx` (replacing HubStub), `careerStore.ts` (season/match state), `App.tsx` (routing) — for file-conflict accuracy.
</output>
