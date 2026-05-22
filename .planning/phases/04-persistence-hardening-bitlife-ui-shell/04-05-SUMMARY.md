---
phase: 04-persistence-hardening-bitlife-ui-shell
plan: 05
subsystem: ui
tags: [slots, slot-picker, carrera-feed, flashlist, reanimated, boot, destructive-confirm, accessibility]

# Dependency graph
requires:
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-03)
    provides: "hydrateSlot(n), slotIndex (read/write), deleteCareer port, MmkvSaveStore(slot).clear()"
  - phase: 04-persistence-hardening-bitlife-ui-shell (04-04)
    provides: "5-tab shell, AppTabBar, PersistentHeader, InterruptLayer, App.tsx funnel/shell split, FlashList+reanimated installed"
provides:
  - "SlotPicker boot entry (D-11/D-12): up to 3 rich SlotCards from slotIndex (no full hydrate) + New career cell (hidden at 3) + empty state"
  - "Slot pick -> setActiveSlot + hydrateSlot(n) -> rehydrateFromPayload -> tab shell; New career -> funnel"
  - "Live slot-index refresh (refreshActiveSlotCard) wired into persistCareerNow (commit/advance/season-close/background) — closes the 04-03 open handoff"
  - "Destructive slot-delete (CD-03): SlotCard menu glyph + SlotPicker confirm modal AND a settings slot-manager; both purge save+backup (clear) + history (deleteCareerHistory) + index entry, slot-scoped"
  - "CarreraFeed: reverse-chronological FlashList of memoized FeedEntry rows + pinned AVANZAR footer (D-03/D-04) — the Carrera tab home (replaces hub-as-home)"
  - "FeedEntry: React.memo'd match/news/life-beat/cascade renderer with D-07 FadeInDown entry + cascade reveal (native driver, new top entries only)"
  - "deleteCareerHistory + setActiveSlot/getActiveSlot exports on careerStore (UI never imports native SqliteHistoryStore)"
affects: [04-06-history-timeline, 04-07-world-palmares, 04-08-a11y-perf]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Boot is a 3-way root (picker / funnel / shell) driven by player state + a BootMode flag — no auto-hydrate-on-boot"
    - "Slot selection is a module-level caller concern (activeSlot in careerStore); the live save writer + slot-index refresh both target it"
    - "Rich slot cards come from the lightweight slotIndex (one synchronous MMKV read), never a per-slot full hydrate (low-end memory)"
    - "FeedEntry is a discriminated-union React.memo'd pure component; the feed builder (buildCarreraFeed) is a pure store->model selector (no RNG, no per-frame work)"
    - "D-07 entry animation: animateIn flag = (had-prior-render AND id-not-seen-before); FlashList recycling + memo keep existing rows from re-animating"

key-files:
  created:
    - src/ui/screens/slots/SlotCard.tsx
    - src/ui/screens/slots/SlotPicker.tsx
    - src/ui/screens/carrera/FeedEntry.tsx
    - src/ui/screens/carrera/CarreraFeed.tsx
    - tests/ui/slotPicker.test.tsx
    - tests/ui/carreraFeed.test.tsx
  modified:
    - App.tsx
    - src/ui/navigation.tsx
    - src/platform/navigationRef.ts
    - src/ui/screens/system/settings.tsx
    - src/stores/careerStore.ts
    - src/i18n/locales/en/ui.json
    - tests/setup.ts
    - tests/ui/tabShell.test.tsx

key-decisions:
  - "App.tsx no longer hydrates on boot; it lands on the SlotPicker. A slot pick rehydrates (sets player -> shell); New career sets BootMode='funnel'. The committed-player subscription still flips the root, exactly as 04-04 left it."
  - "deleteCareer is a HistoryStore port METHOD (no module-level export); added careerStore.deleteCareerHistory(seed) over the existing getHistoryStore() seam so the UI purges history without importing native SqliteHistoryStore (keeps expo-sqlite out of the picker graph) and tests inject via setHistoryStore."
  - "activeSlot is a careerStore module variable (default 0 = the defaultSaveStore/A3 slot). The slot picker sets it on a pick; the settings slot-manager deletes it; the live writer + refreshActiveSlotCard agree on it. Full multi-slot CREATION routing (createCareer choosing a free slot) is deferred — out of this plan's task scope."
  - "Carrera tab roots on CarreraFeed (the BitLife feed) replacing hub-as-home; resetTo('Hub') now re-roots Carrera->CarreraFeed so the load-bearing matchday/eos/createCareer 'Next' flow lands on the feed."
  - "buildCarreraFeed sources match entries (player's own matches in the live world's matchHistory) + life beats (lifeBadgeQueue). News + cascade entry TYPES are fully rendered by FeedEntry but not yet produced by the builder (no in-repo news/in-feed-cascade source this plan) — a forward item, not a blocking stub."

