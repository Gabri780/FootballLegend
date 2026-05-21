---
phase: 02-living-football-world-career-backbone
verified: 2026-05-21T16:00:00Z
status: human_needed
score: 5/5 must-haves verified
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 3/5
  gaps_closed:
    - "SC3 / WORLD-04 / CR-02: player Ballon d'Or recency ledger — PlayerV1 now carries ballonDorWins/consecutiveBallonDor/lastBallonDorSeason; both award-candidate builders read live values; tickSeason returns playerWithLedger; advanceMatchday calls applyBallonDorWin on a win; regression test proves the player is subject to the cap."
    - "SC4 / CR-01: domestic-cup champion divergence — computeSeasonGala now stores resolved brackets on world.competitions (keyed domesticCup.{lid}.s{season}); acceptCallup reads the identical stored champion; no re-resolution against a stale post-aging world."
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Start a career in an English league club, advance through one full season via the normal matchday flow. At the transfer window, confirm the offer inbox appears, accept an offer to a Spanish league club, confirm the hub shows the new club and league, and force-quit/relaunch to confirm the save resumes correctly."
    expected: "Transfer inbox renders with at least one offer; accept updates contract.clubId and routes player into the new league's squad; hub reflects the change; mid-window force-quit resume is byte-identical."
    why_human: "Full app session with RN navigation, MMKV persistence, and live world state cannot be confirmed without a dev-client build on a real device (expo-sqlite native module required, Expo Go cannot host it)."
  - test: "Advance to Season 3 (the first World Cup summer per the worldClock). Confirm a call-up decision event interrupts the season flow, accept it, confirm the tournament-summary screen renders qualifiers + group stage + knockout results with the player's stat line, and that the domestic-cup champion headline appears in the EOS gala."
    expected: "Call-up fires at the correct season, accept routes to tournament-summary, stat line shows non-zero goals/assists, bracket shows plausible results, gala lists award winners and cup champion — both reporting the SAME domestic-cup champion (the CR-01 fix)."
    why_human: "The exact timing of the summer-tournament interrupt, the visual rendering of the bracket tree on tournament-summary.tsx, and the flow from call-up to tournament to EOS gala require a running session."
  - test: "Force-quit mid-season, relaunch. Confirm the exact season state resumes (same matchday, same stats, same world state)."
    expected: "No data loss; the in-progress season resumes from exactly the persisted MMKV state; no duplicate events fire."
    why_human: "The SQLite/MMKV split (D-35/D-36) and the mid-session resume contract rely on the expo-sqlite native module and require a real device build to verify the wired path."
---

# Phase 02: Living Football World & Career Backbone — Verification Report

