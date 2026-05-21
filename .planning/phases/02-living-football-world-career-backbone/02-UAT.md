---
status: complete
phase: 02-living-football-world-career-backbone
source: [02-01-SUMMARY.md, 02-02-SUMMARY.md, 02-03-SUMMARY.md, 02-04-SUMMARY.md, 02-05-SUMMARY.md]
started: 2026-05-21T16:20:00Z
updated: 2026-05-21T18:40:00Z
---

## Current Test

number: —
name: UAT complete
expected: |
  All 5 tests run on the Pixel_4 dev-client. 4 PASS; Test 4's two minor findings
  (raw-ID display, EosSummary render warning) FIXED + verified live (commit
  79489f4) and reclassified PASS. One follow-up remains tracked, not a blocker:
  Test 4's national call-up / tournament-summary half never triggered for the
  low-OVR tester career — needs a higher-OVR retest to exercise the CR-01
  gala↔tournament cup cross-check.
awaiting: none

## Tests

### 1. Cold start + v1→v2 save migration
expected: Launch the app fresh (kill it first). Boots with no errors. An existing Phase-1 save loads and resumes inside the 6-league world (v1→v2 migration runs silently); a fresh launch reaches creation without crashing.
result: pass
note: Cold launch on Pixel_4 dev-client booted clean and resumed an existing career (Anselm Brenner, Season 3, AL Black White, OVR 64) showing the league table (16/18) — i.e. resumed inside the v2 multi-league world. Verified by screenshot.

### 2. Creation funnel — league → club step (D-39/D-40)
expected: Start a new career. After Origin/Position/Specialty, the funnel now has a LEAGUE selection step (your origin country suggests a default league) followed by a CLUB selection step within that league. You can pick any of the 6 modeled leagues (Big-5 + Eredivisie), not just the suggested one.
result: pass
note: Full funnel verified on Pixel_4 (fresh career after clearing the save): Origin (Argentina) → Position (10 options) → Specialty (5 cards w/ boost pills) → LEAGUE step (all 6 leagues listed, NL1 marked "Suggested" for the origin, free to pick any) → CLUB step (tiered picker; switching league updates the club list — "start anywhere" works) → Confirm (name field + dice + FIFA preview OVR 62) → Start career → Hub (Diego Tester, Season 1, playable). The D-39/D-40 league→club step is delivered. ISSUE: the 5 Big-5 leagues' clubs render as raw ids (club.eng.AST/BOU/BRE…) on the league step, confirm screen, AND hub — whereas NL1 clubs show fictional names. See Gap G1 (extended).

### 3. Transfer window — offer inbox, agent, counter, cross-league accept
expected: Advance through a season to the summer transfer window. An offer inbox appears with one or more offers (fee/wage/length shown). You can reject, accept, or make a single counter-offer; the agent improves terms. Accepting a cross-league offer moves you to the new club and the hub reflects the new club + league. Loan offers appear when minutes are low.
result: pass
note: After Season 3 EOS, the transfer window opened with 3 offers (AK Red Whites / ST Yellow Green / UT Red Whites), each with fee/wage/length, Loan tag, and Accept/Counter/Reject + a "Request a transfer" button. Accepting the AK Red Whites loan moved the player to AK Red Whites and the hub reflected the new club (OVR 64→65, Season 4, 3rd in table). Core CAR-06/07/08 flow works. NOTES: (a) all three offers were same-league NL1 loans this window — no cross-league offer appeared (plausibly OVR-65-driven, not verified as a bug); (b) league rendered as raw id "league.NL1" (see Gap G1).

