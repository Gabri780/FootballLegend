---
phase: 01-foundations-first-playable-career
plan: 03a
type: execute
wave: 3
depends_on:
  - 01-01b
files_modified:
  - src/domain/entities/index.ts
  - src/domain/attributes/schema.ts
  - src/domain/attributes/ovr.ts
  - src/domain/creation/specialty.ts
  - src/domain/creation/generatePlayer.ts
  - src/persistence/schema.ts
  - src/content/internal/realNames.json
  - src/content/internal/leagues/eredivisie.real.json
  - src/content/internal/countries.json
  - src/content/public/fictionalNames.json
  - src/content/public/leagues/eredivisie.public.json
  - src/content/public/countries.json
  - src/content/leagueProvider.ts
  - src/i18n/locales/en/common.json
  - src/i18n/locales/en/ui.json
  - tests/domain/creation.test.ts
  - tests/domain/attributes.test.ts
autonomous: true
requirements:
  - CAR-01
  - WORLD-02
  - INFRA-04
must_haves:
  truths:
    - "Generated player has all 28 sub-stats present, all in [1,99] range, computed OVR in [60,75] at age 17 (RESEARCH.md L1364 acceptance band)"
    - "Specialty boost adds +3 to the three target sub-stats (D-06 + CD-02 table) without any random rolls in character creation (D-06)"
    - "generatePlayer is deterministic — same seed + same draft produces byte-identical PlayerV1"
    - "POSITION_FACE_WEIGHTS rows each sum to exactly 100 (CD-03 invariant); SUB_STATS_BY_FACE totals exactly 28 (D-05 FIFA-style 6-face / ~28 sub-stat schema — 6 main faces backed by sub-stats)"
    - "Full 18-club Eredivisie roster exists in BOTH real (dev) and fictional (release) dictionaries with red-kit disambiguation per CD-08; all fictional names are unique"
    - "~35-country origin-picker list exists (fictional == real per CD-08); leagueProvider routes between internal/public by EXPO_PUBLIC_USE_REAL_NAMES"
    - "PlayerV1 Zod schema tightened to a strict 28-key sub-stats object (was a permissive z.record in 01-01a)"
  artifacts:
    - path: "src/domain/attributes/schema.ts"
      provides: "SUB_STATS_BY_FACE constant + Position union + SubStatKey union + subStatsZodObject() helper"
      contains: "SUB_STATS_BY_FACE"
    - path: "src/domain/attributes/ovr.ts"
      provides: "computeFaceFromSubStats + POSITION_FACE_WEIGHTS + computeOvr (CD-02/CD-03)"
      contains: "POSITION_FACE_WEIGHTS"
    - path: "src/domain/creation/specialty.ts"
      provides: "SPECIALTY_BOOSTS table (D-06) + applySpecialty function"
      contains: "SPECIALTY_BOOSTS"
    - path: "src/domain/creation/generatePlayer.ts"
      provides: "Deterministic player generator: position-banded base attrs + specialty boost + computed OVR; consumes rng.world for jitter only"
      contains: "generatePlayer"
    - path: "src/content/public/leagues/eredivisie.public.json"
      provides: "Full 18-club Eredivisie roster (CD-08 PES-style fictional names with red-kit disambiguation)"
      contains: "club.eredivisie."
    - path: "src/content/internal/leagues/eredivisie.real.json"
      provides: "Full 18-club Eredivisie roster (dev-only, real names — 2025-26 snapshot per RESEARCH.md Open Question 4 RESOLVED)"
      contains: "Ajax"
    - path: "src/content/public/countries.json"
      provides: "~35-country origin-picker list with ID + fictional == real"
      contains: "country.NL"
    - path: "src/content/leagueProvider.ts"
      provides: "loadLeague(id) returning league metadata from public/ in release or internal/ in dev"
      contains: "loadLeague"
    - path: "src/persistence/schema.ts"
      provides: "PlayerV1.attributes.subStats tightened to strict 28-key z.object (generated from SUB_STATS_BY_FACE)"
      contains: "subStatsZodObject"
    - path: "tests/domain/creation.test.ts"
      provides: "CAR-01 attribute generation respects bands + specialty + OVR in [60,75] + determinism"
      contains: "60"
  key_links:
    - from: "src/domain/creation/generatePlayer.ts"
      to: "src/domain/attributes/ovr.ts"
      via: "computeOvr(position, faces) call"
      pattern: "computeOvr"
    - from: "src/persistence/schema.ts"
      to: "src/domain/attributes/schema.ts"
      via: "imports subStatsZodObject() to build the strict 28-key shape (persistence depends on domain types)"
      pattern: "subStatsZodObject"
    - from: "src/content/leagueProvider.ts"
      to: "src/content/{internal,public}/leagues/eredivisie.*.json"
      via: "EXPO_PUBLIC_USE_REAL_NAMES gates which dictionary loads"
      pattern: "EXPO_PUBLIC_USE_REAL_NAMES"
