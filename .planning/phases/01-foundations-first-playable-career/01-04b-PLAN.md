---
phase: 01-foundations-first-playable-career
plan: 04b
type: execute
wave: 5
depends_on:
  - 01-04a
  - 01-03b
files_modified:
  - src/stores/worldStore.ts
  - src/stores/careerStore.ts
  - src/stores/commands/advanceMatchday.ts
  - src/stores/commands/renewContract.ts
  - src/stores/commands/index.ts
  - src/i18n/locales/en/ui.json
  - src/i18n/locales/en/flavor.json
  - src/ui/navigation.tsx
  - src/ui/screens/career/hub.tsx
  - src/ui/screens/career/player-card.tsx
  - src/ui/screens/career/sub-stats.tsx
  - src/ui/screens/career/matchday.tsx
  - src/ui/screens/career/eos-summary.tsx
  - src/ui/screens/career/contract-renewal.tsx
  - src/ui/screens/system/settings.tsx
  - tests/integration/fullSeason.test.ts
  - tests/integration/relaunchRoundTrip.test.ts
autonomous: false
requirements:
  - CAR-02
  - WORLD-02
must_haves:
  truths:
    - "User on the Hub can tap Advance matchday 34 times (one Eredivisie season) to complete a full season; each tap shows the week summary card with scoreline + player stat line + one flavor line (D-11 one tap = one matchday + one-screen week summary, no auto-advance in Phase 1; D-12 week summary = result + stat line + one t()-routed flavor line)"
    - "After the 34th matchday, EOS summary card displays season stat totals, final league table position, end-of-season delta callouts (D-09 the end-of-season ranking summary card always ships — it is SC2)"
    - "When the player's contract is in its final year, the Contract Renewal modal fires after EOS — user picks Renew or Wait; choice persists (D-09 the single Phase-1 fork is the end-of-season contract decision — sparse 1–3 hinges/season, not BitLife event drip; D-10 anti-scope: no mid-season injury card, no national-team call-up, no training-intensity selector in Phase 1)"
    - "Flavor line is picked from rng.flavor (NOT rng.match) AND the chosen flavor key is computed INSIDE advanceMatchday (written into MatchResult.flavorKey before UI render) so flavor variation does not affect SC5 determinism and the UI consumption is stable"
    - "advanceMatchday reconstructs the live Rng via Rng.fromSnapshot(careerStore.rngState) and writes careerStore.setRngState(rng.snapshot()) after EACH tick (the 01-01a resume contract) — save survives matchday tap + EOS and relaunch resumes at the exact week/season"
    - "Two seeded careers with identical choices produce byte-identical match outcomes (the 01-04a golden + 01-05 full-career golden inherit this)"
  artifacts:
    - path: "src/ui/screens/career/hub.tsx"
      provides: "Career hub: FIFA card preview, mini league-table snippet, matchday label, primary CTA Advance matchday (UI-SPEC L204)"
      contains: "advanceMatchday"
    - path: "src/ui/screens/career/matchday.tsx"
      provides: "Week summary: scoreline, stat line Card (MIN/G/A/RAT), flavor line, Next CTA"
      contains: "flavorKey"
    - path: "src/ui/screens/career/eos-summary.tsx"
      provides: "End-of-season summary (UI-SPEC L208): season totals, mini final table, delta callouts"
      contains: "endOfSeason"
    - path: "src/ui/screens/career/contract-renewal.tsx"
      provides: "Contract renewal modal (UI-SPEC L209) — fires when contract.yearsRemaining hits 0"
      contains: "yearsRemaining"
    - path: "src/stores/commands/advanceMatchday.ts"
      provides: "Command: fromSnapshot(rngState) → tickMatchday → applyTickResult; week 34 → tickSeason + EOS delta; setRngState(snapshot) + save write each tick"
      contains: "fromSnapshot"
    - path: "src/stores/worldStore.ts"
      provides: "Zustand world store (clubs/squads/calendar/table/matchHistory) persisted via the mmkvZustandStorage adapter (separate MMKV instance)"
      contains: "applyTickResult"
    - path: "src/i18n/locales/en/flavor.json"
      provides: "~60-line flavor corpus (CD-09) across 5 outcome classes, tone-guardrailed"
      contains: "match.youScored"
  key_links:
    - from: "src/ui/screens/career/hub.tsx"
      to: "src/stores/commands/advanceMatchday.ts"
      via: "dispatch on Advance matchday press"
      pattern: "advanceMatchday"
    - from: "src/stores/commands/advanceMatchday.ts"
      to: "src/domain/time/tickMatchday.ts"
      via: "function call passing state + live Rng (fromSnapshot)"
      pattern: "tickMatchday"
    - from: "src/ui/screens/career/matchday.tsx"
      to: "src/i18n/locales/en/flavor.json"
      via: "t() resolves result.flavorKey (computed in advanceMatchday from rng.flavor)"
      pattern: "flavorKey"
    - from: "src/stores/commands/renewContract.ts"
      to: "src/stores/careerStore.ts"
      via: "updates player.contract + rotateBackup() on commit"
      pattern: "renewContract"
