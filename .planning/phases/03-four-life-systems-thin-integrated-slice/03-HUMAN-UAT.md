---
status: partial
phase: 03-four-life-systems-thin-integrated-slice
source: [03-VERIFICATION.md]
started: 2026-05-21T19:35:00Z
updated: 2026-05-21T19:35:00Z
---

## Current Test

Tested on Android emulator (Pixel_4, dev build) 2026-05-21 against existing save "Diego Tester" (Season 3), advanced matchday 2 → 20.

## Tests

### 1. Life events fire in the live app
expected: Install dev build; create a new career; play 2-3 full seasons tapping "Live a month" and advancing matchdays. At least one life event (interrupt modal or badge with an `evt.`-prefixed ID) surfaces during normal play. The modal resolves correctly and the badge queue displays the event's system tag.
result: ISSUE — advanced ~18 matchdays (≈6 life beats at the cadence in advanceMatchday.ts:251); no LifeEvent interrupt modal ever surfaced and the Hub shows no life badge. The engine wiring exists (advanceMatchday.ts:254 fires runLifeBeatCommand; :367 routeToHubOrLifeEvent → 'LifeEvent' on a major), but no major event appeared and minor/badge events have no on-screen surface (the Hub does not render lifeBadgeQueue).

### 2. Life tab system cards and proactive actions
expected: Open the Life tab; all four system summary cards render with real state data (net worth, reputation, mental, injury status); "Live a month" advances the beat index; each proactive action (party / train / invest / buy / date) applies its pre-effect without crash.
result: BLOCKED — the Life tab is unreachable. `Life` is registered in navigation.tsx:82 but NO screen anywhere calls `navigate('Life')` (grep of src/ui returns only the registration). The Hub exposes only PlayerCard + Advance matchday. There is no UI affordance to open the Life tab, so the four system cards and proactive actions cannot be reached by a player.

### 3. MoneyView tax country
expected: For a player signed to an ENG / ESP / ITA / GER league club, the MoneyView ledger preview shows that league's tax rate (not the NL default), after 03-08's `leagueCountryFor()` fix.
result: BLOCKED — MoneyView is only reachable via Life tab → MoneyView (LifeTab.tsx:119). Since the Life tab itself is unreachable (test 2), MoneyView cannot be opened.

## Summary

total: 3
passed: 0
issues: 1
pending: 0
skipped: 0
blocked: 2

## Gaps

- gap: "Life tab has no entry point in the running app — `Life` is registered in navigation.tsx:82 but nothing navigates to it; the Hub offers only PlayerCard + Advance matchday. The entire life layer (4 system views + proactive actions + MoneyView) is unreachable by a player. Blocks UAT 2 and 3."
  severity: blocker
  evidence: "grep -rn \"navigate(['\\\"]Life['\\\"]\" src/ui returns no matches; src/ui/screens/career/hub.tsx has no Life navigation."
- gap: "Hub does not surface the lifeBadgeQueue, and no life-event interrupt fired across ~18 matchdays / ~6 life beats on an existing save. Minor/auto-resolved life events have no on-screen surface; the player sees no sign the life layer is running. Relates to UAT 1."
  severity: warning
  evidence: "advanceMatchday.ts:254 runLifeBeatCommand fires on cadence; routeToHubOrLifeEvent (:367) only navigates to LifeEvent when pendingLifeEvent is set (major). Hub renders no badge."