---

<objective>
Build the pure-domain attribute math (FIFA 6-face + 28 sub-stats + position weights + specialty boosts, CD-02/CD-03) and the deterministic player generator (CAR-01), then populate all Phase-1 football-world content: the full 18-club Eredivisie roster (real + fictional with red-kit disambiguation per CD-08), the ~35-country origin-picker list, the leagueProvider runtime selector, and the funnel i18n copy. This is the first half of the original 01-03 (split per checker scope-sanity warning) — it produces no UI screens; 01-03b builds the funnel screens on top of this domain + content layer.

Purpose: every later plan assumes a fully-specified Player can be generated and the Eredivisie content exists. 01-03a tightens the persistence schema to the strict 28-key sub-stats shape (01-01a started permissive) and locks the attribute math the funnel preview (01-03b) and the match engine (01-04a) both consume.

Output: domain attribute schema + OVR formula + specialty boosts + generatePlayer; the tightened PlayerV1 Zod schema; a complete 18-club Eredivisie roster in both dictionaries; a ~35-country origin dataset; the leagueProvider; and the funnel UI copy in the locale files.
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
@.planning/phases/01-foundations-first-playable-career/01-01a-SUMMARY.md
@CLAUDE.md

<interfaces>
Canonical pattern sources (executor reads these line ranges and copies near-verbatim):

- Attribute schema + face formula + OVR formula: 01-RESEARCH.md L860-900 + 01-PATTERNS.md L622-672
- Specialty boost table + applySpecialty: 01-RESEARCH.md L902-910 + 01-PATTERNS.md L680-698
- Fictional naming convention: 01-RESEARCH.md L1001-1015 + 01-01a sample + CD-08 disambiguation
- Eredivisie 18-club roster (2025-26 snapshot per RESEARCH.md Open Question 4 RESOLVED): planner sources from https://en.wikipedia.org/wiki/Eredivisie at execute-plan time
- Country list tunable: 01-UI-SPEC.md L245-250

