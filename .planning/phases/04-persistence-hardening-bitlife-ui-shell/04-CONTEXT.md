# Phase 4: Persistence Hardening & BitLife UI Shell - Context

**Gathered:** 2026-05-21
**Status:** Ready for planning

<domain>
## Phase Boundary

The game takes its **shippable shape**: a BitLife-style menu shell, a virtualized career-history scroll-back, **multiple save slots that survive schema updates**, accessibility (large-text + screen-reader), and validated smoothness on low-end Android. This phase is **UI + persistence hardening** — no new game systems are added; the four life systems (Phase 3), the football world (Phase 2), and the career backbone (Phase 1) are wrapped in a polished, durable, accessible shell.

**What this phase delivers (from ROADMAP.md success criteria):**
1. Multiple concurrent careers in separate save slots; a save written by v1.0 still loads cleanly under a newer `schemaVersion` (golden-test corpus passes on every PR).
2. Scroll back through every past event, season, decision and match summary in a virtualized list that stays smooth past hundreds of seasons.
3. Entire UI is text + icons + menus (no avatars / 2D / 3D); any common task (advance, view stats, view contract, settle a decision) reachable in ≤3 menu taps from the hub.
4. Large-text mode + screen-reader labels on every interactive element; a full session completable with accessibility on.
5. Smooth on the agreed low-end Android validation device (cold start ≤3s, ≥50fps menu/scroll, no major-event jank), verified weekly.

**Requirements in scope:** PERS-01, PERS-02, UI-01, UI-02, UI-03.

**Carried forward from Phases 1–3 (locked — not re-litigated):**
- **Single-save MMKV scheme today:** `MmkvSaveStore` uses keys `save.active` + `save.backup` (D-14 backup rotation, ~1s debounce). PERS-01 requires slot-keying this scheme (see CD-03).
- **Persistence ports stay swappable for Phase 7 cloud sync:** `SaveStore` and `HistoryStore` are minimal interfaces by design; Phase 7's `CloudSyncSaveStore` decorates them. Do NOT break or fatten these interfaces.
- **`SqliteHistoryStore` already exists:** holds append-only closed-season summaries (`championPerLeague`, awards, player season stat line), match-by-match player matches, and notable transfers. Life events currently live in the MMKV save (life log) — flushing them to SQLite for unlimited scroll-back is an implementation seam (CD-03).
- **Navigation today is a flat native-stack** (`src/ui/navigation.tsx`), `headerShown:false`, screens own their own back affordance; default native-stack transitions, **no Reanimated** (Phase-1 UI-SPEC decision — revisited here, see D-07).
- **Four UI primitives** (`Card` / `ListRow` / `Pill` / `Bar`) + `Button` / `IconButton` / `Screen` / `Text`; theme tokens; Phase-3 UI-SPEC discipline (4 type sizes / 2 weights / 8-pt spacing / 60-30-10 color).
- **Zod forward-only migration framework**, `CURRENT` schemaVersion = 3 (`SaveEnvelopeV3`, required `life` key). PERS-01 SC1 cross-version compatibility builds on this (CD-02).
- **ID-only content + dual-name build flag + CI real-name sweep (INFRA-04)** and **every player-visible string through `t()` (INFRA-03)** remain non-negotiable — including any historical palmarés data (D-13) and accessibility labels (CD-04).
- **`@shopify/flash-list` is in the stack** for virtualized lists — the history view (PERS-02) and slot lists build on it.
- **Tested only on the Pixel_4 Android emulator so far;** the low-end-Android validation device was flagged (Galaxy A14 / Moto G Play tier) but never locked or purchased (see D-18).