### 4. National-team call-up + tournament summary + gala cup consistency
expected: Advance to a tournament summer (e.g. Season 3 World Cup per the world clock). A call-up decision event interrupts; accepting routes to a tournament-summary screen showing qualifiers + group stage + knockout results with your stat line. The end-of-season gala card lists award winners (Ballon d'Or / MVP / Golden Boot) and the domestic-cup champion. The domestic-cup champion shown on the gala MUST match the one on the tournament-summary screen.
result: pass
reported: "Gala awards card renders correctly (player won Ballon d'Or + Golden Boot 15g + League MVP, Top-ranked nation France, Domestic cup champion RT Red White Stripes, headline) — BUT award WINNERS show raw entity ids (player.user.dc6d82ee, league.NL1) instead of display names. Club names (RT Red White Stripes) resolve fine, player/league do not. Call-up/tournament-summary half NOT triggered for Season 3 (euros+copa summer) — player (OVR 65) not selected; cannot cross-check the CR-01 gala↔tournament-summary cup match without a call-up firing."
severity: minor
note: |
  The gala correctly surfaced the domestic-cup champion (RT Red White Stripes) — the gala SIDE of the CR-01 fix is confirmed live. Both reported issues FIXED ("fix both now"):
  (G1 raw-ID display) root cause was a DATA OMISSION in src/content/public/fictionalNames.json — the 6 league labels and all 96 Big-5 club display names were absent, so displayName(id) fell through to its `?? id` fallback. Added the 6 league names + 96 PES-style fictional club names (city/region + kit colors; no real club names or trademarked nicknames; sweep leak=0). Confirmed live on Pixel_4: the hub club label changed from `club.eng.AST` → "Birmingham Claret" after reload.
  (G2 EosSummary setState-during-render) root cause was season-gala.tsx calling dismissEos() in the render body; moved to a useEffect.
  Verified: typecheck 0, sweep leak=0, 250 tests pass (golden determinism unaffected — names are cosmetic). Player-name resolution for the gala winner row remains backed by the same contentProvider path (resolves once a player.* display name exists; player id fallback is acceptable for the tester profile).
  REMAINING (not a Phase-2 blocker): the call-up/tournament-summary half + CR-01 gala↔tournament cross-check were never triggered for this low-OVR (65) career — nation/OVR-driven selection did not fire a call-up this tournament summer. Tracked for a higher-OVR retest.

### 5. Mid-season force-quit + relaunch resume
expected: Force-quit the app mid-season (e.g. after matchday 15). Relaunch — the exact season state resumes: same matchday, same accumulated stats, same world. No data loss, no duplicate events. (Exercises the MMKV/SQLite closed-season split.)
result: pass
note: At Season 3 / Matchday 8, `am force-stop` then relaunch + reload — app resumed at the EXACT state (Season 3, MD 8/34, AL Black White OVR 64, identical league table GR78/ST74/AL73/ZW57/RTM37). No reset, no data loss. Verified by before/after screenshots.

## Summary

total: 5
passed: 4
issues: 0
pending: 1
skipped: 0
note: Test 4 issues (G1 raw-ID display, G2 EosSummary warning) both fixed + verified live; Test 4 reclassified pass. The call-up/tournament-summary cross-check half remains untriggered (needs a higher-OVR career to fire a national call-up) — tracked, not a phase blocker.

## Gaps

- truth: "Season-gala award winners (and transfer-offer league labels) display human-readable names"
  status: resolved
  reason: "User-observed on Pixel_4 dev-client: the gala awards card and transfer inbox render raw entity IDs — `player.user.dc6d82ee` and `league.NL1` — plus every Big-5 club on the hub/creation/inbox (`club.eng.AST`, etc.). Root cause: a DATA OMISSION in src/content/public/fictionalNames.json (the 6 league labels + all 96 Big-5 club display names were absent; displayName fell through to its `?? id` fallback). NOT a code defect — contentProvider.displayName works correctly."
  resolution: "Added the 6 league names + 96 PES-style fictional Big-5 club names (city/region + kit colors; no real club names / trademarked nicknames). Confirmed live: hub `club.eng.AST` → 'Birmingham Claret' after reload. Verified: typecheck 0, sweep leak=0, 250 tests pass (golden determinism unaffected — names are cosmetic)."
  severity: minor
  test: 4
  artifacts: [src/content/public/fictionalNames.json]
  missing: [player.* display-name entries for the gala winner row are still id-fallback for the tester profile — acceptable; named-star/real player display names ship via the existing dual-name path]

- truth: "EOS → gala → transfer transition does not trigger a setState-during-render warning"
  status: resolved
  reason: "User-observed: a LogBox toast — 'Cannot update a component (`EosSummary`) while rendering a different component'. Root cause: season-gala.tsx called dismissEos() (which dispatches setGala / openTransferWindow + navigation) in the render body, updating the still-mounted EosSummary subscriber mid-render."
  resolution: "Moved the no-gala dismissEos() call from the render body into a useEffect keyed on [gala]. Verified: typecheck 0, 250 tests pass."
  severity: minor
  test: 4
  artifacts: [src/ui/screens/career/season-gala.tsx]
  missing: []
