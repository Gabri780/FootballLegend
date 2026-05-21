---
phase: 02-living-football-world-career-backbone
plan: 02
subsystem: career
tags: [transfers, contracts, agents, deterministic-rng, offer-inbox, market-value, creation-funnel]

# Dependency graph
requires:
  - phase: 02-living-football-world-career-backbone
    plan: 01
    provides: schema v2 + multi-league WorldState, rng.transfer/rng.negotiate name-derived sub-streams, squad-role minutesPlayed signal (D-19), 6 dual-name leagues + ROW pool
provides:
  - Extended contract schema (CAR-07) — signingBonus/releaseClause/performanceClauses + PlayerV1.agentQuality
  - Deterministic transfer offer generation (CAR-06) from rng.transfer; market value (CD-04) + agent modifier (CD-08/D-09) + EUR-tier scales (CD-10)
  - Single-counter negotiation (D-05) from rng.negotiate; release-clause unblock guard (D-08)
  - careerStore transfer commands (openTransferWindow/acceptOffer/counterOffer/rejectOffer/requestTransfer) + the transfer-inbox UI
  - Creation funnel league->club step (D-39/D-40); season-boundary transfer-window-open + contract-expiry events
affects: [02-03-national-teams-tournaments-cup, 02-04-awards-named-stars, 02-05-persistence-split-harness]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Command-layer randomness: offers computed in commands/transferWindow.ts from rng.transfer, never in render (Phase-1 lesson) — no generateOffers in any src/ui/*"
    - "Name-derived sub-stream re-snapshot: openTransferWindow/counterOffer re-snapshot the Rng after drawing so a mid-window force-quit resumes with the same batch"
    - "Squad-mean club-overall fallback (deriveClubOveralls) — persisted clubOveralls win, squad mean fills gaps (D-16) so offers have tiers before 02-04's evolving-overall model"
    - "Cross-league player move = removePlayerFromSquad + insertPlayerIntoSquad after the contract.clubId update"

key-files:
  created:
    - src/domain/career/marketValue.ts
    - src/domain/career/agent.ts
    - src/domain/career/offerGeneration.ts
    - src/domain/career/negotiation.ts
    - src/domain/career/releaseClause.ts
    - src/domain/career/peakAge.ts
    - src/domain/economy/scales.ts
    - src/domain/world/clubStrength.ts
    - src/stores/commands/transferWindow.ts
    - src/ui/screens/career/transfer-inbox.tsx
    - src/ui/screens/character-creation/league-club.tsx
    - tests/domain/career/marketValue.test.ts
    - tests/domain/career/agent.test.ts
    - tests/domain/career/contract.test.ts
    - tests/domain/career/offers.golden.test.ts
    - tests/domain/career/negotiation.test.ts
    - tests/integration/transferWindow.test.ts
    - tests/fixtures/offers-golden.json
  modified:
    - src/persistence/schema.ts
    - src/domain/entities/index.ts
    - src/domain/creation/generatePlayer.ts
    - src/domain/time/tickSeason.ts
    - src/domain/world/init.ts
    - src/stores/careerStore.ts
    - src/stores/commands/advanceMatchday.ts
    - src/ui/navigation.tsx
    - src/platform/navigationRef.ts
    - src/ui/screens/character-creation/attributes.tsx
    - src/i18n/locales/en/ui.json
    - tests/fixtures/career-golden-snapshot.json

key-decisions:
  - "File paths deviate from the PLAN's literal app/* and src/i18n/locales/en/career.json: the codebase uses src/ui/screens/* and the ui i18n namespace — added transfer/leagueSelect sections to ui.json rather than a new career.json namespace (Rule 3 blocking — match the actual structure)"
  - "Used ScrollView (not FlashList) for the inbox + league lists — FlashList is not installed and a package install is excluded from auto-fix; the existing starting-club screen sets the ScrollView precedent for ~18-club lists"
  - "deriveClubOveralls squad-mean fallback added (Rule 2): the 02-01 world ships clubOveralls as {} (WORLD-05 evolving model is 02-04), but offer generation needs club tiers NOW; persisted values still win when 02-04 populates them"
  - "Re-froze the career golden fixture: the player shape gained the additive contract slots + agentQuality; RNG draws are byte-identical (baseState=3, ovr=63 unchanged)"
  - "openTransferWindow fires from dismissEos at the season boundary (summer window, D-26); tickSeason only SIGNALS the window via a season event — offers stay command-driven (D-01)"

patterns-established:
  - "Pattern: all transfer randomness in the command layer from the dedicated named sub-stream; UI never touches the Rng"
  - "Pattern: deterministic offer golden fixture (offers-golden.json) pins a byte-identical batch per seed (SC5 discipline on the inbox)"

requirements-completed: [CAR-06, CAR-07, CAR-08, WORLD-05]

# Metrics
duration: 21min
completed: 2026-05-21
---

# Phase 2 Plan 02: Transfers, Contracts & Agents Summary

**The transfer-window vertical slice: a deterministic offer inbox each summer (form/age/contract/clause-driven), accept/reject/single-counter, a CAR-07 contract with signing-bonus/release-clause/performance-clause slots, an agent that measurably improves terms, first-class loans triggered off the 02-01 minutes signal, release-clause unblocking, and the creation funnel's league->club step — all command-driven and byte-identical per seed.**

## Performance

- **Duration:** ~21 min
- **Started:** 2026-05-21T09:51:57Z
- **Completed:** 2026-05-21T10:13:26Z
- **Tasks:** 3 (Tasks 1-2 TDD)
- **Files:** 30 (18 created, 12 modified)

## Accomplishments
- **CAR-07:** the contract carries clubId/yearsRemaining/weeklyWage + signingBonus/releaseClause/performanceClauses (goals/assists/title/ballonDor slots) + PlayerV1.agentQuality, all additive with defaults so every prior fixture validates with NO new schemaVersion (still v2).
- **CAR-06 (value):** computeMarketValue is a deterministic f(OVR elite premium, age peak curve, form, contract years) in raw EUR; a young elite values above an older one at the same OVR (D-18 meritocratic mobility).
- **CAR-08/D-09:** applyAgentQuality is a pure modifier — wage/bonus/offer-count uplift minus a commission, with net terms strictly monotone in quality.
- **CAR-06 (offers):** generateOffers consumes ONLY rng.transfer in a load-bearing draw order (per club: bid roll -> wage jitter -> fee jitter), CD-03 sigmoid weights, +/-1 market-tier bidder filter; offers-golden.json pins a byte-identical 3-offer batch per seed.
- **D-04 loans:** kind:'loan' offers are generated for young/low-minutes players, triggered off player.minutesPlayed (the 02-01 D-19 squad-role signal) — no inline fallback derivation.
- **D-05/D-08:** resolveCounter resolves a single counter from rng.negotiate (greedy counters more likely rejected); evaluateReleaseClause unblocks a move when fee>=clause without forcing the player to leave.
- **Wired path:** careerStore transfer commands move the player across leagues, the transfer-inbox screen lets the player accept/reject/counter, and the creation funnel gained a 6-league drill-down defaulting to the origin-suggested league (D-39/D-40). Integration test proves the move persists + resumes byte-identically.

## Task Commits

1. **Task 1: Contract schema + market value + agent (CAR-07/CAR-08/WORLD-05)** — `c2da9d6` (feat, TDD)
2. **Task 2: Offer generation + negotiation + release clause (CAR-06)** — `bf2a358` (feat, TDD)
3. **Task 3: Transfer-window command wiring + inbox UI + creation league step (D-39/D-40)** — `1d0eeaf` (feat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] PLAN file paths corrected to the actual codebase layout**
- **Found during:** Tasks 1-3
- **Issue:** The PLAN frontmatter lists `app/transfer-inbox.tsx`, `app/creation/league-club.tsx`, and `src/i18n/locales/en/career.json`. The repo has no `app/` directory — screens live under `src/ui/screens/*` and i18n uses registered namespaces (`ui.json`), not a `career.json` file.
- **Fix:** Placed the inbox at `src/ui/screens/career/transfer-inbox.tsx`, the league step at `src/ui/screens/character-creation/league-club.tsx`, wired both into `src/ui/navigation.tsx` + `src/platform/navigationRef.ts`, and added `transfer` + `leagueSelect` sections to `src/i18n/locales/en/ui.json`.
- **Files modified:** see key-files.
- **Committed in:** 1d0eeaf

**2. [Rule 3 - Blocking] generatePlayer stamps the new contract slots + agentQuality**
- **Found during:** Task 1
- **Issue:** Adding `.default()` to the Zod contract slots makes them REQUIRED in the inferred OUTPUT type, so the literal contract generatePlayer constructs no longer typechecked.
- **Fix:** generatePlayer now stamps signingBonus:0/releaseClause:null/performanceClauses:[] + agentQuality:0.5 on a debut deal.
- **Committed in:** c2da9d6

**3. [Rule 2 - Missing functionality] deriveClubOveralls squad-mean fallback**
- **Found during:** Task 3
- **Issue:** The 02-01 world ships `clubOveralls` as a `{}` placeholder (WORLD-05's evolving-overall model is 02-04's job), but offer generation needs club overalls to derive market tiers and filter bidders by +/-1 tier — without them, zero clubs would ever bid.
- **Fix:** Added `src/domain/world/clubStrength.deriveClubOveralls` — a pure squad-mean fallback that fills gaps in `clubOveralls`; persisted values still win (D-16), so 02-04's evolving overalls override it.
- **Committed in:** 1d0eeaf

**4. [Rule 1 - Bug] clearAll / commitCareer left the new careerStore fields stale**
- **Found during:** Task 3 (integration test caught cross-test leakage)
- **Issue:** `clearAll` and `commitCareer` did not reset the new `transferInbox` / `requestedTransfer` fields, leaking state across careers (and across tests).
- **Fix:** Reset both fields in `clearAll` and `commitCareer`.
- **Committed in:** 1d0eeaf

### Deliberate scope choice
- **FlashList vs ScrollView:** the PLAN says "FlashList of offers"; FlashList is not installed and a package install is explicitly excluded from auto-fix. Used ScrollView, consistent with the existing starting-club screen (which lists ~18 clubs the same way). A FlashList swap is a one-line change if/when the package lands.

**Total deviations:** 4 auto-fixed (2 blocking, 1 missing-functionality, 1 bug) + 1 deliberate UI-primitive choice.
**Impact on plan:** every change serves the plan's stated objective; no later-slice subsystems were absorbed (awards/national-teams/club-overall-evolution stay in 02-03/02-04).

## Threat Surface
- **T-02-04 (contract/offer tampering):** all new slots are Zod-validated within SaveEnvelopeV2; defaults keep prior fixtures valid; acceptTransferOffer writes only through the validated envelope (persistCareerNow). MITIGATED.
- **T-02-05 (offer/negotiation determinism):** offerGeneration consumes only rng.transfer, negotiation only rng.negotiate (grep-confirmed no cross-stream use); offers-golden.json proves byte-identical reproduction; randomness in the command layer, never render. MITIGATED.
- **T-02-07 (player counter input):** the counter wage is coerced + clamped (`Math.max(0, Math.round(Number(x)||0))`) before resolveCounter. MITIGATED.
- **T-02-SC (installs):** this plan installed NO packages. MITIGATED.

## Known Stubs
- `peakAgeForPosition` returns the per-position BAND mean only (no seeded jitter, no persisted per-player peak) — the full CD-06/D-33 aging model (jitter + decline rate plugged into endOfSeasonDelta) is explicitly 02-04's job. This is a forward-compatible scaffold market value uses now, not data this plan's goal requires fully populated.
- `deriveClubOveralls` is a squad-mean FALLBACK; the WORLD-05 evolving-overall model (inertia + mean-reversion, D-16) lands in 02-04 and will populate `clubOveralls` so the fallback is bypassed.
- The `'title'` performance-clause trigger has a slot but is not yet fed — the season-summary league + domestic-cup champions that drive it are resolved in 02-03/02-04 (per the PLAN, no separate titles store invented here).

## Issues Encountered
- The career golden fixture failed after the additive player-shape change (expected). Confirmed RNG draws unchanged (baseState=3, ovr=63 identical) before re-freezing — a legitimate additive re-freeze, not a determinism leak. The "two seeded runs byte-identical" golden assertion still holds.

## Verification
- `npm run ci` exits 0 (lint + typecheck + 158/158 tests + sweep:realnames leak=0).
- `npm run harness:smoke` exits 0 (the 6-league world still ticks; transfers are command-driven, not harness-driven in this plan).
- `npm run test:golden` exits 0 (the re-frozen multi-league career golden + the new offers golden both reproduce byte-identically).
- Save round-trip after a transfer resumes byte-identically (tests/integration/transferWindow.test.ts).
- grep: no `generateOffers` call inside any `src/ui/*` render body; offerGeneration uses no rng.match/rng.world; loan trigger reads minutesPlayed with no inline fallback.

## Next Plan Readiness
- 02-03 (national teams + domestic cup) can read the same minutesPlayed signal for call-ups (CAR-09) and feed league + cup champions into the contract's `'title'` performance-clause trigger.
- 02-04 (awards + named stars + club-overall evolution) will populate `clubOveralls` (D-16), at which point deriveClubOveralls becomes a no-op gap-filler, and will own the full per-player peak-age + decline model peakAgeForPosition currently bands.

## Self-Check: PASSED
- Files verified present: marketValue/agent/offerGeneration/negotiation/releaseClause/peakAge.ts, economy/scales.ts, world/clubStrength.ts, commands/transferWindow.ts, transfer-inbox.tsx, league-club.tsx, offers-golden.json (all 12 created files + 18 total).
- Commits verified in git log: c2da9d6 (Task 1), bf2a358 (Task 2), 1d0eeaf (Task 3).
- `npm run ci` exits 0 (lint + typecheck + 158/158 tests + sweep leak=0); `npm run harness:smoke` exits 0; `npm run test:golden` exits 0.
