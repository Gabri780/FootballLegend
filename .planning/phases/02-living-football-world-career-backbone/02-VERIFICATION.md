---
phase: 02-living-football-world-career-backbone
verified: 2026-05-21T12:30:00Z
status: gaps_found
score: 3/5 must-haves verified
overrides_applied: 0
gaps:
  - truth: "End-of-season produces realistic award outcomes (Ballon d'Or, league MVPs, Golden Boot) that rotate across NPC stars over time — no single NPC monopolizes Ballon d'Or for >3 consecutive seasons in a 20-year sim."
    status: partial
    reason: "The NPC rotation invariant is enforced correctly via the recency-penalty ledger in tickSeason and the harness. However, the player's own Ballon d'Or candidacy is always injected with ballonDorWins:0, consecutiveBallonDor:0, lastBallonDorSeason:0 — unconditionally hardcoded in BOTH tickSeason.ts (lines 313-317) and seasonGala.ts (lines 83-85). The player entity schema (PlayerV1) carries no such tracking fields; NamedStarV2 does. A player who wins multiple consecutive seasons receives zero recency penalty and can monopolize the award indefinitely. The SC3 rotation guarantee applies only to NPCs, not to the player. The harness invariant 5 DOES track the player's wins (ballonDorWinnerId from tickSeason feeds ctx.ballonDorLedger), so if a player wins 4+ consecutive in the harness, the invariant would fire — but the current 30y run uses a stub player who never wins, masking the bug."
    artifacts:
      - path: "src/domain/time/tickSeason.ts"
        issue: "Lines 313-317 hardcode player AwardCandidate with ballonDorWins:0, consecutiveBallonDor:0, lastBallonDorSeason:0 — the recency penalty is never applied to the player"
      - path: "src/stores/commands/seasonGala.ts"
        issue: "Lines 83-85 repeat the same unconditional zeroing for the live-app path"
      - path: "src/persistence/schema.ts"
        issue: "PlayerV1 schema has no ballonDorWins / consecutiveBallonDor / lastBallonDorSeason fields — the tracking infra to fix this does not exist on the player entity"
    missing:
      - "Add ballonDorWins, consecutiveBallonDor, lastBallonDorSeason to PlayerV1 schema (or a parallel careerStore slice) with z.number().int().default(0)"
      - "In tickSeason.ts, read those fields from newPlayer when building the player AwardCandidate instead of hardcoding 0"
      - "In seasonGala.ts, read the same fields from the player (via careerStore) instead of hardcoding 0"
      - "In tickSeason.ts starsWithLedger logic (lines 382-395), add a parallel ledger update for the player entity"

  - truth: "The headless harness fast-forwards 30 in-game years with no player input and the CI invariants all pass: top-league average age in [24,30], no players >40 active (except rare named exceptions), Ballon d'Or rotation plausible, league strength ordering preserved, no implausible-minnow continental wins."
    status: partial
    reason: "The harness passes on both test seeds (30y, 249/249 tests green, npm run harness:long exits 0). However, CR-01 means the domestic-cup champions written to world.competitions by tickSeason and those shown on the live EOS gala screen are computed from different world states (post-aging vs pre-aging club overalls), producing different bracket seedings. The harness uses tickSeason exclusively and is internally consistent, but the LIVE APP shows the player a different domestic-cup champion than what is stored in world.competitions and read by intlWindow.ts (line 163-170). This is not a harness-detectable invariant violation — the invariant tests the world state, not the gala display. The harness is structurally sound (imports only src/domain/, never src/persistence/historyStore, full 7-invariant set enforced). The CR-01 discrepancy is an observable correctness failure in the live-app path, not a harness failure."
    artifacts:
      - path: "src/stores/commands/seasonGala.ts"
        issue: "Lines 44-52: re-invokes resolveDomesticCup over the POST-AGING live world (rng.cont after EOS evolution), while tickSeason resolves domestic cups over the pre-aging nextState. The bracket seeding order differs because club overalls have already run through evolveClubOverall before seasonGala reads them."
      - path: "src/domain/time/tickSeason.ts"
        issue: "Lines 259-275: resolves domestic cups before aging (correct for the headless path), but the result is not propagated as the canonical source for the gala card"
    missing:
      - "In computeSeasonGala, read domestic-cup champions from world.competitions (already keyed as domesticCup.{lid}.s{season}) rather than re-resolving them — one line of read vs one re-run of resolveDomesticCup"
      - "Alternative: pass the domesticCupChampions from the SeasonSummary (produced by tickSeason) through the store to the gala computation"