patterns-established:
  - "Slot screens live under src/ui/screens/slots/*; the Carrera feed under src/ui/screens/carrera/*; both compose only existing primitives + theme + Glyph"
  - "Destructive slot delete = a dedicated confirm step naming the exact career (NEVER swipe); slot-scoped clear + career_id history purge + index removal"

requirements-completed: [PERS-01, UI-01]

# Metrics
duration: ~18min
completed: 2026-05-22
---

# Phase 4 Plan 05: Boot → Slot → Play Vertical Slice Summary

**The boot path is reshaped onto a save-slot picker (D-11/D-12): up to three rich cards read straight from the lightweight slot index, a slot pick hydrates that career into the 5-tab shell, a dedicated destructive confirmation purges a slot's save+backup+history+index, and the Carrera tab becomes the reverse-chronological BitLife FlashList feed with a pinned AVANZAR — new entries sliding in (D-07) within the motion budget.**

## Performance

- **Duration:** ~18 min
- **Started:** 2026-05-22T09:03:41Z
- **Completed:** 2026-05-22T09:21:18Z
- **Tasks:** 3
- **Files created:** 6 · **Files modified:** 8

## Accomplishments

- **Task 1 — SlotPicker boot entry + live index refresh (D-11/D-12, PERS-01):** `App.tsx` no longer hydrates a single save on boot — it lands on `SlotPicker`, a 3-way boot root (picker / funnel / shell). `SlotCard` (~96px `Card elevated`) renders player name + club crest glyph + `displayName(clubId)` (never a raw id) + age·season + a focused OVR + net €/reputation `Pill`s, all from `readSlotIndex()` (one synchronous read, NOT a per-slot hydrate). The picker lists ≤3 cards + a "New career" cell (hidden at 3) + the empty state; a slot tap runs `setActiveSlot(n)` → `hydrateSlot(n)` → `rehydrateFromPayload` (which sets `player`, flipping the root into the shell). It also **closes the 04-03 open handoff**: `careerStore.refreshActiveSlotCard()` writes the active slot's rich card into the index on every `persistCareerNow` (commit / advance / season close / background).
- **Task 2 — Destructive slot delete (CD-03, T-04-05-01/02):** the `SlotCard` trailing menu glyph (NOT swipe) opens a confirm modal naming the exact career via the verbatim UI-SPEC copy ("Delete this career?" / "{playerName} at {club} — age {age}, season {season}…" / "Delete career" / "Keep it"); confirming purges `MmkvSaveStore(n).clear()` + `deleteCareerHistory(seed)` + the slot-index entry — slot-scoped, leaving other slots intact. The same destructive-confirm idiom landed in `settings.tsx` as a "Delete this career" slot manager that deletes the ACTIVE slot then returns to the boot picker.
- **Task 3 — Carrera FlashList feed + FeedEntry + AVANZAR + D-07 (D-03/D-04/D-07, UI-01):** `CarreraFeed` is a `FlashList` of memoized `FeedEntry` rows in reverse-chronological order, built by the pure `buildCarreraFeed` selector from the player's matches + life beats, with the AVANZAR `accent` Button pinned in a footer (only here) wired to `advanceMatchday()` and switching to "Advance (end of season)" at a season boundary. `FeedEntry` is a `React.memo`'d discriminated-union renderer for match / news / life-beat / cascade. **D-07** (motion moments 2 & 3): the newly-inserted TOP entries animate in via a Reanimated `FadeInDown` (native driver, ≤280ms); existing rows do NOT re-animate (FlashList recycling + `React.memo` + a previous-id diff keep them stable); a cascade entry reveals with the same slide/fade. The Carrera tab is re-homed onto `CarreraFeed` (replacing hub-as-home); `resetTo('Hub')` now re-roots `Carrera → CarreraFeed`.

## Task Commits

1. **Task 1: SlotPicker boot entry + SlotCard + live slot-index refresh** — `46b7f9c` (feat)
2. **Task 2: slot-delete destructive confirmation** — `62756bf` (feat)
3. **Task 3: Carrera FlashList feed + FeedEntry + pinned AVANZAR + D-07 motion** — `dd2511a` (feat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] deleteCareer is a port method, not a module export — added `deleteCareerHistory`**
- **Found during:** Task 1/2
- **Issue:** the plan's interface note says `deleteCareer(careerId)` from `historyStore.ts`, but that is a `HistoryStore` *interface method*, not a callable export. The UI cannot construct `SqliteHistoryStore` directly (pulls native `expo-sqlite` into the picker bundle).
- **Fix:** added `careerStore.deleteCareerHistory(seed)` over the existing lazily-loaded `getHistoryStore()` seam (the same one the season-close flush uses), so the UI purges history without importing the native impl and tests inject an in-memory store via `setHistoryStore`.
- **Files modified:** src/stores/careerStore.ts, src/ui/screens/slots/SlotPicker.tsx, src/ui/screens/system/settings.tsx
- **Committed in:** `46b7f9c` / `62756bf`