---

<objective>
Implement the playable season loop UI on top of 01-04a's pure-domain engine: career Hub → matchday tap → week summary card with flavor line → repeat 34× → end-of-season summary → EOS attribute delta → contract renewal modal (when applicable) → next season. This is the second half of the original 01-04 (split per checker scope-sanity warning). Delivers CAR-02 and the playable WORLD-02 surface.

Purpose: the second observable user capability — after 01-03b lets the user create a footballer, 01-04b lets them PLAY ONE SEASON (the BitLife tap rhythm, D-11). It also wires the deterministic resume contract end-to-end: advanceMatchday reconstructs the Rng from the persisted `rngState` (01-01a's `fromSnapshot`) and re-snapshots after each tick, so a save written mid-season resumes at the exact week — the load-bearing SC3 capability across the full loop, and the seam 01-05's save-round-trip determinism test exercises.

Output: 7 career screens + worldStore + advanceMatchday/renewContract commands + the ~60-line flavor corpus (CD-09) + integration tests (full season + relaunch round-trip). Replaces the HubStub with the real Hub.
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
@.planning/phases/01-foundations-first-playable-career/01-03b-SUMMARY.md
@.planning/phases/01-foundations-first-playable-career/01-04a-SUMMARY.md
@CLAUDE.md

<interfaces>
- Career hub + matchday + EOS + contract surfaces: 01-UI-SPEC.md L204-209
- Interaction contract (matchday tap rhythm <=250ms; modal vs screen): 01-UI-SPEC.md L227-241
- Flavor tone guardrails + CD-09 shape: 01-UI-SPEC.md L166-178 + 01-PATTERNS.md L540-560
- careerStore slice taxonomy: 01-RESEARCH.md L319-323
- Domain engine signatures: 01-04a's SUMMARY — `createWorld`, `insertPlayerIntoSquad`, `tickMatchday`, `tickSeason` (consume verbatim)
- Rng resume contract: 01-01a's `snapshot()`/`fromSnapshot()` (LOCKED) + `careerStore.rngState`/`setRngState`

Plan 04b depends on 01-04a (domain engine + expanded schema) AND 01-03b (PlayerV1 realized, leagueProvider, careerStore actions, createCareer command). Runs in Wave 5 (after both Wave-4 plans). Re-edits `careerStore.ts` and `navigation.tsx` (01-03b's SUMMARY documents this). It also expands `package.json`? Adds `test:golden` — NO, 01-05 owns that. 04b adds no package.json scripts.
</interfaces>
</context>

<tasks>

<task type="auto">
  <name>Task 1: Implement the 7 career screens + worldStore + advanceMatchday/renewContract commands + flavor corpus (~60 lines, CD-09). Replace HubStub with the real Hub. Wire the Rng resume contract (fromSnapshot/setRngState) through advanceMatchday.</name>
  <files>
    src/stores/worldStore.ts
    src/stores/careerStore.ts
    src/stores/commands/advanceMatchday.ts
    src/stores/commands/renewContract.ts
    src/stores/commands/index.ts
    src/i18n/locales/en/ui.json
    src/i18n/locales/en/flavor.json
    src/ui/navigation.tsx
    src/ui/screens/career/hub.tsx
    src/ui/screens/career/player-card.tsx
    src/ui/screens/career/sub-stats.tsx
    src/ui/screens/career/matchday.tsx
    src/ui/screens/career/eos-summary.tsx
    src/ui/screens/career/contract-renewal.tsx
    src/ui/screens/system/settings.tsx
    tests/integration/fullSeason.test.ts
    tests/integration/relaunchRoundTrip.test.ts
  </files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L196-211 (Surfaces 7-14)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L122-145 (CTA + error copy)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L166-178 (flavor tone guardrails)
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L227-241 (interaction contracts)
    .planning/phases/01-foundations-first-playable-career/01-RESEARCH.md L1019-1032 (CD-09 flavor outcome classes + rng.flavor)
    .planning/phases/01-foundations-first-playable-career/01-PATTERNS.md L540-560 (flavor.json structure)
    src/domain/time/tickMatchday.ts + tickSeason.ts + src/domain/world/init.ts (01-04a — signatures per 01-04a SUMMARY)
    src/domain/rng/index.ts (01-01a — fromSnapshot/snapshot)
    src/stores/careerStore.ts (01-03b — playerDraft actions + rngState/setRngState)
    src/ui/primitives/{Bar,Card,Pill,ListRow,Screen,Text,Button,IconButton}.tsx (01-01b + 01-03b)
  </read_first>
  <action>
    **A. worldStore + careerStore extensions:** Write `src/stores/worldStore.ts` — separate Zustand store for world state (clubs/squads/calendar/table/matchHistory), persisted via 01-01a's `mmkvZustandStorage` adapter on a separate MMKV instance keyed `'football-legend-world'` (PATTERNS.md L1268). Actions `setWorld(worldState)`, `applyTickResult({state, results})`, `applyTickSeasonResult({state, summary})`. Edit `src/stores/careerStore.ts` to add: `playerSeasonStats: {goals, assists, minutes, appearances, ratings:number[]}` (reset at season boundary), `applyMatchResult(result)`, `applyEosDelta(delta)` (apply + recompute faces/OVR), `decrementContract()`, `renewContract({length, weeklyWage})`. Persist via the same adapter.

    Edit `src/stores/commands/index.ts` to export `advanceMatchday` + `renewContract`.

    Write `src/stores/commands/advanceMatchday.ts`:
    - Read current state from worldStore + careerStore.
    - **Reconstruct the live Rng via `Rng.fromSnapshot(careerStore.rngState)`** (the 01-01a resume contract — careerStore.rngState was seeded by createCareer in 01-03b and re-written after every tick here).
    - Call `tickMatchday(state, rng)`.
    - **Compute the flavor key from `rng.flavor` HERE** (classify the player outcome → `match.<class>.<n>` with `n = rng.flavor.next(1, N)`) and write it into the MatchResult as `result.flavorKey` BEFORE returning — this keeps rng.flavor consumption stable + reproducible and out of the UI render path (SC5 determinism).
    - Dispatch `worldStore.applyTickResult(result)` + `careerStore.applyMatchResult(playerLine)`.
    - **`careerStore.setRngState(rng.snapshot())`** after the tick (persist resume state).
    - `useSaveStore().write(...)` after every matchday (D-14 natural breakpoint).
    - **EOS check:** if `currentDate.week === 34`, after applyTickResult call `tickSeason(...)` to compute summary + deltas; apply EOS delta to careerStore; decrement contract; reset playerSeasonStats; re-snapshot rngState; navigate to EosSummary with the summary.
    - **Contract-renewal check:** at EOS, if `player.contract.yearsRemaining === 0` after decrement, navigate to ContractRenewal modal after EOS dismissal (UI-SPEC L231 — fires from end of season 2 onward since initial contract is 2 years).
    - Return the MatchResult so the UI can navigate to Matchday with `result`.

    Write `src/stores/commands/renewContract.ts`: input `{accept}`; if accept → `careerStore.renewContract({length:2, weeklyWage: current*1.5})` (Phase-1 stub; Phase 2 CAR-07 implements real negotiation); if reject → player stays at the club with `yearsRemaining:0` (Phase-1 placeholder); `rotateBackup()` after commit (D-14); navigate back to Hub.

    **B. Flavor lines (CD-09, ~60):** Edit `src/i18n/locales/en/flavor.json` expanding 01-01a's ~10 to ~60: `match.youScored.winner.{1..12}`, `match.youScored.equalizer.{1..6}`, `match.youScored.consolation.{1..6}`, `match.youAssisted.{1..10}`, `match.uneventful.{1..12}`, `match.youSubbedOff.{1..8}`. Tone guardrails (every line): second person, present tense, ≤90 chars, one football image, NO real club/league/player names, NO injury/affair/scandal/health themes (Phase 3), never blame the user for system failures.

    **C. 7 career screens:** Edit `src/ui/navigation.tsx`: replace `HubStub` route with the real `Hub`; add Hub/PlayerCard/SubStats/Matchday/EosSummary/Settings as stack screens + ContractRenewal as a modal-group screen (UI-SPEC L239). Default native-stack transitions (no Reanimated, UI-SPEC L237). Write `hub.tsx` (UI-SPEC L204): FIFA card preview Card (rawName, age, position, OVR badge Display tabular, 6 Bars) tappable → PlayerCard; mini league-table snippet (user club row + 2 above/below via ListRow); matchday label `t('ui:career.matchdayLabel', {week})` ("Matchday {{week}} / 34"); primary `Button variant="accent"` `t('common:cta.advanceMatchday')` → dispatch advanceMatchday. Write `player-card.tsx` (UI-SPEC L205): read-only OVR badge Card (accent border) + 6 Bars each tappable → SubStats (push, not modal). Write `sub-stats.tsx` (UI-SPEC L206): receives `face` route param; lists the sub-stats for that face (from `SUB_STATS_BY_FACE`), each ListRow name via `t('ui:characterCreation.subStats.<key>')` (01-03a keys) + tabular value. Write `matchday.tsx` (UI-SPEC L207): receives `result` route param; Display scoreline (`displayName(homeId) homeGoals - awayGoals displayName(awayId)`, tabular); stat-line Card (MIN/G/A/RAT columns); flavor line `Text variant="body"` resolving `t(result.flavorKey)` (key computed in advanceMatchday — UI does NOT touch rng); Next `Button` → Hub (or EosSummary if matchday 34). Write `eos-summary.tsx` (UI-SPEC L208): Display headline `t('ui:career.eos.headline', {season})`; stats Card (totals); mini final 18-row table; delta callouts Card (6 face deltas via computeFaceFromSubStats new−old); Continue `Button` `t('common:cta.continueNextSeason')` → ContractRenewal if `yearsRemaining===0` else Hub. Add EOS keys to ui.json: `career.eos.headline:"Season {{season}} Complete"`, `.eos.statsTitle`, `.eos.tableTitle`, `.eos.deltaTitle`, `career.matchdayLabel:"Matchday {{week}} / 34"`, `career.contract.title:"Contract Renewal"`. Write `contract-renewal.tsx` (UI-SPEC L209): `Modal` (not Screen); title `t('ui:career.contract.title')`; terms Card (length 2, salary current*1.5, bonus 0); two buttons `Button variant="accent"` `t('common:cta.renew')` + `Button variant="outline"` `t('common:cta.wait')` → renewContract({accept:true/false}). Write `settings.tsx` (UI-SPEC L211): ListRow list — Locale "en-US" (display-only), App version (from app.json), Reset save (destructive → confirm modal → `useSaveStore().clear()` + `careerStore.clearAll()` + `nav.reset(['Origin'])`).

    **D. Integration tests:** `tests/integration/fullSeason.test.ts` (CAR-02): boot `createWorld({leagueId:'NL1', rng: Rng('integration-seed')})` + generated player (insertPlayerIntoSquad), call advanceMatchday 34×, assert after 34: week===1, season===2, playerSeasonStats reset, EOS summary produced, 306 fixtures resolved. `tests/integration/relaunchRoundTrip.test.ts` (SC3): write a 10-matchday-in save through MmkvSaveStore (incl rngState), reset all Zustand state, hydrate from MMKV, assert state restored byte-identical (JSON.stringify of careerStore + worldStore).

    **Boundaries:** screens may import stores/i18n/content/theme/domain-TYPES-via-schema; commands must NOT import `src/ui/*`. No raw JSX text anywhere.
  </action>
  <verify>
    <automated>npx tsc --noEmit &amp;&amp; npx eslint src/ui src/stores --max-warnings 0 &amp;&amp; npx jest tests/integration tests/domain --bail --silent &amp;&amp; npx jest tests/ui --bail --silent</automated>
  </verify>
  <acceptance_criteria>
    - 7 career screens exist (assert `ls src/ui/screens/career/{hub,player-card,sub-stats,matchday,eos-summary,contract-renewal}.tsx` AND `ls src/ui/screens/system/settings.tsx`)
    - navigation.tsx replaces HubStub with the real Hub (assert `grep -E "component=\{HubScreen\}" src/ui/navigation.tsx` AND no `HubStub` route remains)
    - `flavor.json` has >= 50 keys under `match.*` (assert node walk counts >= 50)
    - `advanceMatchday.ts` reconstructs Rng via fromSnapshot AND re-snapshots, calls tickMatchday AND tickSeason at week 34 (assert `grep -c "fromSnapshot" src/stores/commands/advanceMatchday.ts` >= 1 AND `grep -c "tickMatchday\|tickSeason" src/stores/commands/advanceMatchday.ts` >= 2 AND `grep -c "setRngState\|snapshot" src/stores/commands/advanceMatchday.ts` >= 1)
    - `advanceMatchday.ts` writes `result.flavorKey` from rng.flavor before returning (assert `grep -c "flavorKey" src/stores/commands/advanceMatchday.ts` >= 1 AND `grep -c "rng\.flavor" src/stores/commands/advanceMatchday.ts` >= 1)
    - `advanceMatchday.ts` calls saveStore.write OR rotateBackup after the tick (assert `grep -cE "(saveStore|rotateBackup|persist\.flush)" src/stores/commands/advanceMatchday.ts` >= 1)
    - tests/integration/fullSeason.test.ts passes (CAR-02)
    - tests/integration/relaunchRoundTrip.test.ts passes (SC3 — incl rngState restoration)
    - `npx tsc --noEmit` exits 0 AND `npx eslint src/ui src/stores` exits 0
    - no raw JSX text in career screens (assert `npx eslint src/ui/screens/career/hub.tsx src/ui/screens/career/matchday.tsx src/ui/screens/career/eos-summary.tsx --max-warnings 0` exits 0)
  </acceptance_criteria>
  <done>Full season loop runnable: Hub → Advance matchday ×34 → EOS summary → (if applicable) Contract Renewal modal → next season. Rng resume contract wired (fromSnapshot/setRngState) so save survives matchday + EOS + relaunch at exact week. flavor.json has 60+ lines (CD-09). flavorKey computed in advanceMatchday from rng.flavor (SC5 determinism preserved). CAR-02 satisfied.</done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 2 — Checkpoint: Run one full Eredivisie season on Galaxy A14 5G (or emulator); confirm matchday loop + EOS summary + contract renewal modal; force-kill at matchday 17 and confirm relaunch resumes at the exact week</name>
  <files>(none — verification only)</files>
  <read_first>
    .planning/phases/01-foundations-first-playable-career/01-UI-SPEC.md L231 (matchday tap: spinner <=250ms; week summary pushes in; 34th → EOS; yearsRemaining===0 → ContractRenewal from end of season 2)
    .planning/phases/01-foundations-first-playable-career/01-VALIDATION.md L72-73 (integration tests for full season + relaunch)
  </read_first>
  <what-built>
    The season loop: Hub → tap → matchday → next → 34× → EOS → Continue → (year 2) Hub → ... → Contract Renewal modal at end of season 2. Resume across save round-trip is wired via the 01-01a Rng snapshot/fromSnapshot contract.
  </what-built>
  <how-to-verify>
    1. **Build & install:** `npm run build:android-dev` OR `npx expo run:android`. Install on A14 5G or emulator.
    2. **Resume from the 01-03b funnel save:** boot → Hub (real Hub replacing the stub). FIFA card shows OVR + 6 color-banded bars.
    3. **Matchday 1:** tap "Advance matchday" → spin (<=250ms) → Matchday week-summary. Scoreline (fictional names if USE_REAL_NAMES=false, else real), stat line MIN/G/A/RAT, flavor line = complete second-person sentence. "Next" → Hub.
    4. **To matchday 17:** ~17 taps; counter increments; mini table updates.
    5. **Force-quit + relaunch (CRITICAL SC3):** at matchday 17, force-stop, wait 3s, relaunch → boots to Hub with `currentDate.week === 17` AND the same table. If it boots to matchday 1 or Origin, the persistence/resume chain is broken — capture symptom.
    6. **To matchday 34:** ~17 more taps. After the 34th → EOS summary pushes: headline "Season 1 Complete"; stats Card (plausible totals); mini final 18-club table; delta callouts (~6 face deltas, 1-3 range).
    7. **Continue to next season:** yearsRemaining = 1 → no modal → Hub now "Matchday 1 / 34", "Season 2".
    8. **Season 2 full run** to test renewal: tap through 34 matchdays, EOS fires, Continue → yearsRemaining 0 → ContractRenewal modal: title "Contract Renewal", terms (length 2, salary current*1.5), Renew (accent) + Wait (outline).
    9. **Renew:** modal closes → Hub. Force-quit + relaunch → yearsRemaining now 2.
    10. **i18n check:** no raw locale keys on any screen.
    11. **Perf smell test:** matchday tap < ~300ms perceived on A14 5G. Log issues for Phase 4 UI-03; do NOT block.
  </how-to-verify>
  <resume-signal>Type "season-verified" if all 11 steps pass. If tap rhythm feels slow, append "tap-rhythm-slow ~Nms". If relaunch (step 5) lands on a different screen, "relaunch-broke" + symptom (load-bearing SC3).</resume-signal>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Domain tickMatchday → worldStore | Pure-function output crosses to mutable Zustand state |
| MatchResult → i18n flavor lookup | flavorKey selection (rng.flavor) must be deterministic + reproducible (computed in advanceMatchday) |
| Rng snapshot → persisted rngState | Resume state crosses to MMKV; corruption breaks determinism (caught by SaveEnvelope.parse) |
| Contract modal → rotateBackup | Natural-breakpoint backup write (D-14) crosses to MMKV |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-04b-01 | Tampering | EOS delta out-of-range attribute | mitigate | endOfSeasonDelta clamps to [1,99] (01-04a); applyEosDelta recomputes faces from clamped values |
| T-04b-02 | Tampering | Save grows past MMKV comfort (D-15) | mitigate | 01-04b SUMMARY measures actual save size after one full season; if >500 KB flag Phase 2 SQLite split |
| T-04b-03 | Information Disclosure | Flavor line references a real player | mitigate | UI-SPEC L177 tone guardrail forbids real names; Plan 02 sweep runs on this PR against the 60-line flavor.json |
| T-04b-04 | Repudiation | Match outcome not reproducible due to RNG state corruption | mitigate | fromSnapshot/setRngState resume contract (01-01a) preserves state across save round-trips; 01-05's full-career golden + save-round-trip test prove it |
| T-04b-05 | Tampering | Player edits save to give 99 OVR | accept | Single-player offline, low stakes; Phase 7 revisits |
</threat_model>

<verification>
1. `npx tsc --noEmit` exits 0.
2. `npm run lint` exits 0.
3. `npm test` exits 0 — every 04b test passes.
4. `npx jest tests/integration/fullSeason --bail` proves CAR-02.
5. `npx jest tests/integration/relaunchRoundTrip --bail` proves SC3 (incl rngState restoration).
6. Manual playtest (Task 2): one season end-to-end on the validation device; contract renewal at end of season 2; force-kill + relaunch resumes at exact matchday.
7. Plan 02's `sweep:realnames` runs against the new flavor.json — no real player names.
</verification>

<success_criteria>
- A user can advance through all 34 matchdays, see week summaries with stat lines + flavor lines, then the EOS summary (CAR-02 / SC2).
- The EOS delta improves a 17yo; clamping prevents any attribute leaving [1,99].
- The contract renewal modal fires at the end of season 2; Renew updates the contract; Wait keeps yearsRemaining=0.
- Force-quit during a season + relaunch resumes at the exact week (SC3) via the rngState resume contract.
- flavorKey is computed in advanceMatchday from rng.flavor (out of the render path) so flavor variation does not affect SC5 determinism.
</success_criteria>

<output>
Create `.planning/phases/01-foundations-first-playable-career/01-04b-SUMMARY.md`. Record:
- Measured save size after one full season (MMKV-vs-SQLite trigger from CLAUDE.md).
- Observed top-club/bottom-club point totals (CD-04 target 70-80 / 20-30; report ACTUAL; if far off, flag the constants for 01-05's harness tuning).
- Confirmation rng.flavor is consumed at a stable point (within advanceMatchday, written to MatchResult.flavorKey before render) so flavor variation does not affect SC5.
- Confirmation advanceMatchday uses fromSnapshot(rngState) + setRngState(snapshot) every tick (the resume contract 01-05's save-round-trip test exercises).
- Final flavor.json line count by class.
- Manual playtest result from Task 2.
- Files 01-05 will edit: `package.json` (harness:smoke script body), `tools/balance-sim/*` (new). NO src/ files (domain complete).
</output>