**NOT in this phase (delegated, do not absorb):**
- New game systems / depth — none. Life systems deepen in Phase 6; live matches in Phase 5.
- **Pre-2025-26 historical real-shaped backfill** of the palmarés (champions/Ballon d'Or of past seasons) — DEFERRED to a content task (Phase 6 / backlog). Phase 4 builds only the palmarés *view* that fills forward (D-13).
- Live match-by-match dramatization + penalty shootouts — **Phase 5** (CAR-03/04/05).
- Retirement, post-retirement life, final summary, coaching, the ≥800-event corpus — **Phase 6**.
- Ads, IAP, GDPR/ATT consent, cloud save, Sentry/PostHog/Remote Config, store metadata, the PLAT-05 sensitive-content audit — **Phase 7**.
- **Physical low-end Android device + true SC5 verification** — deferred until hardware is available; Phase 4 uses an emulator proxy (D-18).

</domain>

<decisions>
## Implementation Decisions

> **Discussion language:** conducted in Spanish at the user's request (per Phase 2 & 3 precedent); CONTEXT.md/DISCUSSION-LOG.md written in English.

### Shell & navigation (UI-01)
- **D-01 (HYBRID SHELL):** A persistent **bottom tab bar** is the shell, and the **"Carrera" (home) tab IS a BitLife-style scrollable event feed** with a prominent AVANZAR button. Tabs guarantee the ≤3-tap rule (UI-01/SC3) "for free" and cleanly separate the football half from the life half; the feed supplies the BitLife soul. (Pure bottom-tab-only felt like a productivity app; pure BitLife feed struggled to host the football structure — the hybrid takes the best of both.)
- **D-02 (5 TABS):** Tabs are **Carrera / Vida / Equipo-Mundo / Historial / Ajustes.** Existing sub-screens (matchday, EOS, transfer-inbox, contract-renewal, player-card, sub-stats, and the four Vida views) hang off their owning tab. **Flag:** verify 5 icons + labels fit comfortably on a low-end-Android width without crowding (planner/UI-phase).
- **D-03 (AVANZAR PLACEMENT):** The AVANZAR button (advance matchday / season — the most-repeated gesture) lives **only in the Carrera feed**, beneath the feed (BitLife-style). NOT a global persistent button — keeps the tab bar clean and frames "advancing" as the central act of the home screen.
- **D-04 (MIXED FEED):** The Carrera feed is a **mixed reverse-chronological recent log** — match results + news + life beats + narrated cross-system cascade cards (Phase-3 D-03). **Big decisions still interrupt as blocking modals** (preserves Phase-3 D-06); **minor life events now read in the feed** instead of only surfacing as a badge.
- **D-05 (EQUIPO/MUNDO):** Three sub-sections — **Liga** (your table + selector for the other modeled leagues + top scorers/assists + a star / Ballon d'Or ranking row, kept as rows inside Liga rather than its own section to avoid crowding) · **Copas** (domestic cup + continental competition brackets, already stored since Phase 2) · **Selección** (call-ups, qualifiers, international tournament). **Flag:** a *live in-season* top-scorers leaderboard may need new aggregation — the sim produces a Golden Boot at season end but not necessarily a live in-season table (researcher to confirm).
- **D-06 (PERSISTENT HEADER):** A **persistent status header** sits atop the main tabs showing a key summary — age/season, club, net €, reputation (0-100). This replaces the current per-screen-owned header on the main tabs. **Flag:** lock the exact 4-5 values that fit without crowding (CD-05).
- **D-07 (SELECTIVE MICRO-ANIMATIONS):** Adopt **Reanimated only for high-value gestures** (€/reputation tick-ups, feed-entry, cascade toast slides), with the native driver, **measured on the low-end target**. Balances the BitLife polish CLAUDE.md calls for against SC5's ≥50fps/no-jank bar. (Reverses the Phase-1 "no Reanimated" stance, scoped tightly.)
- **D-08 (BLOCKING INTERRUPT LAYER):** The existing interrupt modals (transfer-inbox, call-up, big life-event, contract-renewal, EOS gala) mount as a **global blocking modal layer over any tab** — must be resolved before navigating (consistent with the Phase-2/3 call-up pattern). Guarantees no big decision is silently ignored.
- **D-09 (VECTOR ICONS):** Iconography uses a **vector icon set (`@expo/vector-icons` — Ionicons/MaterialIcons)** for tabs, categories, and events. Consistent cross-platform rendering, scales for large-text, labelable for the screen reader, lightweight — chosen over emoji (inconsistent render, weaker a11y, fixed size).
- **D-10 (THEME):** Support **both light and dark themes, defaulting to the OS setting, with a manual override in Ajustes.** Builds on the existing 60-30-10 theme tokens.

### Save-slot UX (PERS-01)
- **D-11 (BOOT → SLOT PICKER):** On launch the app shows a **slot picker** (occupied slots + "New career"); the player chooses which career to continue or creates one. Replaces today's direct single-save hydrate-on-boot.
- **D-12 (3 SLOTS, RICH CARD):** **Maximum 3 save slots.** Each slot card is **rich**: player name, club + crest glyph, age / current season, OVR (and likely net € / reputation). Enough to distinguish careers; bounded for low-end memory.

### Career history & palmarés (PERS-02)
- **D-13 (PALMARÉS VIEW, FORWARD-FILLING):** Build a **palmarés / roll-of-honour view under Equipo-Mundo** — champions per year for leagues, the continental (Champions-equivalent) competition, Euros, World Cup, and Ballon d'Or. It **fills forward from the 2025-26 start** (the sim already records champions + awards each simulated season — near-free). The **pre-2025-26 historical real-shaped backfill is DEFERRED** to a content task. **Legal constraint (INFRA-04):** any historical data ships through the dual-name layer — **real names NEVER in a public build**; the public build shows fictional equivalents (real-shaped internally for plausibility only).
- **D-14 (UNIFIED TIMELINE):** The personal career history (PERS-02) is a **single reverse-chronological timeline** mixing everything (matches + life events + transfers + milestones), grouped visually by season — a continuous BitLife-style career narrative. FlashList over `SqliteHistoryStore` + the life-event log.
- **D-15 (HIGHLIGHTS + SEASON-SUMMARY, DRILL-DOWN FOR MATCHES):** The timeline shows **highlights / notable matches** (debuts, hat-tricks, finals, milestones) **+ a per-season summary card**; the full match-by-match detail opens on **tapping a season** (drill-down). PERS-02's "every match summary" is satisfied via the drill-down; the top-level list stays light.
- **D-16 (JUMP-BY-SEASON):** Provide a **fast jump-by-season** affordance (season index/selector or sticky season headers) so reaching an early year in a long (incl. post-retirement) career doesn't require infinite scroll.

### Accessibility & performance bar (UI-02 / UI-03)
- **D-17 (LARGE-TEXT = OS SCALE):** Large-text mode **honors the OS font-scale setting** (`allowFontScaling`); layouts are designed to flex up to a cap without breaking. No separate in-app large-text toggle. Satisfies SC4 the standard way.
- **D-18 (PERF TARGET = EMULATOR PROXY, INTERIM):** The SC5 low-end-Android target is **a low-end emulator profile** (constrained CPU/RAM) for now; a **physical low-end Android (Galaxy A14 tier) is deferred** until the user buys one. **⚠ The user's plan to test on their iPhone (after Apple Developer enrollment) validates iOS and unblocks the deferred Phase-1 iOS build, but does NOT satisfy SC5** — SC5 is specifically about low-end *Android* thermal/IO behavior. **SC5 will therefore be only PARTIALLY verifiable (emulator proxy) until a real low-end Android device exists** — phase verification must flag this, mirroring the Phase-1 deferred-iOS-device pattern.

### Claude's Discretion (planner / researcher to resolve)
- **CD-01:** Android **hardware back-button** behavior within the tab shell — follow react-navigation conventions (back unwinds within-tab nav; at a tab root returns to Carrera; at Carrera root confirms exit) and ensure a **blocking interrupt (D-08) is NOT dismissable by back.**
- **CD-02:** **Cross-version save-compat testing policy (SC1).** Recommended direction: a **versioned golden-save corpus** that freezes a real save fixture per `schemaVersion` (v3 now, each future version added) and a CI test that loads ALL of them under the current build (migrate → validate → hydrate). Planner decides the depth, honoring the forward-only migration framework.
- **CD-03:** **Slot isolation scheme.** Each slot needs its own save + backup + SQLite history (namespaced) + RNG state, with **no cross-contamination** (correctness requirement). Deleting a slot purges all its data behind a **strong destructive confirmation** (use the Phase-3 D-27 tone). Planner decides the MMKV key scheme (`save.slotN.active` etc.) and the SQLite namespacing (slot-id column vs per-slot DB file), keeping the `SaveStore`/`HistoryStore` ports intact for Phase-7 cloud sync. Also: where the life-event log flushes to SQLite for unlimited scroll-back (PERS-02).
- **CD-04:** **Screen-reader labeling enforcement.** Recommended: bake `accessibilityLabel`/`accessibilityRole` into the primitives (`Button`/`IconButton`/`ListRow`/`Pill`) so every use demands a label, plus a CI/lint check that fails on an unlabeled interactive control. Labels resolve through `t()` (INFRA-03).
- **CD-05:** The exact **persistent-header value set** (which 4-5 of age/season, club, net €, reputation, form) that fits low-end width without crowding (D-06).
- **CD-06:** Exact **Equipo/Mundo sub-section layout** (D-05) and whether a live in-season top-scorers leaderboard requires new aggregation over the world state.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project plan & scope
- `.planning/ROADMAP.md` §"Phase 4: Persistence Hardening & BitLife UI Shell" — Goal, dependencies, the 5 success criteria, requirement list.
- `.planning/REQUIREMENTS.md` — Phase 4 owns **PERS-01, PERS-02, UI-01, UI-02, UI-03**. Per-requirement acceptance text lives here (note UI-01 "menu depth ≤ 3 from any common task"; UI-03 "representative low-end Android device defined during Phase 1").
- `.planning/PROJECT.md` — Core value, constraints (BitLife text+icons visual style, legal real-name blocker, low-end Android target, no predatory monetization), out-of-scope table.
- `.planning/STATE.md` — Current status + locked roadmap decisions; the deferred-items log (EAS iOS build, low-end device).

### Prior-phase context (decisions to honor, not re-derive)
- `.planning/phases/03-four-life-systems-thin-integrated-slice/03-CONTEXT.md` — The life systems + the event engine, the interrupt-modal + badge-queue pattern (D-06), the narrated cascade card (D-03), the D-27 mature/tasteful tone (reuse for destructive slot-delete confirmation), the minimal functional Life-tab that Phase 4 polishes.
- `.planning/phases/03-four-life-systems-thin-integrated-slice/03-UI-SPEC.md` — The Phase-3 UI design contract (4 type sizes / 2 weights / 8-pt spacing / 60-30-10; per-system glyph+Pill+Bar identity) that the polished shell extends.
- `.planning/phases/02-living-football-world-career-backbone/02-CONTEXT.md` — World clock anchored to a fixed base year (2025-26 start, relevant to the palmarés D-13), the stored continental/domestic cup brackets (Equipo/Mundo Copas), the awards engine + ~115 named stars (palmarés + star ranking), the SQLite history split.
- `.planning/phases/01-foundations-first-playable-career/01-CONTEXT.md` — Save resilience, the creation funnel (entry to a new slot), the low-end-device flag (CD-06 there → D-18 here).
- `.planning/phases/01-foundations-first-playable-career/01-LEARNINGS.md` — Landmines: static imports bundle regardless of runtime flags (INFRA-04 — applies to palmarés data D-13); unit tests can pass while the live app bypasses the tested path (verify the WIRED boot→slot-pick→hydrate→save path); gitignored content breaks clean checkouts.
- `.planning/phases/01-foundations-first-playable-career/01-PATTERNS.md` — Domain types inferred FROM the persistence Zod schema; build-time resolver redirect; goal-backward verification.

### Tech stack & architecture
- `CLAUDE.md` (root) — Stack guidance relevant here: **FlashList v2** for virtualized lists (PERS-02), **Reanimated 4** for polish (D-07), **MMKV (small/pointers) + SQLite (large/history)** split (PERS-01/02 — "persist the full career save to SQLite, MMKV for indexes and pointers"), **react-navigation 7**, i18next `t()` discipline, the low-end-Android performance imperative, and the "what NOT to use" list (no AsyncStorage for saves, no CodePush, etc.).
- `.planning/research/ARCHITECTURE.md` — Layered architecture, split-file save format, the persistence-as-source-of-truth pattern.
- `.planning/research/STACK.md` — Version pins (FlashList 2.x, Reanimated 4.x, react-native-mmkv 4.x, expo-sqlite 16.x).
- `.planning/research/PITFALLS.md` — Pitfall 5 (save brittleness → the cross-version golden corpus, CD-02), Pitfall 8 (RN/Expo bundle bloat + low-end Android perf → D-18, FlashList, native-driver animations), Pitfall 1 (real-name leakage → palmarés via dual-name, D-13).

### Existing code to extend (single source of truth = the Zod schema)
- `src/persistence/saveStore.ts` — the `SaveStore` port (keep minimal for Phase-7 cloud decorator); add slot-awareness here or above it (CD-03).
- `src/persistence/mmkvSaveStore.ts` — current single-save impl (`K_ACTIVE='save.active'`, `K_BACKUP='save.backup'`, backup rotation); slot-keying lands here (CD-03).
- `src/persistence/historyStore.ts` + `src/persistence/sqliteHistoryStore.ts` — the append-only closed-season history port + impl; the history view (PERS-02) reads from here; per-slot namespacing + the life-log flush land here (CD-03).
- `src/persistence/schema.ts` + `src/persistence/migrations/` — `SaveEnvelopeV3`, the discriminated-union forward-only migration framework; the golden-corpus compatibility tests target this (CD-02).
- `src/persistence/hydrate.ts` — the boot hydrate path that the slot-picker (D-11) reshapes.
- `src/ui/navigation.tsx` — the current flat native-stack to be restructured into the tab shell (D-01/D-02); `src/platform/navigationRef.ts` for imperative nav.
- `src/ui/primitives/` (`Card`/`ListRow`/`Pill`/`Bar`/`Button`/`IconButton`/`Screen`/`Text`) — the components the shell composes; a11y labels bake in here (CD-04), large-text flexes here (D-17).
- `src/ui/screens/` (`career/`, `life/`, `system/`, `character-creation/`) — existing screens that re-home under tabs (D-02).
- `src/ui/theme/` — theme tokens; light/dark + OS-follow lands here (D-10).
- `src/stores/careerStore.ts`, `src/stores/worldStore.ts`, `src/stores/uiStore.ts` — the interrupt/badge state (D-04/D-08), the world data feeding Equipo/Mundo (D-05) + palmarés (D-13).
- `src/i18n/locales/en/` — all shell strings + a11y labels are keys here (INFRA-03).
- `tools/realname-sweep/sweep.ts` — the CI sweep palmarés data (D-13) must pass.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`@shopify/flash-list`** (already in the stack) virtualizes the unlimited career-history timeline (PERS-02 / D-14/D-15) and the slot list — the SC2 smoothness bar depends on it.
- **`SaveStore` / `HistoryStore` minimal ports** — slot support layers cleanly above/within them without breaking the Phase-7 cloud-sync decorator contract.
- **`SqliteHistoryStore` data** (closed-season summaries, player matches, transfers) is the existing data source for the history timeline; the awards/champions it records feed the palmarés (D-13).
- **The four primitives + Button/IconButton/Screen/Text** + theme tokens + the Phase-3 UI-SPEC are sufficient to build the tab shell, feed, header, history, slots, and palmarés without inventing a new design language.
- **The interrupt-modal pattern** (transfer-inbox/call-up/life-event/contract/EOS) is the established blocking-decision surface (D-08) — reuse, don't reinvent.
- **react-navigation 7** is already a dependency — add a bottom-tab navigator wrapping the existing stacks (D-01/D-02).

### Established Patterns
- **Persistence is the single source of truth;** domain types are inferred FROM the Zod schema. Slot/history/migration changes start in `schema.ts` + the migration framework.
- **Build-time resolver redirect for real→fictional names (INFRA-04):** the palmarés (D-13) must route any real-shaped data through it; the CI sweep must stay green.
- **Goal-backward verification of the WIRED runtime path:** verify the live boot → slot-pick → hydrate → tick → save loop end-to-end (a green unit suite missed a bypassed save path in Phase 1).
- **MMKV (small/pointers) + SQLite (large/append-only history) split** — the slot index/pointers go to MMKV; per-career history + the flushed life-event log go to SQLite (CD-03).

### Integration Points
- **`mmkvSaveStore.ts` keys + `hydrate.ts` boot path** become slot-aware (D-11/D-12, CD-03).
- **`navigation.tsx`** restructures from a flat stack into the bottom-tab shell with per-tab stacks (D-01/D-02), the blocking modal layer (D-08), and the persistent header (D-06).
- **`SqliteHistoryStore` + the life-event log** feed the history timeline (D-14/D-15) and must be namespaced per slot (CD-03).
- **`worldStore` champions/awards** feed Equipo/Mundo (D-05) and the forward-filling palmarés (D-13).
- **The primitives** are the chokepoint for accessibility labels (CD-04) and OS-font-scale flexing (D-17).

</code_context>

<specifics>
## Specific Ideas

- **Hybrid shell: bottom tabs outside, BitLife feed inside the home tab (D-01)** — the user's chosen synthesis after asking for a recommendation; football-first structure via tabs, BitLife soul via the feed.
- **5 tabs incl. a dedicated Equipo/Mundo (D-02/D-05)** — the user explicitly wanted a football-world tab with tables, all leagues, top scorers (goleadores), national team, and a star/Ballon d'Or ranking, "organized in sub-sections so it doesn't get saturated."
- **Palmarés / roll-of-honour (D-13)** — the user wants a section showing yearly champions of leagues, Champions, Euros, World Cup, and Ballon d'Or, AND (deferred) the seasons before the 2025-26 start pre-loaded with real historical winners. Surfaced the legal constraint: real names can only ship as fictional in public builds.
- **Persistent BitLife-style status header (D-06)** and **theme follows the OS (D-10)** — user picks.
- **Perf via emulator now, iPhone later for iOS (D-18)** — the user will pay Apple Developer enrollment and test iOS on their own iPhone; flagged that this does not cover the low-end-Android SC5 bar.

</specifics>

<deferred>
## Deferred Ideas

- **Pre-2025-26 historical backfill of the palmarés** with real-shaped past winners (leagues/Champions/Euros/World Cup/Ballon d'Or), shown as fictional via dual-name in public builds — a content/data task; deferred to Phase 6 / backlog (D-13).
- **Physical low-end Android validation device (Galaxy A14 / Moto G tier)** + true weekly SC5 verification — deferred until the user buys hardware; Phase 4 uses an emulator proxy (D-18). (Same deferral family as the Phase-1 iOS-build / device items.)
- **A 4th "Estrellas" sub-section in Equipo/Mundo** (its own home for the star ranking + Ballon d'Or race) — considered, folded into Liga as rows to avoid crowding (D-05); could split out later.
- **In-app large-text toggle** (independent of the OS) — considered for D-17, cut in favor of honoring the OS font scale.
- **Global persistent AVANZAR button** — considered for D-03, cut in favor of the BitLife feed-only placement.
- **Unlimited save slots** — considered for D-12, capped at 3 for low-end memory.

### Reviewed Todos (not folded)
None — no pending todos matched this phase (`todo.match-phase` returned 0).

</deferred>

---

*Phase: 4-persistence-hardening-bitlife-ui-shell*
*Context gathered: 2026-05-21*