**2. [Rule 3 - Blocking] Carrera home moved to the feed → `resetTo('Hub')` re-rooted**
- **Found during:** Task 3
- **Issue:** re-homing the Carrera tab on `CarreraFeed` (replacing hub-as-home) left the load-bearing `resetTo('Hub')` (createCareer / matchday-eos "Next" / renewContract) resetting onto the legacy hub screen, not the new feed home.
- **Fix:** registered `CarreraFeed` as the Carrera stack's first screen (kept `Hub` registered for the player-card/league snippet) and pointed `resetTo('Hub')` at `Carrera → CarreraFeed`. Updated `tabShell.test.tsx` (the Carrera root is now the feed + AVANZAR, not the hub's player-card shortcut).
- **Files modified:** src/ui/navigation.tsx, src/platform/navigationRef.ts, tests/ui/tabShell.test.tsx
- **Committed in:** `dd2511a`

**3. [Rule 3 - Blocking] reanimated jest mock extended with `FadeInDown` + entering-prop forwarding**
- **Found during:** Task 3
- **Issue:** the 04-04 reanimated mock exposed only the header's hook API; the feed's `Animated.View entering={FadeInDown.duration(...)}` had no `FadeInDown` and the mock's `Animated.View` did not forward `entering` (so the test couldn't assert which rows animate).
- **Fix:** added a chainable `FadeInDown`/`FadeIn` builder marker and made the mock's `Animated.View` forward props (incl. `entering`) to a plain RN View so the test asserts the new-row entering animation while existing rows carry none.
- **Files modified:** tests/setup.ts
- **Committed in:** `dd2511a`

**Total deviations:** 3 (all Rule 3 — blocking). No architectural changes; no scope creep. Full multi-slot *creation* routing (createCareer picking a free slot) is explicitly out of this plan's tasks and is left for a later plan (the live writer + index refresh target `activeSlot`, default 0).

## Known Stubs

- **`news` + in-feed `cascade` FeedEntry types are renderable but not yet PRODUCED by `buildCarreraFeed`.** The component fully renders all four types (and the tests exercise all four via direct `FeedEntry` renders), but the feed builder currently sources only `match` (the player's own matches) and `life-beat` (the badge queue) from the live store — there is no in-repo news source or in-feed cascade source this plan. This is intentional and non-blocking: the plan's goal ("play through a reverse-chronological feed") is met with real match + life data, and big decisions correctly stay modal (InterruptLayer, never feed entries). News headlines + in-feed cascades hang off later world/history work (04-06/04-07).
- **Multi-slot creation routing is deferred.** `activeSlot` defaults to 0 and `createCareer` does not yet choose a free slot, so a freshly-created career occupies slot 0. The slot picker, per-slot hydrate, slot-scoped delete, and live index refresh are all fully wired; only the "New career picks the next free slot" step is out of scope here.

## Threat Flags

None — no new security-relevant surface beyond the plan's `<threat_model>`. T-04-05-01/02 (accidental/cross-slot deletion) are mitigated by the dedicated confirm step + slot-scoped `clear()` + `deleteCareerHistory(seed)` + index removal (proven by `slotPicker.test.tsx`); T-04-05-03 (raw club id) by routing every club through `displayName()` on the SlotCard; T-04-05-04/05 (feed jank / animation frames) by FlashList virtualization + memoized FeedEntry + native-driver entry animation on new rows only.

## Verification

- `tests/ui/slotPicker.test.tsx` — empty/2-slot/3-slot/tap + delete-confirm (slot-only purge) + Keep-it no-op (7 tests, green).
- `tests/ui/carreraFeed.test.tsx` — all four FeedEntry types + reverse-chron + life-beat mix + empty state + AVANZAR dispatch + boundary caption + entering-animation presence/absence + cascade reveal (9 tests, green).
- Full suite: **84 suites / 487 tests pass.** `npm run typecheck` exit 0. `npm run lint` exit 0 (a11y gate). `npm run sweep:realnames` green.

## Self-Check: PASSED

- Created files verified present: `src/ui/screens/slots/{SlotCard,SlotPicker}.tsx`, `src/ui/screens/carrera/{FeedEntry,CarreraFeed}.tsx`, `tests/ui/{slotPicker,carreraFeed}.test.tsx`.
- Commits verified in `git log`: `46b7f9c`, `62756bf`, `dd2511a`.
- `npm run typecheck` 0; `npm run lint` 0; full `npm test` 487 passed; `sweep:realnames` green.

---
*Phase: 04-persistence-hardening-bitlife-ui-shell*
*Completed: 2026-05-22*