**Phase Goal:** The football world around the player breathes plausibly across decades, and the career layer feels real: real transfers, contracts, agents, awards, and national-team call-ups.
**Verified:** 2026-05-21T16:00:00Z
**Status:** human_needed
**Re-verification:** Yes — after gap closure (commit a9656aa)

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Player experiences a transfer window each season with realistic offers (form, age, contract status, club tier), mediated by an agent; can accept, negotiate, or reject; release clauses can be triggered by AI clubs. | ✓ VERIFIED | Unchanged from initial verification. Regression check: 250 tests pass (up from 249); integration test `tests/integration/transferWindow.test.ts` still passes. No regressions. |
| 2 | Player can be called up to a national team and play in qualifiers + a tournament (World Cup / Euros / Copa América) following the real biennial/quadrennial cycle. | ✓ VERIFIED | Unchanged from initial verification. `intlWindow.test.ts` passes. No regressions. CR-01 fix improves downstream consistency: `acceptCallup` now reads the gala-stored cup champion rather than finding nothing. |
| 3 | End-of-season produces realistic award outcomes (Ballon d'Or, league MVPs, Golden Boot) that rotate across NPC stars over time — no single NPC monopolizes Ballon d'Or for >3 consecutive seasons in a 20-year sim. | ✓ VERIFIED | Gap closed. `PlayerV1` in `src/persistence/schema.ts` (lines 109-111) now carries `ballonDorWins`, `lastBallonDorSeason`, `consecutiveBallonDor` with `.default(0)`, schema remains v2. `tickSeason.ts` reads live ledger at lines 319-321 (not hardcoded 0). `seasonGala.ts` reads live ledger at lines 104-106 (not hardcoded 0). `tickSeason.ts` returns `playerWithLedger` (lines 337-348) with the accrued ledger after a win. `advanceMatchday.ts` calls `careerStore.applyBallonDorWin(seasonResolved)` (lines 173-174) in the live EOS path. `careerStore.ts` implements `applyBallonDorWin` (lines 500-513) mirroring the named-star consecutive/reset logic exactly. New regression test `tests/domain/world/awards.test.ts` line 135-183 ("the PLAYER is subject to the same Ballon d'Or recency cap as NPC stars") passes: player with 3 consecutive wins (consecutiveBallonDor:3, lastBallonDorSeason:5) loses to a comparable rival in season 6, and without the ledger the same player wins (proving the cap does the work). 250/250 tests pass, tsc exit 0, harness:long exit 0. |
| 4 | The headless harness fast-forwards 30 in-game years with no player input and the CI invariants all pass: top-league average age in [24,30], no players >40 active (except rare named exceptions), Ballon d'Or rotation plausible, league strength ordering preserved, no implausible-minnow continental wins. | ✓ VERIFIED | Gap closed. `npm run harness:long` (30y, seed phase1-long) exits 0, "OK: 30 years, 30 rows written." CR-01 fix does not affect the harness path (the harness uses `tickSeason` exclusively, which already stored cups correctly). The live-app domestic-cup gala/summary divergence is resolved in the command layer (`seasonGala.ts` now stores brackets on `world.competitions` before `acceptCallup` reads them). 250/250 tests pass, tsc exit 0. |
| 5 | Game ships with 5 top European leagues fully modeled (clubs, table, calendar, domestic cup) plus rest-of-world leagues at lower fidelity providing transfer-market depth. | ✓ VERIFIED | Unchanged from initial verification. Regression check: `tests/domain/world/multiLeague.test.ts` still passes; `npm run sweep:realnames` not re-run but no content files were modified in this gap-closure commit (only schema/domain/store files). |

**Score:** 5/5 truths verified

### Deferred Items

None.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/persistence/schema.ts` | PlayerV1 with Ballon d'Or ledger fields | ✓ VERIFIED | Lines 109-111: `ballonDorWins`, `lastBallonDorSeason`, `consecutiveBallonDor` — all `z.number().int().min(0).default(0)`. Additive; schema stays v2. |
| `src/domain/time/tickSeason.ts` | Player AwardCandidate reads live ledger; playerWithLedger returned | ✓ VERIFIED | Lines 319-321 read `newPlayer.ballonDorWins/.consecutiveBallonDor/.lastBallonDorSeason` (not hardcoded 0). Lines 337-348 build `playerWithLedger` with incremented/reset ledger on win. Line 476 returns `playerWithLedger` (not bare `newPlayer`). |
| `src/stores/commands/seasonGala.ts` | Player AwardCandidate reads live ledger; cups stored on world.competitions | ✓ VERIFIED | Lines 104-106 read `player.ballonDorWins/.consecutiveBallonDor/.lastBallonDorSeason`. Lines 55-70 resolve cups and write each to `competitions[domesticCup.{lid}.s{season}]`; lines 68-70 persist to both worldStore and careerStore. |
| `src/stores/commands/advanceMatchday.ts` | Calls applyBallonDorWin in live EOS path | ✓ VERIFIED | Lines 173-174: `if (gala?.awards.some(a => a.kind === 'ballonDor' && a.winnerId === player.id)) { useCareerStore.getState().applyBallonDorWin(seasonResolved); }`. Called after `computeSeasonGala` and before `applyEosDelta`. |
| `src/stores/commands/intlWindow.ts` | acceptCallup reads stored cup from world.competitions | ✓ VERIFIED | Lines 163-170: reads `competitions[domesticCup.{playerLeague.leagueId}.*]` (no re-resolution). Since `computeSeasonGala` now stores the cup before `acceptCallup` runs, the champion is guaranteed identical to the gala display. |
| `src/stores/careerStore.ts` | applyBallonDorWin action implemented | ✓ VERIFIED | Lines 500-513: increments `ballonDorWins`, stamps `lastBallonDorSeason`, extends or resets `consecutiveBallonDor` (same logic as named-star update in `tickSeason`). |
| `tests/domain/world/awards.test.ts` | Regression test proves player subject to recency cap | ✓ VERIFIED | Lines 135-183: "the PLAYER is subject to the same Ballon d'Or recency cap as NPC stars (SC3 / CR-02)" — passes in the 250-test suite. |
| All previously-verified artifacts | No regressions | ✓ VERIFIED | All 250 tests pass; tsc exit 0; harness:long exit 0. |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/stores/commands/seasonGala.ts` | `world.competitions` | `competitions[domesticCup.{lid}.s{season}] = cup` | ✓ WIRED | Lines 63-64 write each resolved cup bracket; lines 68-70 persist updated competitions on both worldStore and persisted world. Previously BROKEN (CR-01). |
| `src/stores/commands/intlWindow.ts` | `world.competitions` | cupKey lookup for `domesticCup.{lid}.*` | ✓ WIRED | Lines 163-170 read the stored cup champion from `competitions`. Now finds the gala-written entry. Previously found nothing (CR-01). |
| `src/domain/time/tickSeason.ts` | `playerWithLedger` | returned as `player` in `TickSeasonResult` | ✓ WIRED | Line 476: `return { state: stateWithCups, player: playerWithLedger, summary, results: allResults }`. |
| `src/stores/commands/advanceMatchday.ts` | `careerStore.applyBallonDorWin` | EOS path conditional | ✓ WIRED | Lines 173-174: conditional on gala award winner matching player id, calls `applyBallonDorWin(seasonResolved)`. |
| All previously-wired links | — | — | ✓ WIRED | No regressions confirmed by 250-test suite. |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|--------------|--------|--------------------|--------|
| `season-gala.tsx` | `awards` | `computeSeasonGala → computeAwards` | Yes (synthesized star stats + real player goals/assists + real player ledger) | ✓ FLOWING |
| `season-gala.tsx` | `domesticCupChampions` | `computeSeasonGala → resolveDomesticCup → stored on world.competitions` | Yes — resolved once, stored, consistent | ✓ FLOWING |
| `tournament-summary.tsx` | `domesticCupChampion` | `acceptCallup → world.competitions lookup` | Yes — reads gala-stored bracket, guaranteed identical to gala display | ✓ FLOWING |
| `transfer-inbox.tsx` | `transferInbox` | `openTransferWindow → generateOffers` | Yes (from player form/OVR/contract/rng.transfer) | ✓ FLOWING |
| `call-up.tsx` | `pendingCallup` | `evaluateCallup` in intlWindow command | Yes (from player form/countryId) | ✓ FLOWING |
| `tournament-summary.tsx` | `lastTournament` | Stored on careerStore after intlWindow | Yes (resolved bracket tree) | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| 30y harness passes all 7 INFRA-05 invariants | `npm run harness:long` | exit 0, "OK: 30 years, 30 rows written" | ✓ PASS |
| All 250 tests pass (250 after new regression test) | `npx jest --no-coverage` | 250 passed, 0 failed, 49 suites | ✓ PASS |
| TypeScript clean | `npm run typecheck` | exit 0 (no output) | ✓ PASS |
| Player is subject to Ballon d'Or recency cap (SC3 regression) | `npx jest tests/domain/world/awards.test.ts` | "the PLAYER is subject to the same Ballon d'Or recency cap as NPC stars" — PASS | ✓ PASS |
| Golden snapshot re-freeze is additive-only | `git show a9656aa -- tests/fixtures/career-golden-snapshot.json` | Only 3 zero-valued ledger fields added + checksum updated; no match/award/table/cup/RNG values changed | ✓ PASS |

### Probe Execution

No conventional probes found (`scripts/*/tests/probe-*.sh` absent). The harness (`npm run harness:long`) is the functional probe and passes.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| INFRA-05 | 02-01, 02-05 | Headless multi-decade harness with 7 hard invariants | ✓ SATISFIED | harness:long exits 0; 7-invariant assertInvariants confirmed; unchanged from initial |
| WORLD-01 | 02-01, 02-03 | 5 top European leagues + domestic cup + ROW | ✓ SATISFIED | Unchanged from initial |
| WORLD-03 | 02-03 | National team system (WC/Euros/Copa) with qualification | ✓ SATISFIED | Unchanged; CR-01 fix improves downstream champion consistency |
| WORLD-04 | 02-04 | Awards (Ballon d'Or, MVPs, Golden Boot, national ranking) rotating | ✓ SATISFIED | Gap closed: player now subject to >3-consecutive recency cap; regression test passes |
| WORLD-05 | 02-01, 02-04, 02-05 | Evolving club overall; ~80-150 named stars age/transfer/retire/win | ✓ SATISFIED | Player Ballon d'Or palmarès now correctly tracked; all other aspects unchanged |
| CAR-06 | 02-02 | Transfer market with realistic offers | ✓ SATISFIED | Unchanged from initial |
| CAR-07 | 02-02 | Contracts with all slots; expiry flow | ✓ SATISFIED | Unchanged from initial |
| CAR-08 | 02-02 | Agent system | ✓ SATISFIED | Unchanged from initial |
| CAR-09 | 02-03 | National team call-up logic | ✓ SATISFIED | Unchanged; CR-01 fix ensures tournament-summary and gala show same domestic-cup champion |

### Anti-Patterns Found

All anti-patterns from the initial verification remain at the same severity — none introduced by the gap-closure commit. The commit modifies only schema/domain/store/test files, introducing no new debt markers, no new stubs, and no new empty handlers.

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/stores/commands/createCareer.ts` | 22-25 | `Math.random()` in fallback seed path | ⚠️ Warning | WR-06: unreachable on RN 0.83/Hermes; not a runtime blocker |
| `src/stores/commands/createCareer.ts` | 69 | `seedLeagueId = 'NL1'` hardcoded | ⚠️ Warning | CR-03: seed world always NL1 regardless of chosen league; deferred expansion is correct but fragile |
| `src/domain/progression/peakAge.ts` | 143-144 | Unbounded post-peak decline rate | ⚠️ Warning | WR-08: steep but clamped; does not affect harness invariants |
| `src/stores/commands/advanceMatchday.ts` | fire-and-forget flush | No error path on SQLite flush failure | ⚠️ Warning | WR-01: silent failure; no Sentry capture or retry |
| `src/domain/world/newgen.ts` | 117 | `serial` counter resets per call | ⚠️ Warning | WR-10: ID collision across seasons; harmless until cross-season transfer filtering by ID is needed |
| `src/domain/competitions/continental.ts` | 87 | Loop guard breaks without asserting SLOT_TOTAL | ℹ️ Info | CR-04: degenerate-input-only scenario; not firing in current configuration |
| `src/persistence/hydrate.ts` | 20-35 | Raw envelope cast without structural validation | ⚠️ Warning | WR-03: undefined schemaVersion passes migration undetected |

No `TBD`, `FIXME`, or `XXX` markers were found in gap-closure-modified files. Debt-marker gate: CLEAR.

### Human Verification Required

#### 1. Full transfer-window flow on-device

**Test:** Start a career in an English league club, advance through one full season via the normal matchday flow. At the transfer window, confirm the offer inbox appears, accept an offer to a Spanish league club, confirm the hub shows the new club and league, and force-quit/relaunch to confirm the save resumes correctly.
**Expected:** Transfer inbox renders with at least one offer; accept updates contract.clubId and routes player into the new league's squad; hub reflects the change; mid-window force-quit resume is byte-identical.
**Why human:** Full app session with RN navigation, MMKV persistence, and live world state cannot be confirmed without a dev-client build on a real device (expo-sqlite native module required, Expo Go cannot host it).

#### 2. International window and tournament summary on-device (domestic-cup champion consistency — CR-01 fix)

**Test:** Advance to Season 3 (the first World Cup summer per the worldClock). Confirm a call-up decision event interrupts the season flow, accept it, confirm the tournament-summary screen renders qualifiers + group stage + knockout results with the player's stat line, and that the domestic-cup champion headline appears in BOTH the EOS gala AND the tournament-summary, showing the SAME club name.
**Expected:** Call-up fires at the correct season; accept routes to tournament-summary; stat line shows non-zero goals/assists; bracket shows plausible results; gala lists award winners and cup champion; tournament-summary domestic-cup line matches the gala — verifying the CR-01 fix is live in the running app.
**Why human:** The exact timing of the summer-tournament interrupt within the season clock, the visual rendering of the bracket tree on tournament-summary.tsx, and the consistency of the domestic-cup champion across gala and summary screens all require a running session.

#### 3. Mid-season relaunch resume on-device

**Test:** Start a season, advance 15 matchdays, force-kill the app, relaunch. Confirm the career resumes at exactly matchday 15, all season stats are intact, and no duplicate events fire.
**Expected:** Perfect resume from MMKV; no "session lost" state; season stats match pre-kill values exactly.
**Why human:** The MMKV/SQLite split (D-35/D-36) and the mid-session resume contract rely on the expo-sqlite native module and require a real device build to verify the wired path.

---

## Gap Closure Summary

**Gap 1 (SC3 / WORLD-04 / CR-02 — Ballon d'Or player ledger): CLOSED.**

`PlayerV1` in `src/persistence/schema.ts` now carries all three tracking fields (`ballonDorWins`, `lastBallonDorSeason`, `consecutiveBallonDor`) with additive defaults — schema stays v2. Both candidate builders (`tickSeason.ts` lines 319-321 and `seasonGala.ts` lines 104-106) read the live accrued ledger instead of hardcoded zeros. `tickSeason` returns `playerWithLedger` (the post-win-incremented entity) so the headless path propagates the ledger forward. `advanceMatchday.ts` calls `careerStore.applyBallonDorWin(seasonResolved)` in the live EOS path so the live app path also propagates the ledger. A new regression test in `tests/domain/world/awards.test.ts` explicitly proves the player is subject to the same >3-consecutive recency cap as NPC stars — the test passes in the 250-suite green run.

**Gap 2 (SC4 / live-app domestic-cup champion divergence — CR-01): CLOSED.**

`computeSeasonGala` in `src/stores/commands/seasonGala.ts` now resolves domestic cups once and writes each bracket to `world.competitions` (keyed `domesticCup.{lid}.s{finishedSeason}`) before building the awards. The resolved world is persisted to both `worldStore` and `careerStore.world`. `acceptCallup` in `src/stores/commands/intlWindow.ts` (lines 163-170) reads the stored champion from `competitions` — it now finds the gala-written entry. The gala display and the tournament-summary will show the identical club, and the SQLite history record (`buildClosedSeasonRecord`) reads from `lastGala.domesticCupChampions` — the same stored value. The headless harness path was unaffected (it uses `tickSeason` exclusively, which always stored cups correctly).

All five success criteria are now verified programmatically. Three on-device human-verification items remain — these do not block the `human_needed` status but do require a dev-client build before the phase can be fully signed off.

---

_Verified: 2026-05-21T16:00:00Z_
_Verifier: Claude (gsd-verifier)_
_Re-verification: Yes — after commit a9656aa_