human_verification:
  - test: "Start a career in a non-Eredivisie league (e.g. ENG), advance through one full season, confirm the offer inbox appears with realistic euro-denominated offers, accept a transfer to a club in a different league, confirm the hub shows the new club and league correctly."
    expected: "Transfer inbox appears at summer window with at least one offer; accept writes the new club/league to the player's contract; hub reflects the change; save resumes correctly after force-quit."
    why_human: "Full app session with navigation, state persistence across force-quit, and visual correctness of the transfer inbox UI cannot be verified without a running dev-client build on a device/emulator."

  - test: "Advance to an international window season (Season 3 = World Cup summer in the default clock). Confirm a call-up decision event appears, accept it, confirm a tournament summary screen appears showing the group stage + knockout results and the player's stat line."
    expected: "Call-up interrupt fires, accept routes to qualifier results + tournament summary, player stat line (goals/assists) is non-zero, domestic-cup champion headline appears in the gala."
    why_human: "The timing of the international window interrupt, the visual presentation of the bracket summary, and the navigation flow from acceptance to tournament summary to EOS gala require a running session."

  - test: "Force-quit mid-season, relaunch. Confirm the exact season state resumes (same matchday, same stats, same world state)."
    expected: "No data loss; the in-progress season resumes from exactly the persisted MMKV state; no duplicate events fire."
    why_human: "The SQLite/MMKV split (D-35/D-36) and the mid-session resume contract cannot be verified without a real native device build (expo-sqlite requires a dev-client, cannot run in Expo Go)."
---

# Phase 02: Living Football World & Career Backbone — Verification Report

