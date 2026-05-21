---
status: partial
phase: 02-living-football-world-career-backbone
source: [02-VERIFICATION.md]
started: 2026-05-21T16:00:00Z
updated: 2026-05-21T16:00:00Z
---

## Current Test

[awaiting human testing — requires an EAS dev-client build on a device/emulator
(expo-sqlite native module; Expo Go cannot host it). Same dependency as Phase 1's
deferred on-device playtests.]

## Tests

### 1. Transfer-window flow (cross-league) + relaunch resume
expected: Start a career at an English-league club, advance one full season via the
normal matchday flow. At the transfer window the offer inbox renders with at least
one offer; accepting an offer to a Spanish-league club updates `contract.clubId`,
routes the player into the new league's squad, and the hub reflects the new
club/league. A mid-window force-quit + relaunch resumes byte-identically.
result: [pending]

### 2. International window + tournament summary + gala cup consistency
expected: Advance to Season 3 (first World Cup summer per the worldClock). A call-up
decision event interrupts the season flow; accepting routes to the tournament-summary
screen showing qualifiers + group stage + knockout results with the player's stat
line (non-zero goals/assists); the EOS gala lists award winners and the domestic-cup
champion. The domestic-cup champion shown on the gala card MUST match the one on the
tournament-summary screen (the CR-01 fix).
result: [pending]

### 3. Mid-season relaunch resume (MMKV/SQLite split)
expected: Force-quit mid-season, relaunch — the exact season state resumes (same
matchday, same stats, same world state); no data loss, no duplicate events. Exercises
the D-35/D-36 SQLite/MMKV closed-season split.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