01-03a imports the `PlayerV1`/`PlayerDraftV1` types from 01-01a's `src/persistence/schema.ts` and EDITS that file to tighten `subStats: z.record(...)` to a strict 28-key shape (01-01a's SUMMARY documents this is expected). It consumes 01-01a's `src/domain/rng/index.ts` (generatePlayer takes an `Rng`, does not create one). 01-03a runs in Wave 3 in parallel with Plan 02 — both edit `package.json`? NO: 01-03a does not edit package.json (only domain/content/i18n). No file overlap with Plan 02.
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Implement the domain attribute math (CD-02 + CD-03) + specialty boost + deterministic player generator + tighten the persistence Zod schema to the strict 28-sub-stat key shape</name>
  <files>
    src/domain/attributes/schema.ts
    src/domain/attributes/ovr.ts
    src/domain/creation/specialty.ts
    src/domain/creation/generatePlayer.ts
    src/domain/entities/index.ts
    src/persistence/schema.ts
    tests/domain/attributes.test.ts
    tests/domain/creation.test.ts
  </files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md L860-910 (CD-02 + CD-03 + specialty boost table verbatim)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L622-672 (attributes schema + face formula + position weights verbatim)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L680-698 (specialty boost verbatim)
    .planning/phases/01-foundations-first-playable-career/01-VALIDATION.md L62 (creation test acceptance: OVR in [60,75] at age 17)
    src/persistence/schema.ts (01-01a produced — has permissive `subStats: z.record(...)`; 01-03a tightens)
    src/domain/rng/index.ts (01-01a produced — generatePlayer consumes rng.world)
  </read_first>
  <behavior>
    - Test 1 (attributes.test.ts): For every position in {GK,CB,LB,RB,CDM,CM,CAM,LW,RW,ST}, POSITION_FACE_WEIGHTS row sums to exactly 100 (CD-03 invariant).
    - Test 2 (attributes.test.ts): SUB_STATS_BY_FACE total flat count equals 28; the exact list matches RESEARCH.md L863-871.
    - Test 3 (attributes.test.ts): computeOvr(ST, {pace:80,shooting:90,passing:60,dribbling:80,defending:30,physical:75}) returns round((80*20 + 90*40 + 60*5 + 80*20 + 30*0 + 75*15)/100) = 82. Add 3-4 more position spot-checks.
    - Test 4 (attributes.test.ts): computeOvr clamps to [1,99] (all 0s → 1, all 99s → 99).
    - Test 5 (creation.test.ts): generatePlayer({seed:'test', position:'ST', specialty:'Finisher', countryId:'country.NL', clubId:'club.eredivisie.AJX', rawName:'Test', rng}) returns a PlayerV1-shaped object with exactly 28 subStats keys, every value in [1,99].
    - Test 6 (creation.test.ts): generatePlayer OVR for all 10 positions × 5 specialties (50 combos) across at least 50 seeds is in [60,75] at age 17 (RESEARCH.md L1364).
    - Test 7 (creation.test.ts): generatePlayer is deterministic — same seed + same draft → byte-identical PlayerV1 (JSON.stringify equality).
    - Test 8 (creation.test.ts): applySpecialty('Finisher', stats) increments finishing/positioning/composure by 3 each (capped 99) without touching other keys.
  </behavior>
  <action>
    Write `src/domain/attributes/schema.ts` per PATTERNS.md L625-633: export `SUB_STATS_BY_FACE` with the exact 28 sub-stat list (`pace:['acceleration','sprintSpeed']`, `shooting:['positioning','finishing','shotPower','longShots','volleys','penalties']`, `passing:['vision','crossing','freeKick','shortPassing','longPassing','curve']`, `dribbling:['agility','balance','reactions','ballControl','dribbling','composure']`, `defending:['interceptions','heading','defAwareness','standingTackle','slidingTackle']`, `physical:['jumping','stamina','strength','aggression']`). Export `Face` union, `Position` union (`'GK'|'CB'|'LB'|'RB'|'CDM'|'CM'|'CAM'|'LW'|'RW'|'ST'`), `SubStatKey` union (derived from SUB_STATS_BY_FACE). Export a `subStatsZodObject()` helper that produces the Zod object `{ <key>: z.number().int().min(1).max(99) }` for all 28 keys from the constant — keeps the 28-key list in ONE place.

    Write `src/domain/attributes/ovr.ts` per PATTERNS.md L639-669: export `computeFaceFromSubStats(face, subStats)` (round of mean of relevant sub-stats); `POSITION_FACE_WEIGHTS` table verbatim from PATTERNS.md L648-659; `computeOvr(position, faces)` = clamp(1,99, round of weighted sum / 100) implementing `faces.pace*w[0] + faces.shooting*w[1] + faces.passing*w[2] + faces.dribbling*w[3] + faces.defending*w[4] + faces.physical*w[5]`.

    Write `src/domain/creation/specialty.ts` per PATTERNS.md L682-698: export `SPECIALTY_BOOSTS` with the 5 entries (Finisher/Playmaker/Speedster/Wall/Sweeper, each +3 to 3 sub-stats per CD-02); `Specialty = keyof typeof SPECIALTY_BOOSTS`; `applySpecialty(subStats, specialty)` returns a new sub-stats object with targeted keys +3 (clamped 99). Purely additive — NO RNG.

    Write `src/domain/creation/generatePlayer.ts`. Input `{seed, position, specialty, countryId, clubId, rawName, rng}` (the `Rng` is passed in, NOT created inside). Output PlayerV1-typed. Algorithm: (1) position-banded base stats at age 17 — shared baseline 55 + per-position deltas (GK: heading/defAwareness/jumping/strength +5; CB: heading/defAwareness +10, standingTackle/slidingTackle/strength +5; LB/RB: acceleration/sprintSpeed/crossing/slidingTackle +5; CDM: defAwareness/interceptions/shortPassing/stamina +5; CM: vision/shortPassing/longPassing/ballControl +5; CAM: vision/shortPassing/dribbling/ballControl +5; LW/RW: acceleration/sprintSpeed/agility/dribbling/crossing +5; ST: positioning/finishing/shotPower/composure +5), then 28 small jitter rolls (`+/- 3` per sub-stat) consuming `rng.world` (preserves D-06 "no SCREEN rolls" while keeping SC5 determinism). If harness later shows OVR clusters too high, tune the position deltas, NOT the jitter. (2) applySpecialty. (3) compute 6 faces via computeFaceFromSubStats. (4) computeOvr. (5) build PlayerV1: `{id:'player.user.'+hash(seed+rawName), nameKey:null, rawName, age:17, countryId, positionId:position, attributes:{...faces, subStats}, ovr, specialty, contract:{clubId, yearsRemaining:2, weeklyWage:1000}}`.

    Write `src/domain/entities/index.ts` re-exporting types FROM `src/persistence/schema.ts` via `z.infer<>` (PATTERNS.md L300): `Player = z.infer<typeof PlayerV1>`, `WorldState` placeholder for 01-04a, etc.

    Edit `src/persistence/schema.ts` to TIGHTEN `PlayerV1.attributes.subStats`: replace the permissive `z.record(z.string(), z.number().int().min(1).max(99))` with `subStatsZodObject()` imported from `src/domain/attributes/schema.ts`. Direction: persistence depends on domain types, not the reverse.

    Boundaries: `src/domain/` must NOT import react/react-native/mmkv/ui/stores/persistence — BUT `src/persistence/schema.ts` MAY import from `src/domain/attributes/schema.ts`. Verify `npx eslint src/domain src/persistence` passes.
  </action>
  <verify>
    <automated>npx jest tests/domain --bail --silent &amp;&amp; npx tsc --noEmit &amp;&amp; npx eslint src/domain src/persistence --max-warnings 0</automated>
  </verify>
  <acceptance_criteria>
    - `tests/domain/attributes.test.ts` passes — weights sum to 100, SUB_STATS_BY_FACE totals 28, ST OVR spot-check passes, clamp correct
    - `tests/domain/creation.test.ts` passes — 28 sub-stats in [1,99], OVR in [60,75] for all 50 combos across multiple seeds, determinism, applySpecialty correctness
    - `src/domain/attributes/schema.ts` exports `SUB_STATS_BY_FACE` and `subStatsZodObject` (assert `grep -c "SUB_STATS_BY_FACE\|subStatsZodObject" src/domain/attributes/schema.ts` >= 2)
    - `src/domain/attributes/ovr.ts` POSITION_FACE_WEIGHTS has all 10 positions (assert `grep -cE "(GK|CB|LB|RB|CDM|CM|CAM|LW|RW|ST):" src/domain/attributes/ovr.ts` >= 10)
    - `src/domain/creation/specialty.ts` SPECIALTY_BOOSTS has all 5 specialties (assert `grep -cE "Finisher|Playmaker|Speedster|Wall|Sweeper" src/domain/creation/specialty.ts` >= 5)
    - `src/persistence/schema.ts` subStats is a strict 28-key object built via `subStatsZodObject`, NOT a z.record (assert `grep -c "subStatsZodObject" src/persistence/schema.ts` >= 1)
    - `npx eslint src/domain src/persistence` exits 0
  </acceptance_criteria>
  <done>Domain attribute math + specialty boost + deterministic player generator implemented; PlayerV1 tightened to a strict 28-key shape; all 50 position-specialty combos produce OVR in [60,75] at age 17; generator deterministic.</done>
