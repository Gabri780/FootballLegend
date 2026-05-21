---
status: partial
phase: 03-four-life-systems-thin-integrated-slice
source: [03-VERIFICATION.md]
started: 2026-05-21T19:35:00Z
updated: 2026-05-21T19:35:00Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Life events fire in the live app
expected: Install dev build; create a new career; play 2-3 full seasons tapping "Live a month" and advancing matchdays. At least one life event (interrupt modal or badge with an `evt.`-prefixed ID) surfaces during normal play. The modal resolves correctly and the badge queue displays the event's system tag.
result: [pending]

### 2. Life tab system cards and proactive actions
expected: Open the Life tab; all four system summary cards render with real state data (net worth, reputation, mental, injury status); "Live a month" advances the beat index; each proactive action (party / train / invest / buy / date) applies its pre-effect without crash.
result: [pending]

### 3. MoneyView tax country
expected: For a player signed to an ENG / ESP / ITA / GER league club, the MoneyView ledger preview shows that league's tax rate (not the NL default), after 03-08's `leagueCountryFor()` fix.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