**Phase Goal:** The football world around the player breathes plausibly across decades, and the career layer feels real: real transfers, contracts, agents, awards, and national-team call-ups.
**Verified:** 2026-05-21T12:30:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Player experiences a transfer window each season with realistic offers (form, age, contract status, club tier), mediated by an agent; can accept, negotiate, or reject; release clauses can be triggered by AI clubs. | ✓ VERIFIED | `src/domain/career/offerGeneration.ts` generates offers using form/age/contract/clause/requestTransfer weights (sigmoid formula, rng.transfer). `src/domain/career/negotiation.ts` (resolveCounter, single counter D-05). `src/domain/career/agent.ts` (applyAgentQuality). `src/domain/career/releaseClause.ts` (evaluateReleaseClause, unblocked:true). `src/stores/commands/transferWindow.ts` (openTransferWindow/acceptOffer/counterOffer/rejectOffer). `src/ui/screens/career/transfer-inbox.tsx` wired into navigation. Integration test `tests/integration/transferWindow.test.ts` passes (249/249). |
| 2 | Player can be called up to a national team and play in qualifiers + a tournament (World Cup / Euros / Copa América) following the real biennial/quadrennial cycle. | ✓ VERIFIED | `src/domain/competitions/worldClock.ts` (tournamentForSeason — pure, WC every 4y, Euros+Copa offset). `src/domain/career/callup.ts` (evaluateCallup + runQualifiers from origin country D-21). `src/stores/commands/intlWindow.ts` (call-up command path, rng.callup/rng.intl). `src/ui/screens/career/call-up.tsx` + `tournament-summary.tsx` wired into navigation. Integration test `tests/integration/intlWindow.test.ts` passes. |
| 3 | End-of-season produces realistic award outcomes (Ballon d'Or, league MVPs, Golden Boot) that rotate across NPC stars over time — no single NPC monopolizes Ballon d'Or for >3 consecutive seasons in a 20-year sim. | ✗ FAILED | Award engine (`src/domain/world/awards.ts`) and NPC recency-penalty ledger work correctly for named stars. However, player AwardCandidate is always constructed with `ballonDorWins:0, consecutiveBallonDor:0, lastBallonDorSeason:0` in BOTH `tickSeason.ts` (lines 313-317) and `seasonGala.ts` (lines 83-85). PlayerV1 schema has no tracking fields. The rotation guarantee applies only to NPCs; a player winning multiple consecutive Ballon d'Ors receives zero recency penalty and can monopolize the award indefinitely. See CR-02 in 02-REVIEW.md. |
| 4 | The headless harness fast-forwards 30 in-game years with no player input and the CI invariants all pass: top-league average age in [24,30], no players >40 active (except rare named exceptions), Ballon d'Or rotation plausible, league strength ordering preserved, no implausible-minnow continental wins. | ✗ FAILED | `npm run harness:long` (30y, both seeds) exits 0. All 7 INFRA-05 invariants pass in `tools/balance-sim/invariants.ts`. 249/249 tests pass. However, SC4 has a PARTIAL correctness failure in the live-app path: CR-01 (the domestic-cup champion shown on the gala screen is re-computed from the post-aging world, while world.competitions stores the pre-aging champion). The live-app domestic-cup display and the stored world.competitions record are inconsistent. The harness uses tickSeason exclusively and is internally consistent, so it does not detect this split-path discrepancy. |
| 5 | Game ships with 5 top European leagues fully modeled (clubs, table, calendar, domestic cup) plus rest-of-world leagues at lower fidelity providing transfer-market depth. | ✓ VERIFIED | `src/content/leagueProvider.ts`: LEAGUES map has exactly 6 keys (league.NL1/ENG/ESP/ITA/GER/FRA). `createWorld` confirms: League IDs: ['NL1','ENG','ESP','ITA','GER','FRA'], ROW clubs: 20 (verified by runtime probe). ENG/ESP/ITA = 20 clubs; GER/FRA = 18 clubs (correct per Pitfall 3 even-N constraint). Each league resolves a domestic cup per season via `resolveDomesticCup` (tickSeason lines 266-274). Dual-name content: tracked stub + public JSON for all 6 + ROW. `npm run sweep:realnames` exits 0 (leak=0). |

**Score:** 3/5 truths verified

### Deferred Items

None — no gaps are addressed in later milestone phases.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/persistence/migrations/002_world_v2.ts` | v1→v2 migration | ✓ VERIFIED | `from: 1` present; wraps single-league into leagues record; minutesPlayed defaulted |
| `src/domain/rng/index.ts` | 8 name-derived sub-streams | ✓ VERIFIED | transfer/negotiate/award/intl/callup/cont/clubeval/regen — zero base draws |
| `src/domain/world/init.ts` | N-league + ROW createWorld | ✓ VERIFIED | exports createWorld, insertPlayerIntoSquad; 6 leagues + ROW confirmed |
| `src/domain/career/squadRole.ts` | Squad-role → minutes classifier | ✓ VERIFIED | computeSquadRole + minutesForRole, pure (no Math.random) |
| `src/content/leagueProvider.ts` | 6-league dual-name LEAGUES map | ✓ VERIFIED | 6 keys, loadLeague exported, z.string() relaxed |
| `src/domain/career/offerGeneration.ts` | Deterministic TransferOffer[] from rng.transfer | ✓ VERIFIED | generateOffers exported, consumes rng.transfer only |
| `src/domain/career/marketValue.ts` | value = f(OVR, age, form, years) in € millions | ✓ VERIFIED | computeMarketValue exported, pure |
| `src/domain/career/negotiation.ts` | Single-counter resolution | ✓ VERIFIED | resolveCounter exported |
| `src/domain/career/agent.ts` | Agent quality modifier + commission | ✓ VERIFIED | applyAgentQuality exported |
| `src/ui/screens/career/transfer-inbox.tsx` | Offer-inbox review UI | ✓ VERIFIED | wired in navigation.tsx |
| `src/domain/competitions/worldClock.ts` | Fixed-base-year tournament calendar | ✓ VERIFIED | tournamentForSeason exported, pure |
| `src/domain/competitions/tournament.ts` | Group + KO bracket resolution | ✓ VERIFIED | resolveTournament + shared helpers exported |
| `src/domain/competitions/continental.ts` | Champions-style continental cup | ✓ VERIFIED | resolveContinental exported |
| `src/domain/competitions/domesticCup.ts` | Per-league aggregate-knockout domestic cup | ✓ VERIFIED | resolveDomesticCup exported |
| `src/domain/career/callup.ts` | Form/window-driven call-up selection | ✓ VERIFIED | evaluateCallup exported |
| `src/domain/world/namedStars.ts` | ~120-star roster generation | ✓ VERIFIED | generateNamedStars; runtime confirms 115 stars |
| `src/domain/world/newgen.ts` | Per-club academy backfill | ✓ VERIFIED | backfillNewgens exported |
| `src/domain/world/awards.ts` | Deterministic award scoring with rotation | ⚠️ PARTIAL | computeAwards correct for NPC stars; player ledger tracking absent (CR-02) |
| `src/domain/world/clubOverall.ts` | Inertia + mean-reversion club-overall evolution | ✓ VERIFIED | evolveClubOverall + tierFromOverall exported |
| `src/ui/screens/career/season-gala.tsx` | EOS gala award card + headlines block | ⚠️ PARTIAL | Renders awards correctly; CR-01 means domestic-cup champions re-resolved vs stored world state |
| `src/persistence/historyStore.ts` | HistoryStore port interface | ✓ VERIFIED | appendClosedSeason / readSeason / listSeasons exported |
| `src/persistence/sqliteHistoryStore.ts` | expo-sqlite impl behind the port | ✓ VERIFIED | Only file importing expo-sqlite; parameterized statements |
| `tools/balance-sim/invariants.ts` | Full 7-invariant INFRA-05 set | ✓ VERIFIED | All 7 invariants present; harness exits 0 on 30y |
| `tools/balance-sim/run.ts` | N-league 30y harness | ✓ VERIFIED | default years=30; 6-league world; imports only src/domain/ + src/content/ |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/persistence/migrations/index.ts` | `migration002WorldV2` | migrations array | ✓ WIRED | migration001NoOp unregistered per SUMMARY decision; from:1 owned by 002 |
| `src/domain/world/init.ts` | `src/content/leagueProvider.ts` | loadLeague per league id | ✓ WIRED | All 6 league IDs wired |
| `src/domain/time/tickSeason.ts` | `src/domain/career/squadRole.ts` | computeSquadRole call | ✓ WIRED | minutesPlayed written to PlayerSeasonStats |
| `metro.config.js / jest.config.js` | `*.real.private.json` sidecars | resolver redirect | ✓ WIRED | sweep exits 0, clean-checkout tsc passes |
| `src/stores/careerStore.ts` | `src/domain/career/offerGeneration.ts` | openTransferWindow → generateOffers | ✓ WIRED | In commands/transferWindow.ts; no generateOffers in render |
| `src/ui/screens/career/transfer-inbox.tsx` | `src/stores/careerStore.ts` | accept/reject/counter actions | ✓ WIRED | acceptOffer/counterOffer/rejectOffer called from UI |
| `src/domain/time/tickSeason.ts` | `src/domain/competitions/worldClock.ts` | tournamentForSeason | ✓ WIRED | Called at season boundary |
| `src/domain/time/tickSeason.ts` | `src/domain/competitions/domesticCup.ts` | resolveDomesticCup per league | ✓ WIRED | Called for each of 6 leagues |
| `src/stores/careerStore.ts` | `src/domain/career/callup.ts` | evaluateCallup | ✓ WIRED | Via commands/intlWindow.ts |
| `src/domain/time/tickSeason.ts` | `src/domain/world/awards.ts` | computeAwards | ✓ WIRED | Called at season boundary; domestic-cup champions passed as titles-won signal |
| `src/domain/time/tickSeason.ts` | `src/domain/world/newgen.ts` | backfillNewgens | ✓ WIRED | Called each season |
| `src/domain/progression/endOfSeasonDelta.ts` | `peakAge` | ageCurve(age, peakAge, positionGroup) | ✓ WIRED | 3-arg ageCurve imported and called |
| `src/stores/careerStore.ts` | `src/persistence/historyStore.ts` | flushClosedSeasonToHistory | ✓ WIRED | Via advanceMatchday EOS branch; fire-and-forget |
| `tools/balance-sim/run.ts` | `tools/balance-sim/invariants.ts` | assertInvariants after each season | ✓ WIRED | Called every year with all 7 invariants |
| `tools/balance-sim/run.ts` | `src/domain/world/init.ts` | createWorld (6-league) | ✓ WIRED | No src/persistence imports confirmed |
| `src/stores/commands/seasonGala.ts` | `src/domain/competitions/domesticCup.ts` | resolveDomesticCup (re-invoked) | ✗ BROKEN | CR-01: domestic cups re-resolved from post-aging world state; different champions than tickSeason produced and stored in world.competitions |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|--------------|--------|--------------------|--------|
| `season-gala.tsx` | `awards` | `computeSeasonGala → computeAwards` | Yes (synthesized star stats + real player goals/assists) | ✓ FLOWING |
| `season-gala.tsx` | `domesticCupChampions` | `computeSeasonGala → resolveDomesticCup` (re-run) | Real but inconsistent with world.competitions | ⚠️ HOLLOW — data is computed fresh but diverges from the stored canonical value |
| `transfer-inbox.tsx` | `transferInbox` | `openTransferWindow → generateOffers` | Yes (from player form/OVR/contract/rng.transfer) | ✓ FLOWING |
| `call-up.tsx` | `pendingCallup` | `evaluateCallup` in intlWindow command | Yes (from player form/countryId) | ✓ FLOWING |
| `tournament-summary.tsx` | `lastTournament` | Stored on careerStore after intlWindow | Yes (resolved bracket tree) | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| 30y harness passes all 7 INFRA-05 invariants | `npm run harness:long` | exit 0, "OK: 30 years, 30 rows written" | ✓ PASS |
| 5y smoke harness passes | `npm run harness:smoke` | exit 0, "OK: 5 years, 5 rows written" | ✓ PASS |
| All 249 tests pass | `npm test` | 249 passed, 0 failed | ✓ PASS |
| TypeScript clean | `npm run typecheck` | exit 0 (no output) | ✓ PASS |
| Real-name sweep | `npm run sweep:realnames` | exit 0, leak=0 | ✓ PASS |
| createWorld produces 6 leagues + 20 ROW clubs + 115 named stars | Node runtime probe | Confirmed | ✓ PASS |

### Probe Execution

No conventional probes found (`scripts/*/tests/probe-*.sh` absent). Phase plans do not declare explicit probes. The harness (`npm run harness:long`) serves as the functional probe and is covered above.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| INFRA-05 | 02-01, 02-05 | Headless multi-decade harness with 7 hard invariants | ✓ SATISFIED | harness:long exits 0; 7-invariant assertInvariants confirmed |
| WORLD-01 | 02-01, 02-03 | 5 top European leagues + domestic cup + ROW | ✓ SATISFIED | 6 leagues (5 Big-5 + NL1 per D-10); domestic cups resolve per season; ROW pool |
| WORLD-03 | 02-03 | National team system (WC/Euros/Copa) with qualification | ✓ SATISFIED | worldClock + evaluateCallup + resolveTournament; intlWindow integration test passes |
| WORLD-04 | 02-04 | Awards (Ballon d'Or, MVPs, Golden Boot, national ranking) rotating | ✗ BLOCKED | Awards engine present for NPCs; player Ballon d'Or recency tracking absent (CR-02) |
| WORLD-05 | 02-01, 02-04, 02-05 | Evolving club overall; ~80-150 named stars age/transfer/retire/win | ⚠️ PARTIAL | evolveClubOverall correct; 115 named stars with aging/newgen; player Ballon d'Or palmarès broken |
| CAR-06 | 02-02 | Transfer market with realistic offers | ✓ SATISFIED | generateOffers + openTransferWindow + inbox UI; integration test passes |
| CAR-07 | 02-02 | Contracts with all slots; expiry flow | ✓ SATISFIED | Schema carries signingBonus/releaseClause/performanceClauses; expiry event emitted |
| CAR-08 | 02-02 | Agent system | ✓ SATISFIED | applyAgentQuality raises terms + commission |
| CAR-09 | 02-03 | National team call-up logic | ✓ SATISFIED | evaluateCallup responds to form + window + manager preference; nation from countryId |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/stores/commands/createCareer.ts` | 22-25 | `Math.random()` in fallback seed path | ⚠️ Warning | WR-06: unreachable on RN 0.83/Hermes but bans a declared anti-pattern; not a runtime blocker since crypto.randomUUID is always available on target |
| `src/stores/commands/createCareer.ts` | 69 | `seedLeagueId = 'NL1'` hardcoded | ⚠️ Warning | CR-03: seed world always registers NL1 regardless of chosen league; deferred createWorld expansion via anyPopulated is correct but fragile — a future code change that populates squads at creation would silently hide the player's chosen league from the seed world |
| `src/domain/progression/peakAge.ts` | 143-144 | Unbounded post-peak decline rate | ⚠️ Warning | WR-08: a winger 13 years past peak returns -3.6/season (up to -5 with jitter); OVR clamp at [1,99] prevents NaN but produces an implausibly steep cliff for a player D-34 forces to never retire; harmless to harness invariants but degrades gameplay |
| `src/stores/commands/advanceMatchday.ts` | `void flushClosedSeasonToHistory` | Fire-and-forget flush with no error path | ⚠️ Warning | WR-01: a failed SQLite flush grows the MMKV blob silently; no Sentry capture or retry |
| `src/domain/world/newgen.ts` | 117 | `serial` counter resets to 0 each call | ⚠️ Warning | WR-10: newgen IDs collide across seasons for the same club position index; harmless until cross-season transfer filtering by ID is needed |
| `src/domain/competitions/continental.ts` | 87 | Loop guard breaks without asserting SLOT_TOTAL | ℹ️ Info | CR-04: degenerate-input-only scenario (each league has 18-20 clubs, far exceeding any per-league slot allocation); not firing in current configuration |
| `src/persistence/hydrate.ts` | 20-35 | Raw envelope cast without structural validation | ⚠️ Warning | WR-03: undefined schemaVersion passes migration undetected; covered by a try/catch but produces misleading Zod errors instead of "save corrupt" |

No `TBD`, `FIXME`, or `XXX` markers were found in phase-modified files (verified via grep across all files in the review's `files_reviewed_list`). Debt-marker gate: CLEAR.

### Human Verification Required

#### 1. Full transfer-window flow on-device

**Test:** Start a career in an English league club, advance through one full season via the normal matchday flow. At the transfer window, confirm the offer inbox appears, accept an offer to a Spanish league club, confirm the hub shows the new club and league, and force-quit/relaunch to confirm the save resumes correctly.
**Expected:** Transfer inbox renders with at least one offer, accept updates contract.clubId and routes player into the new league's squad, hub reflects the change, mid-window force-quit resume is byte-identical.
**Why human:** Full app session with RN navigation, MMKV persistence, and live world state cannot be confirmed without a dev-client build on a real device (expo-sqlite native module required, Expo Go cannot host it).

#### 2. International window and tournament summary on-device

**Test:** Advance to Season 3 (the first World Cup summer per the worldClock). Confirm a call-up decision event interrupts the season flow, accept it, confirm the tournament-summary screen renders qualifiers + group stage + knockout results with the player's stat line, and that the domestic-cup champion headline appears in the EOS gala.
**Expected:** Call-up fires at the correct season, accept routes to tournament-summary, stat line shows non-zero goals/assists, bracket shows plausible results, gala lists award winners and cup champion.
**Why human:** The exact timing of the summer-tournament interrupt within the season clock, the visual rendering of the bracket tree on tournament-summary.tsx, and the flow from call-up → tournament → EOS gala require a running session.

#### 3. Mid-season relaunch resume on-device

**Test:** Start a season, advance 15 matchdays, force-kill the app, relaunch. Confirm the career resumes at exactly matchday 15, all season stats are intact, and no duplicate events fire.
**Expected:** Perfect resume from MMKV; no "session lost" state; season stats match pre-kill values exactly.
**Why human:** The MMKV/SQLite split (D-35/D-36) and the mid-session resume contract rely on the expo-sqlite native module and require a real device build to verify the wired path (the Phase-1 lesson about unit suites passing while the live path is bypassed).

---

## Gaps Summary

Two correctness issues prevent full goal achievement:

**Gap 1 (SC3 / WORLD-04 — Ballon d'Or rotation for the player):** The review finding CR-02 is confirmed independently. Both `tickSeason.ts` and `seasonGala.ts` unconditionally inject `consecutiveBallonDor: 0` and `lastBallonDorSeason: 0` for the player's `AwardCandidate`. The `PlayerV1` schema carries no such tracking fields. A player who wins the Ballon d'Or for 4+ consecutive seasons receives no recency penalty and the rotation guarantee — explicitly required by SC3 — is not enforced for them. The harness invariant 5 would catch this if the test-seed player ever won 4+ consecutively, but the stub harness player (low OVR at NL1) never achieves that, masking the bug. The NPC recency mechanism itself (`starsWithLedger` logic) is correct.

**Gap 2 (SC4 / live-app domestic-cup display — CR-01):** `computeSeasonGala` re-invokes `resolveDomesticCup` over the **post-aging** live world, while `tickSeason` resolves and stores domestic cups over the **pre-aging** world state. Because `evolveClubOverall` has already run before `computeSeasonGala` reads the world, the bracket seeding order differs, producing a different champion on the gala screen than what was stored in `world.competitions`. The player is shown a misleading result. The gala is also the data source for `buildClosedSeasonRecord` → SQLite, so the history store will also record incorrect cup champions (WR-09 in review). The headless harness is unaffected (uses tickSeason's result exclusively).

Both gaps have straightforward fixes documented in the YAML `gaps` frontmatter above and in 02-REVIEW.md (CR-01 fix: read from `world.competitions`; CR-02 fix: add tracking fields to PlayerV1 and propagate them).

The remaining review findings (WR-01 through WR-10, CR-03, CR-04, IN-01 through IN-05) are warnings or infos that do not prevent SC1, SC2, or SC5 achievement.

---

_Verified: 2026-05-21T12:30:00Z_
_Verifier: Claude (gsd-verifier)_