</task>

<task type="auto">
  <name>Task 2: Populate content data — full 18-club Eredivisie roster (real + fictional with red-kit disambiguation per CD-08), ~35-country origin list, leagueProvider, expand i18n locale files for the funnel</name>
  <files>
    src/content/internal/realNames.json
    src/content/internal/leagues/eredivisie.real.json
    src/content/internal/countries.json
    src/content/public/fictionalNames.json
    src/content/public/leagues/eredivisie.public.json
    src/content/public/countries.json
    src/content/leagueProvider.ts
    src/i18n/locales/en/common.json
    src/i18n/locales/en/ui.json
  </files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md L991-1015 (CD-08 PES-style convention + red-kit disambiguation rule)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md §"Open Questions (RESOLVED)" Q4 (use 2025-26 Eredivisie 18-club roster)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L488-505 (fictional naming + anti-pattern)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L149-164 (funnel screen headings/bodies + specialty key/display table)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L245-250 (country selection tunable)
    src/content/internal/realNames.json (01-01a produced sample with 6 clubs + 8 countries)
    src/content/public/fictionalNames.json (01-01a produced sample)
    src/i18n/locales/en/{common,ui}.json (01-01a produced Origin keys; 01-03a adds funnel keys)
  </read_first>
  <action>
    **A. Full Eredivisie 18-club roster (2025-26 snapshot per RESEARCH.md Open Question 4 RESOLVED):** Source the 18-club list from Wikipedia's Eredivisie 2025-26 page at execute time (verify current — promotion/relegation changes the bottom 3). Standard 18: Ajax (AJX), PSV (PSV), Feyenoord (FEY), AZ Alkmaar (AZA), FC Utrecht (UTR), FC Twente (TWE), SC Heerenveen (HEE), Sparta Rotterdam (SPA), NEC Nijmegen (NEC), Go Ahead Eagles (GAE), Fortuna Sittard (FOR), PEC Zwolle (PEC), Heracles Almelo (HER), NAC Breda (NAC), Telstar (TEL), FC Groningen (GRO), Excelsior Rotterdam (EXC), FC Volendam (VOL).

    Edit `src/content/internal/realNames.json` (extends 01-01a's sample): add the remaining 12 club keys with real names. Total: 18 clubs + ~35 countries (flat `{id: realName}`).

    Write `src/content/internal/leagues/eredivisie.real.json`: structured metadata `{ id:"league.NL1", name:"Eredivisie", country:"country.NL", calendar:{type:"double-round-robin", matchdays:34}, tier:1, clubs:[{id, tier, ...}] }`. Each club tagged with tier 1-5 per D-07/CD-07 (tier 1 = Ajax/PSV/Feyenoord; tier 2 = AZ/Utrecht/Twente; tier 3 = Heerenveen/Sparta/NEC/GAE; tier 4 = Fortuna/PEC/Heracles/NAC; tier 5 = Telstar/Groningen/Excelsior/Volendam). Per-position attribute means land in 01-04a; 01-03a just tags each club's tier.

    Write `src/content/public/fictionalNames.json`: same key set, PES-style "city initials + kit color" per CD-08 + RESEARCH.md L1013 disambiguation. Sample (extend to all 18, ENSURE uniqueness):
    - AJX → "AM Red Whites", PSV → "EH Red", FEY → "RT Red White Stripes", AZA → "AK Red Whites", UTR → "UT Red Whites", TWE → "TW Red White Stripes", HEE → "HV Blue White Stripes", SPA → "RD Red White Stripes", NEC → "NM Red Black", GAE → "DV Red Yellow", FOR → "ST Yellow Green", PEC → "ZW Blue White", HER → "AL Black White", NAC → "BR Yellow Black", TEL → "VL White Black", GRO → "GR Green White", EXC → "RT Red Black", VOL → "VD Orange Black".
    Verify each fictional name is UNIQUE; if two collide under city-initials, swap one to 2+ letters of the second city word.

    Write `src/content/public/leagues/eredivisie.public.json`: mirror of the real metadata in the public dictionary (same keys/tiers/calendar). `name` stays "Eredivisie" (generic Dutch word, NOT a registered trademark per CD-08 — only club + player names are the risk; document in SUMMARY).

    **B. Origin country list (~35 countries):** Write `src/content/internal/countries.json` and `src/content/public/countries.json` (same key set; fictional == real). Suggested ~35 per UI-SPEC L249: Europe (~15) NL,GB,ES,IT,DE,FR,PT,BE,NO,SE,DK,CH,AT,HR,RS; Americas (~10) BR,AR,US,MX,UY,CO,CL,EC,PE,CA; Africa (~5) MA,SN,EG,NG,GH; Asia (~5) JP,KR,AU,SA,IR. Format `country.<ISO-alpha-2>` → display name.

    **C. leagueProvider:** Write `src/content/leagueProvider.ts`. Mirror `contentProvider.ts`: switch between `internal/` and `public/` JSON via `EXPO_PUBLIC_USE_REAL_NAMES`. Export `loadLeague(id: 'league.NL1'): League` returning the parsed JSON (Zod-validate against an inline `LeagueMeta` schema). Throws on unknown ID — Phase 1 supports only `league.NL1`.

    **D. Expand i18n locale files:** Edit `common.json`: ensure `cta.cancel:"Cancel"`, `cta.continue:"Continue"` present (01-01a had these). Edit `ui.json`: add funnel strings from UI-SPEC L149-153 — `characterCreation.position.heading:"Pick a position"`, `.position.body:"You'll play here every match."`, `characterCreation.specialty.heading:"Pick a specialty"`, `.specialty.body:"Boosts the sub-stats that define how you play."`, `characterCreation.specialty.{finisher,playmaker,speedster,wall,sweeper}` per UI-SPEC L160-164, `characterCreation.startingClub.heading:"Pick a starting club"`, `.startingClub.body:"Any club in the league. Higher tier means tougher minutes."`, `characterCreation.confirm.heading:"Ready to debut?"`, `.confirm.body:"You can change your mind by tapping back."`, `.confirm.namePlaceholder:"Type your name"`, `.confirm.nameLabel:"Player name"`, `.confirm.nameError:"Use letters, numbers, spaces, and ' - . only (max 40)"`, position display names `characterCreation.position.{gk,cb,lb,rb,cdm,cm,cam,lw,rw,st}`, preview labels `characterCreation.preview.ovrLabel:"OVR"` + `.preview.faceLabels.{pac,sho,pas,dri,def,phy}`, and sub-stat names `characterCreation.subStats.<key>` for all 28 (used by 01-04b's sub-stats screen + the Confirm preview). Confirm `tests/i18n/missingKeys.test.ts` still passes.
  </action>
  <verify>
    <automated>node -e "const r=require('./src/content/internal/realNames.json'); const f=require('./src/content/public/fictionalNames.json'); const rk=Object.keys(r).sort(), fk=Object.keys(f).sort(); if (rk.join() !== fk.join()) {console.error('Key sets differ'); process.exit(1);} const clubs=rk.filter(k=>k.startsWith('club.eredivisie.')); if (clubs.length !== 18) {console.error('clubs:',clubs.length); process.exit(1);} const countries=rk.filter(k=>k.startsWith('country.')); if (countries.length &lt; 30) {console.error('countries:',countries.length); process.exit(1);} const vals=Object.values(f); if (new Set(vals).size !== vals.length) {console.error('Duplicate fictional names'); process.exit(1);} console.log('OK');" &amp;&amp; npx tsc --noEmit &amp;&amp; npx jest tests/i18n/missingKeys --bail --silent</automated>
  </verify>
  <acceptance_criteria>
    - `realNames.json` has exactly 18 `club.eredivisie.*` keys AND >= 30 `country.*` keys (assert per verify.automated)
    - `fictionalNames.json` has the same key set as realNames.json; all fictional club names unique (Set check in verify.automated)
    - `eredivisie.public.json` parses with a `clubs` array of length 18 (assert `node -p "require('./src/content/public/leagues/eredivisie.public.json').clubs.length"` outputs `18`)
    - each club entry has a `tier` in [1,5]
    - `leagueProvider.ts` exports `loadLeague(id)` (assert `grep -E "export.*loadLeague" src/content/leagueProvider.ts`)
    - `ui.json` contains all funnel keys (assert node dot-notation walk for `characterCreation.position.heading`, `.specialty.heading`, `.startingClub.heading`, `.confirm.heading`)
    - `tests/i18n/missingKeys.test.ts` still passes
    - `npx tsc --noEmit` exits 0
  </acceptance_criteria>
  <done>Full 18-club Eredivisie roster in both dictionaries with red-kit disambiguation, ~35-country origin list, leagueProvider runtime selector, all funnel UI copy in locale files.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Build flag → displayed club names | EXPO_PUBLIC_USE_REAL_NAMES gates whether real or fictional names load |
| Domain generatePlayer ← draft input | Draft fields cross into the deterministic generator |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-03a-01 | Information Disclosure | Eredivisie real names survive to the release bundle | mitigate | `EXPO_PUBLIC_USE_REAL_NAMES=false` swaps to `eredivisie.public.json` (no real names); Plan 02 CI sweep verifies empirically against the preview bundle on the next PR |
| T-03a-02 | Information Disclosure | A fictional name accidentally equals a real trademark | mitigate | CD-08 PES-style "city initials + kit color" convention + uniqueness check (Task 2 verify); Plan 02 sweep is the empirical net |
| T-03a-03 | Tampering | generatePlayer non-determinism leaks (Math.random / Date.now) | mitigate | generatePlayer takes the `Rng` as a parameter (no internal creation); boundaries rule + `no-restricted-properties` (Math.random) from 01-01a; determinism test (Task 1 test 7) |
| T-03a-04 | Tampering | Schema tightening invalidates 01-01a's golden fixture | mitigate | The strict 28-key shape matches the 28 keys the fixture already carries (fixture authored with all 28 at value 65); `migration.test.ts` (01-01a) re-validates the fixture against the tightened schema |
</threat_model>

<verification>
1. `npx tsc --noEmit` exits 0.
2. `npx eslint src/domain src/persistence src/content --max-warnings 0` exits 0 (boundaries + no-raw-strings preserved).
3. `npx jest tests/domain tests/i18n --bail` exits 0 — attribute + creation + missing-keys tests pass.
4. The Eredivisie real names do NOT leak to the public dictionary (Task 2 key-set + uniqueness verify); Plan 02's sweep is the empirical guarantee on the next PR.
5. 01-01a's golden fixture still validates against the tightened PlayerV1 schema (migration.test.ts case 2 from 01-01a re-runs green).
</verification>

<success_criteria>
- The generated Player has 28 sub-stats all in [1,99], OVR in [60,75] for every position-specialty combination at age 17.
- generatePlayer is deterministic — same seed + same draft produces byte-identical PlayerV1.
- The full 18-club Eredivisie roster exists in both real (dev) and fictional (release) dictionaries with unique fictional names; the ~35-country origin list exists.
- PlayerV1 is tightened to a strict 28-key sub-stats object sourced from a single SUB_STATS_BY_FACE constant.
- All funnel copy exists in the locale files; `missingKeys.test.ts` passes.
</success_criteria>

<output>
Create `.planning/phases/01-foundations-first-playable-career/01-03a-SUMMARY.md`. Record:
- The final 18-club Eredivisie fictional name mapping (canonical table for design reviews).
- Confirmation the schema tightening kept the golden fixture valid (01-01a fixture still passes migration.test.ts).
- The exact `generatePlayer` input signature + the position-banded baseline used (so 01-04a's NPC generator can mirror it).
- Files later plans will edit: `src/i18n/locales/en/ui.json` (01-04b adds career keys), `src/persistence/schema.ts` (01-04a expands WorldStateV1), `src/content/*` is now final for Phase 1.
</output>
