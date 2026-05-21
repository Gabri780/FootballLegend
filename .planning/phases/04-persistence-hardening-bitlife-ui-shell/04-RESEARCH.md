# Phase 4: Persistence Hardening & BitLife UI Shell - Research

**Researched:** 2026-05-21
**Domain:** React Native (Expo SDK 55) UI shell architecture · multi-slot persistence · cross-version save compatibility · virtualized history at scale · low-end Android performance + accessibility
**Confidence:** HIGH (stack + seams verified against the live codebase and npm registry; a few low-confidence items flagged explicitly)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Shell & navigation (UI-01)**
- **D-01 (HYBRID SHELL):** Persistent bottom tab bar; the "Carrera" (home) tab IS a BitLife-style scrollable event feed with a prominent AVANZAR button.
- **D-02 (5 TABS):** Carrera / Vida / Equipo-Mundo / Historial / Ajustes. Existing sub-screens hang off their owning tab. **Flag:** verify 5 icons + labels fit a low-end Android width.
- **D-03 (AVANZAR PLACEMENT):** AVANZAR lives ONLY in the Carrera feed (pinned footer), never global.
- **D-04 (MIXED FEED):** Carrera feed = mixed reverse-chronological recent log (match results + news + life beats + narrated cascade cards). Big decisions still interrupt as blocking modals; minor life events now read in the feed.
- **D-05 (EQUIPO/MUNDO):** Three sub-sections — Liga (table + league selector + top scorers/assists + star/Ballon d'Or ranking rows), Copas (domestic + continental brackets), Selección (call-ups, qualifiers, tournament). **Flag:** a live in-season top-scorers leaderboard may need new aggregation.
- **D-06 (PERSISTENT HEADER):** Persistent status header atop the main tabs (age/season, club, net €, reputation). **Flag:** lock the exact 4-5 values (CD-05 — RESOLVED in UI-SPEC).
- **D-07 (SELECTIVE MICRO-ANIMATIONS):** Reanimated only for high-value gestures (€/reputation tick-ups, feed-entry, cascade toast slides), native driver, measured on the low-end target. Reverses the Phase-1 "no Reanimated" stance, tightly scoped.
- **D-08 (BLOCKING INTERRUPT LAYER):** Existing interrupt modals mount as a global blocking modal layer over any tab; must be resolved before navigating.
- **D-09 (VECTOR ICONS):** `@expo/vector-icons` (Ionicons/MaterialIcons) for tabs, categories, events. Chosen over emoji.
- **D-10 (THEME):** Both light and dark, defaulting to OS, with a manual override in Ajustes.

**Save-slot UX (PERS-01)**
- **D-11 (BOOT → SLOT PICKER):** On launch, show a slot picker (occupied slots + "New career"). Replaces direct single-save hydrate-on-boot.
- **D-12 (3 SLOTS, RICH CARD):** Maximum 3 save slots; each card rich (name, club + crest glyph, age/season, OVR, likely net €/reputation).

**Career history & palmarés (PERS-02)**
- **D-13 (PALMARÉS VIEW, FORWARD-FILLING):** Roll-of-honour under Equipo-Mundo; fills forward from 2025-26. Pre-2025-26 historical backfill DEFERRED. **Legal (INFRA-04):** any historical data ships through the dual-name layer — real names NEVER in a public build.
- **D-14 (UNIFIED TIMELINE):** Personal career history = single reverse-chronological timeline (matches + life events + transfers + milestones), grouped by season. FlashList over `SqliteHistoryStore` + life-event log.
- **D-15 (HIGHLIGHTS + SEASON-SUMMARY, DRILL-DOWN):** Timeline shows highlights + per-season summary card; full match-by-match opens on tapping a season.
- **D-16 (JUMP-BY-SEASON):** Fast jump-by-season affordance (season index/selector or sticky season headers).

**Accessibility & performance (UI-02 / UI-03)**
- **D-17 (LARGE-TEXT = OS SCALE):** Honor the OS font-scale (`allowFontScaling`); layouts flex up to a cap. No separate in-app toggle.
- **D-18 (PERF TARGET = EMULATOR PROXY, INTERIM):** SC5 target = a low-end emulator profile for now; physical low-end Android deferred. iPhone test validates iOS only, NOT SC5. **SC5 will be only PARTIALLY verifiable until a real low-end Android device exists.**

### Claude's Discretion
- **CD-01:** Android hardware back-button behavior within the tab shell (react-navigation conventions; a blocking interrupt NOT dismissable by back).
- **CD-02:** Cross-version save-compat testing policy (SC1) — versioned golden-save corpus + CI test loading ALL of them under the current build. Honor the forward-only migration framework.
- **CD-03:** Slot isolation scheme — each slot owns save + backup + SQLite history + RNG state, no cross-contamination. Delete purges all data behind a strong destructive confirmation. Keep `SaveStore`/`HistoryStore` ports intact for Phase-7 cloud sync. Also: where the life-event log flushes to SQLite for unlimited scroll-back.
- **CD-04:** Screen-reader labeling enforcement — bake `accessibilityLabel`/`accessibilityRole` into primitives; CI/lint check fails on unlabeled interactive controls. Labels through `t()`.
- **CD-05:** Exact persistent-header value set (RESOLVED in UI-SPEC: club crest+short name · age·season · net € · reputation; `form` dropped).
- **CD-06:** Equipo/Mundo sub-section layout + whether a live in-season top-scorers leaderboard needs new aggregation.

### Deferred Ideas (OUT OF SCOPE)
- Pre-2025-26 historical palmarés backfill (Phase 6 / backlog).
- Physical low-end Android device + true weekly SC5 verification.
- A 4th "Estrellas" sub-section in Equipo/Mundo.
- In-app large-text toggle independent of OS.
- Global persistent AVANZAR button.
- Unlimited save slots (capped at 3).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PERS-01 | Multiple save slots; each save survives app updates via the migration framework | Slot isolation scheme (§Slot Isolation), versioned golden-save corpus (§Cross-Version Compatibility). The `career_id` column ALREADY exists in SQLite + `careerId = rngSeed` — slot history is near-free. MMKV slot-keying + a slot-index pointer is the new work. |
| PERS-02 | Career history view renders a virtualized list of all past events/seasons/decisions for unlimited scroll-back | FlashList v2 over a paged `SqliteHistoryStore` read (§Virtualized History). Unified timeline = SQLite closed-season summaries + flushed life-event log; drill-down per season; sticky season headers / jump-by-season. |
| UI-01 | Entire UI is text + icons + menus (no avatars); menu depth ≤ 3 from any common task | Bottom-tab shell (§Tab Shell Architecture) guarantees ≤3-tap; existing primitives compose the shell; no new design language (UI-SPEC). |
| UI-02 | Accessibility: large-text mode + screen-reader labels on all interactive elements | Primitives are the a11y chokepoint (§Accessibility Enforcement); ESLint rule fails on unlabeled `Pressable`; OS font-scale flexing. |
| UI-03 | Runs smoothly on a representative low-end Android device | FlashList virtualization + memoized rows + paged SQLite + native-driver Reanimated (§Performance). **SC5 PARTIALLY verifiable** — emulator proxy only until a physical device exists (D-18). |
</phase_requirements>

---

## Summary

Phase 4 is a **UI-shell + persistence-hardening** phase: it wraps the already-built Phases 1–3 (career backbone, football world, four life systems) in a polished, durable, accessible BitLife shell. There are **no new game systems**. The dominant technical risks are (1) introducing six new UI dependencies onto an Expo SDK 55 / RN 0.83 New-Architecture-only baseline without breaking the build, (2) achieving true slot isolation across three independent persistence layers (MMKV save+backup, SQLite history, RNG state) without fattening the Phase-7-critical `SaveStore`/`HistoryStore` ports, and (3) holding a ≥50fps / ≤3s-cold-start bar on a low-end Android proxy for two virtualized lists (the Carrera feed and the unbounded history timeline).

The single most important discovery from reading the live code: **slot isolation is already 80% in place.** `SqliteHistoryStore` namespaces every row by a `career_id` column, and the live wiring sets `careerId = rngSeed` (a stable per-career id). So per-slot SQLite history needs **zero schema change** — it just needs the slot's distinct seed threaded through. The new work is on the MMKV side (currently hard-coded `save.active`/`save.backup` keys in a single instance) plus a small MMKV-resident **slot index** pointer, and a boot path that lands on a slot picker instead of hydrating a single save.

The second key finding: **all six recommended UI packages are NOT yet installed** despite CONTEXT.md and CLAUDE.md describing them as "in the stack" — they are in the *recommended* stack, not `package.json`. The UI-SPEC already flagged this. They are: `@react-navigation/bottom-tabs`, `@shopify/flash-list`, `react-native-reanimated` + `react-native-worklets`, `react-native-gesture-handler`, `@expo/vector-icons` (+ its peer `expo-font`). Versions and peer-dep compatibility against the existing pins are verified below. There is also a **blocking icon-library decision**: the codebase currently imports `lucide-react-native` in 2 primitives + ~13 screens; D-09 mandates `@expo/vector-icons`. The phase must end on ONE icon library.

**Primary recommendation:** Sequence the phase as **(Wave 0) install + verify the six deps and the theme-through-context refactor + the icon migration**, then **(Wave 1) the persistence slice** (slot index + MMKV slot-keying + slot picker + golden-save corpus), then **(Wave 2) the shell** (tab navigator + persistent header + blocking interrupt layer + back-button), then **(Wave 3) the data views** (Carrera feed + unified history timeline + palmarés + Equipo-Mundo), with accessibility enforcement and selective Reanimated baked in from Wave 0 forward, not retrofitted.

---

## Architectural Responsibility Map

This is a client-only single-player app (no server, no API tier — confirmed in CLAUDE.md "100% client-side, no server"). The relevant tiers are in-process layers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Tab shell, navigation, back-button | UI / navigation (`src/ui/navigation.tsx`) | — | Pure presentation + react-navigation; no domain logic. |
| Persistent header values | UI (reads `careerStore`) | Stores | Header is a view over already-computed store state (age/club/€/reputation); no new computation. |
| Carrera feed entries | UI (FlashList) | Stores (careerLog + life log + match history) | Feed is a memoized read of existing logs; no new aggregation. |
| Slot isolation (save + backup) | Persistence (`MmkvSaveStore`) | Stores (boot path) | MMKV keying is a persistence concern; the boot/slot-pick path orchestrates it. |
| Slot isolation (history) | Persistence (`SqliteHistoryStore`) | — | `career_id` column already exists; slot id = seed. No UI logic. |
| Slot isolation (RNG) | Persistence (save envelope `rngState`) | Domain (`Rng`) | RNG state is per-save-envelope, so it isolates automatically once the envelope is slot-keyed. |
| Cross-version migration + golden corpus | Persistence (`schema.ts` + `migrations/`) | Test infra (CI) | Forward-only migration framework owns this; golden corpus is a CI test fixture. |
| Unified history timeline read | Persistence (paged `HistoryStore`) | UI (FlashList) | SQLite paging is persistence; FlashList windowing is UI. |
| Palmarés data | Stores (`worldStore` champions/awards) → Persistence (`HistoryStore` summaries) | UI + dual-name resolver | Champions/awards already recorded by `worldStore`/season summaries; UI reads them through the build-time dual-name resolver (INFRA-04). |
| Live in-season scorers (CD-06) | Stores (aggregate over `world.matchHistory`) | UI | If wanted, a cheap per-tick/on-demand aggregation over already-stored player-league matches. NO new cross-league engine. |
| Accessibility labels | UI primitives (chokepoint) | i18n (`t()`) | Bake into `Button`/`IconButton`/`ListRow`/new compositions; labels are locale keys. |
| Theme (light/dark/OS) | UI theme (`ThemeContext`) | MMKV (device-global preference) | Theme is a UI concern; the override preference persists to MMKV (NOT the save envelope — device-global across slots). |
| Micro-animations | UI (Reanimated worklets, UI thread) | — | Native-driver only; never touches domain or persistence. |

---

## Standard Stack

> **All six packages below are recommended in CLAUDE.md/STACK.md but NOT yet in `package.json`.** They are the deps this phase must install. Versions verified against the npm registry on 2026-05-21; peer-dependency compatibility verified against the existing pins (`expo@~55.0.25`, `react-native@0.83.6`, `react@19.2.0`, `@react-navigation/native@^7.2.4`, `react-native-screens@~4.23.0`, `react-native-safe-area-context@~5.6.2`).

### Core

| Library | Version (registry latest 2026-05-21) | Purpose | Why Standard | Provenance |
|---------|---------|---------|--------------|-----------|
| `@react-navigation/bottom-tabs` | 7.16.1 | The hybrid bottom-tab shell (D-01/D-02) wrapping 5 per-tab native stacks | Same family as the already-installed `@react-navigation/native` 7.2.4 + `native-stack` 7.15.1; first-party. | `[ASSUMED]` package identity per CLAUDE.md; registry-confirmed 7.16.1; peer deps satisfied. slopcheck unavailable. |
| `@shopify/flash-list` | 2.3.1 | Virtualized lists: Carrera feed (D-04), unified history timeline (D-14, most perf-critical), slot list, league tables, palmarés | v2 is a JS-only ground-up rewrite **for the New Architecture (Fabric) — and is New-Architecture-ONLY**, which matches SDK 55 (legacy arch dropped). No `estimatedItemSize` needed in v2. | `[CITED: shopify.engineering/flashlist-v2]` New-Arch-only; registry-confirmed 2.3.1. |
| `react-native-reanimated` | 4.3.1 | Selective micro-animations (D-07): €/reputation tick-ups, feed-entry, cascade reveal, active-tab | v4 is New-Architecture-only; ships worklets as a separate package. Native/UI-thread animation is what keeps the ≥50fps bar. | `[CITED: swmansion.com reanimated 4]`; registry-confirmed; peer `react-native: 0.81-0.85` ✓ (have 0.83.6). |
| `react-native-worklets` | 0.8.3 | The worklets runtime Reanimated 4 requires as a separate dep | Reanimated 4.3.1 peer pins `react-native-worklets: 0.8.x` — 0.8.3 satisfies. | `[VERIFIED: npm registry peerDependencies]` Reanimated 4.3.1 requires worklets 0.8.x. |
| `@expo/vector-icons` | 15.1.1 | Vector icon set (D-09 — Ionicons/MaterialIcons) for tabs, categories, events, crest glyphs | Bundled-friendly with Expo; consistent cross-platform render, scales for large-text, labelable for the screen reader. Replaces `lucide-react-native`. | `[ASSUMED]` per D-09/CLAUDE.md; registry-confirmed 15.1.1. **Peer `expo-font >= 14.0.4` — NOT installed (see below).** |
| `react-native-gesture-handler` | 2.31.2 | Standard companion to Reanimated; sheet drags / long-press for slot-delete menu | Standard pairing; needed by react-navigation's gesture-driven transitions and any Reanimated gesture. | `[ASSUMED]` per CLAUDE.md; registry-confirmed 2.31.2. |

### Supporting (peer dependency — MUST also install)

| Library | Purpose | Why Required |
|---------|---------|--------------|
| `expo-font` (>= 14.0.4) | Peer dependency of `@expo/vector-icons` 15.1.1 | `@expo/vector-icons` peer-requires `expo-font >= 14.0.4`; it is currently absent from `package.json`. Install the SDK-55-aligned version (use `npx expo install expo-font` so Expo picks the SDK-pinned version). |

### Version pinning method (CRITICAL for Expo)

**Do not pin these by hand.** Use `npx expo install <pkg>` for every Expo-managed package so Expo SDK 55's bundled-version resolver picks the exact compatible version (it may differ from the npm `latest` if SDK 55 pins an older line). The registry-latest versions above are the upper bound to expect; `expo install` is the source of truth.

```bash
# Expo-aware install (lets SDK 55 pin compatible versions)
npx expo install @react-navigation/bottom-tabs @shopify/flash-list \
  react-native-reanimated react-native-worklets react-native-gesture-handler \
  @expo/vector-icons expo-font
```

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `@shopify/flash-list` v2 | `LegendList`, `FlatList` | CLAUDE.md mandates FlashList. FlatList would not hold the SC2 "smooth past hundreds of seasons" bar on low-end Android. Not in scope to re-decide. |
| `@expo/vector-icons` | Keep `lucide-react-native` | D-09 is a deliberate user decision (cross-platform consistency, large-text scaling, a11y). Keeping lucide would require formally amending D-09. Recommendation: **migrate** (UI-SPEC concurs). |
| `@react-navigation/bottom-tabs` | Expo Router tabs | Project already uses imperative `@react-navigation` + `navigationRef`; Expo Router would be a larger restructure with no benefit for a menu game. Stay with react-navigation (STACK.md). |

## Package Legitimacy Audit

> slopcheck could **not** be installed in this environment (`pip install slopcheck` failed; no `slopcheck` binary). Per the Package Legitimacy Gate's graceful-degradation rule, every package below is tagged `[ASSUMED]` and **the planner must gate each install behind a `checkpoint:human-verify` task** (or accept that all six are first-party packages from React Navigation / Shopify / Software Mansion / Expo, explicitly named in CLAUDE.md and STACK.md, and confirmed present on the npm registry at the stated versions). All are recommended by the project's own locked stack research, which is a strong non-registry authority signal.

| Package | Registry | Age | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-------------|-----------|-------------|
| `@react-navigation/bottom-tabs` | npm | mature (7.x line) | github.com/react-navigation/react-navigation | unavailable | `[ASSUMED]` — first-party, in CLAUDE.md; planner checkpoint |
| `@shopify/flash-list` | npm | mature | github.com/Shopify/flash-list | unavailable | `[ASSUMED]` — first-party, in CLAUDE.md; planner checkpoint |
| `react-native-reanimated` | npm | mature | github.com/software-mansion/react-native-reanimated | unavailable | `[ASSUMED]` — first-party, in CLAUDE.md; planner checkpoint |
| `react-native-worklets` | npm | newer (0.8.x) | github.com/software-mansion/react-native-worklets | unavailable | `[ASSUMED]` — Reanimated 4 peer dep; planner checkpoint |
| `react-native-gesture-handler` | npm | mature | github.com/software-mansion/react-native-gesture-handler | unavailable | `[ASSUMED]` — first-party, in CLAUDE.md; planner checkpoint |
| `@expo/vector-icons` | npm | mature | github.com/expo/vector-icons | unavailable | `[ASSUMED]` — first-party (Expo), in D-09; planner checkpoint |
| `expo-font` | npm | mature (Expo SDK) | github.com/expo/expo | unavailable | `[ASSUMED]` — Expo SDK peer of vector-icons; planner checkpoint |

**Packages removed due to slopcheck [SLOP] verdict:** none (slopcheck unavailable).
**Packages flagged as suspicious [SUS]:** none.

*Because slopcheck was unavailable, the planner SHOULD add a single `checkpoint:human-verify` gate before the Wave-0 install task confirming these seven package names against npmjs.com. They are all first-party ecosystem packages named in the project's locked stack.*

---

## Architecture Patterns

### System Architecture Diagram

```
                              ┌──────────────────────────────────────────┐
   App boot ───────────────►  │  hydrateFromSave is REPLACED by:          │
                              │  read slot index (MMKV) → SLOT PICKER     │
                              └──────────────┬───────────────────────────┘
                                             │ user picks slot N (or "New career")
                                             ▼
                              ┌──────────────────────────────────────────┐
                              │  hydrate(slot N): MmkvSaveStore(slotKey)   │
                              │  read → migrate → validate → careerStore   │
                              │  + set active SQLite careerId = slot seed  │
                              └──────────────┬───────────────────────────┘
                                             ▼
   ┌─────────────────────────────────────────────────────────────────────────┐
   │  BLOCKING INTERRUPT LAYER (D-08) — global overlay, consumes back (CD-01)  │
   │  (transfer-inbox / call-up / big life-event / contract / EOS gala)        │
   └───────────────────────────────────┬───────────────────────────────────────┘
                                        ▼
   ┌─────────────────────────────────────────────────────────────────────────┐
   │  PERSISTENT HEADER (D-06) — club · age·season · net € · reputation        │
   ├─────────────────────────────────────────────────────────────────────────┤
   │  BOTTOM TAB NAVIGATOR (D-01/D-02) — 5 per-tab native stacks               │
   │  ┌─────────┬────────┬──────────────┬───────────┬──────────┐              │
   │  │ Carrera │  Vida  │ Equipo-Mundo │ Historial │ Ajustes  │              │
   │  │ (feed + │ (P3    │ Liga/Copas/  │ (unified  │ (theme,  │              │
   │  │ AVANZAR)│ views) │ Selección +  │ timeline) │ slot mgr)│              │
   │  │         │        │ Palmarés)    │           │          │              │
   │  └────┬────┴────────┴──────┬───────┴─────┬─────┴──────────┘              │
   └───────┼───────────────────┼─────────────┼──────────────────────────────┘
           │ FlashList         │ reads        │ FlashList (paged)
           ▼                   ▼              ▼
   ┌───────────────┐   ┌───────────────┐  ┌─────────────────────────────────┐
   │ careerLog +   │   │ worldStore    │  │ SqliteHistoryStore (career_id=   │
   │ life log +    │   │ champions /   │  │ slot seed) — paged readSeason +  │
   │ matchHistory  │   │ awards →      │  │ listSeasons; life-log flush      │
   │ (careerStore) │   │ dual-name res.│  │ lands here (CD-03)               │
   └───────────────┘   └───────────────┘  └─────────────────────────────────┘
```

Data flow for the primary use case (boot → play → look back): boot reads the MMKV slot index, the player picks slot N, the matching save envelope is hydrated into `careerStore`, the tab shell mounts with the persistent header reading store state, AVANZAR drives `advanceMatchday` which appends to logs + (at season close) flushes to SQLite, and the History tab pages closed-season records back from SQLite into a FlashList.

### Recommended Project Structure (additive — extends existing tree)

```
src/ui/
├── navigation.tsx           # RESTRUCTURE: flat stack → bottom-tab shell + per-tab stacks
├── shell/                   # NEW — shell composition layouts (not new design tokens)
│   ├── AppTabBar.tsx        # custom tabBar render using IconButton/Text primitives
│   ├── PersistentHeader.tsx # D-06 / CD-05 four-value header
│   ├── InterruptLayer.tsx   # D-08 global blocking modal layer
│   └── BackHandler.tsx      # CD-01 hardware-back wiring
├── screens/
│   ├── career/              # existing — re-home matchday/eos/etc under Carrera tab
│   ├── carrera/             # NEW — FeedEntry, the Carrera feed FlashList
│   ├── world/               # NEW — Liga/Copas/Selección + Palmarés (Equipo-Mundo)
│   ├── history/             # NEW — unified timeline + season drill-down (PERS-02)
│   ├── slots/               # NEW — SlotCard + slot picker (boot entry, D-11/D-12)
│   ├── life/                # existing — re-home under Vida tab
│   └── system/              # existing settings/save-unreadable; theme override lands in settings
├── theme/
│   ├── tokens.ts            # REFACTOR: split into dark + light token sets
│   └── ThemeContext.tsx     # NEW — getTheme(scheme) + provider/hook (D-10)
└── primitives/              # a11y labels + role enforcement bake in here (CD-04)

src/persistence/
├── slotIndex.ts             # NEW — MMKV-resident slot directory (pointers/metadata)
├── mmkvSaveStore.ts         # MODIFY: parameterize keys by slot (save.slotN.active/.backup)
└── migrations/__fixtures__/ # NEW — golden-save corpus (one frozen fixture per schemaVersion)

tests/persistence/
└── crossVersionGolden.test.ts  # NEW — load every corpus fixture under the current build
```

### Pattern 1: Slot-keyed MMKV save store (CD-03, PERS-01)

**What:** Parameterize the currently-hardcoded keys (`save.active` / `save.backup`) by slot number, and add a small MMKV-resident slot index for the picker.

**When to use:** The boot path (`hydrate.ts` / slot picker) and every write path (`careerSaveWriter`).

**Recommended scheme (HIGH confidence — derived from the live code):**
- **MMKV save+backup:** keep ONE MMKV instance (`football-legend-save`) but key per slot: `save.slot{N}.active` + `save.slot{N}.backup`. The current store hard-codes `K_ACTIVE='save.active'` — make the slot a constructor/factory parameter: `new MmkvSaveStore(slotId)`. This keeps the `SaveStore` interface UNCHANGED (Phase-7 cloud decorator stays valid — it decorates a per-slot instance).
- **Slot index pointer:** a separate small MMKV key (e.g. `slots.index`) holding `{ slots: { [n]: { seed, playerNameKey/rawName, clubId, age, season, ovr, netWorth, reputation } }, lastActive: n }`. This is the slot-picker's data source — rich-card metadata (D-12) WITHOUT hydrating each full save (low-end memory, D-12 rationale). Update it on every `persistCareerNow`/season boundary.
- **SQLite history:** **NO schema change.** `SqliteHistoryStore` already keys every row by `career_id`, and the wiring already sets `careerId = rngSeed` (`careerStore.ts` L437). Each slot has a distinct seed → distinct `career_id` → automatic isolation. The "active careerId" is just the hydrated slot's seed; the store is a singleton over one DB file, partitioned by `career_id`. **Slot delete** must `DELETE FROM ... WHERE career_id = ?` across all three tables (a new `deleteCareer(careerId)` method on the `HistoryStore` port — the ONLY additive method needed, and it stays minimal/cloud-compatible).
- **RNG state:** isolates automatically — `rngState` lives inside each slot's save envelope payload (`schema.ts` `RngStateV1`). No separate handling.

```typescript
// Source: derived from src/persistence/mmkvSaveStore.ts (live code)
// Slot-keyed: keys become a function of slotId; instance is per-slot.
export class MmkvSaveStore implements SaveStore {
  constructor(private slotId: number) {}
  private kActive() { return `save.slot${this.slotId}.active`; }
  private kBackup() { return `save.slot${this.slotId}.backup`; }
  // read/write/rotateBackup/clear unchanged except they use kActive()/kBackup().
  // clear() removes ONLY this slot's keys → no cross-contamination.
}
```

**Anti-pattern:** Do NOT widen the `SaveStore`/`HistoryStore` interface with cloud or slot-orchestration logic. Slot selection is a CALLER concern (boot path / slot picker constructs the right per-slot store). `deleteCareer` on `HistoryStore` is the single allowed additive method.

### Pattern 2: Versioned golden-save corpus (CD-02, PERS-01 SC1)

**What:** A frozen real save fixture per `schemaVersion` (v1, v2, v3 today) committed under `migrations/__fixtures__/`, plus a CI test that loads EVERY fixture under the current build and asserts migrate → validate → hydrate succeeds.

**When to use:** A new CI test file; runs on every PR (this is exactly the "golden-test corpus passes on every PR" success criterion).

**How it composes with the existing framework (HIGH confidence — verified):** The forward-only `runMigrations` walker (`migrations/index.ts`) already chains v1→v2→v3 by matching `from === schemaVersion`. `hydrate.ts`'s `validateAndMigrate` already does parse→migrate→re-validate. The corpus test just feeds each frozen envelope through `hydrate(injectedStore)` and asserts `{ fresh: false }`. The project already has a `golden-career-v1.json` and re-froze v2/v3-shaped fixtures during Phases 1–2 — so v1 and v2 corpus entries likely already exist as test fixtures and only need to be collected into the corpus directory + a v3 fixture frozen now.

```typescript
// Source: derived from src/persistence/hydrate.ts + migrations/index.ts (live code)
// One frozen envelope per schemaVersion; assert all migrate+validate under CURRENT build.
import { hydrate } from '@/persistence/hydrate';
const corpus = [v1Envelope, v2Envelope, v3Envelope]; // frozen fixtures
for (const env of corpus) {
  it(`migrates v${env.schemaVersion} → CURRENT and hydrates`, async () => {
    const store = makeInMemoryStore(env);          // returns env as active
    const result = await hydrate(store);
    expect(result.fresh).toBe(false);              // migrate+validate+hydrate succeeded
  });
}
```

**Maintenance rule:** every future `schemaVersion` bump MUST add a frozen fixture at the OLD version to the corpus before merging. Document this beside `CURRENT_SCHEMA_VERSION` in `schema.ts`.

### Pattern 3: Bottom-tab shell wrapping per-tab native stacks (D-01/D-02, UI-01)

**What:** A `createBottomTabNavigator()` with 5 tabs, each tab's `component` being its own `createNativeStackNavigator()`. The current flat 23-route stack (`navigation.tsx`) re-homes its screens under their owning tab's stack.

**When to use:** The `navigation.tsx` restructure.

**Key APIs (CITED — react-navigation 7):**
- `tabBar={(props) => <AppTabBar {...props} />}` — a custom `tabBar` render so the bar uses our `IconButton`/`Text` primitives + theme (UI-SPEC requires NOT the default RN tab bar). 5 `flex:1` items, glyph 24 (accent if active else `textMuted`) over a `label` caption.
- `screenOptions={{ headerShown: false }}` — keep the existing convention; the `PersistentHeader` is a custom component above the tab navigator, not a navigator header.
- The blocking interrupt layer (D-08) and `PersistentHeader` (D-06) wrap the tab navigator at the root (sibling overlay), so they sit over ANY tab.

**Back-button behavior (CD-01) — react-navigation conventions:**
- Within-tab `goBack` unwinds that tab's stack.
- At a tab root, hardware back returns to the Carrera tab (set via `BackHandler` + the tab navigator's `backBehavior` / a custom handler — `backBehavior: 'history'` or `'initialRoute'` does NOT give "return to Carrera"; use an explicit `BackHandler.addEventListener` that checks the focused route).
- At the Carrera root, back confirms exit ("Leave the game? Your career is saved." → Stay / Leave).
- **A mounted blocking interrupt (D-08) consumes back and is NOT dismissable** — the global `BackHandler` returns `true` (handled, no-op) whenever an interrupt is active. This is the load-bearing CD-01 rule.

```typescript
// Source: react-navigation 7 docs pattern
const Tab = createBottomTabNavigator();
<Tab.Navigator tabBar={(p) => <AppTabBar {...p} />} screenOptions={{ headerShown: false }}>
  <Tab.Screen name="Carrera" component={CarreraStack} />
  <Tab.Screen name="Vida" component={VidaStack} />
  <Tab.Screen name="Mundo" component={MundoStack} />
  <Tab.Screen name="Historial" component={HistorialStack} />
  <Tab.Screen name="Ajustes" component={AjustesStack} />
</Tab.Navigator>
```

### Pattern 4: Paged FlashList over SQLite for the unified history timeline (D-14/D-15/D-16, PERS-02)

**What:** A single reverse-chronological FlashList whose data is loaded **per-season-group, on demand** (never the whole career into memory). Season-summary cards lead each group; sticky `SeasonGroupHeader`s; tapping a season opens a secondary FlashList of that season's match-by-match detail.

**When to use:** The History tab (most perf-critical screen, D-18 / SC2).

**Key practices (HIGH confidence — combines verified FlashList v2 behavior with the live `HistoryStore` API):**
- FlashList v2 needs **no `estimatedItemSize`** (verified — `[CITED: shopify.engineering/flashlist-v2]`). Keep rows visually uniform within a list (~64px timeline rows, ~96px slot cards) for scroll smoothness (UI-SPEC).
- Use `listSeasons(careerId)` (already on the port) for the season index → drives jump-by-season (D-16) and lazy group loading. Call `readSeason(careerId, season)` only for the season(s) currently in/near the viewport.
- The unified timeline mixes SQLite closed-season data with the **live life-event log**. CD-03 asks where the life log flushes for unlimited scroll-back. Recommendation: **at season close, flush the closed season's life beats into SQLite alongside the season summary** (extend `ClosedSeasonRecord` with an additive `lifeBeats: ...[]` array OR add a `life_beat` table keyed by `(career_id, season, beat)`). A new table is cleaner (append-only, parameterized, Zod-validated on read — same discipline as the existing tables) and keeps the summary schema stable. Either is additive and stays cloud-compatible.
- Memoize `SeasonSummaryCard` and every row as a pure component; no per-frame work in render (the Phase-1 LEARNINGS "flavorKey out of render path" discipline applies).

**Anti-pattern:** Loading the entire career history into a single array before rendering. Page it. Also: NO scroll-driven animation on this list (UI-SPEC motion budget) — it would threaten the ≥50fps bar.

### Pattern 5: Theme through context without changing primitive props (D-10)

**What:** The primitives currently import the static `colors` const from `tokens.ts` (verified in `IconButton.tsx`, `ListRow.tsx`). Phase 4 splits `tokens.ts` into `dark` + `light` color sets, adds `getTheme(scheme)` + a `ThemeContext`/`useTheme()` hook, and threads it through primitives **without changing any primitive's public props**.

**When to use:** The theme refactor (Wave 0 — it touches every primitive, so do it before building shell surfaces).

**How:** Replace `import { colors } from '@/ui/theme/tokens'` inside each primitive with `const { colors } = useTheme()`. The 60/30/10 split + role structure is preserved in both themes (UI-SPEC provides the exact light-theme values). The override (`system|light|dark`) persists to MMKV as a device-global UI preference — **NOT part of the SaveEnvelope** (it spans all slots).

**Anti-pattern:** Putting the theme preference in the save envelope (it is device-global, not per-career) or changing primitive prop signatures (would ripple through ~20 screens).

### Anti-Patterns to Avoid

- **Fattening `SaveStore`/`HistoryStore`:** slot orchestration is a caller concern. Only `deleteCareer(careerId)` is an allowed additive method.
- **Per-slot SQLite DB files:** unnecessary — `career_id` partitioning already works and a single DB file is simpler for the Phase-7 cloud decorator. (Per-slot files would be the alternative if cross-slot queries were ever needed; they aren't.)
- **Swipe-to-delete on a slot:** UI-SPEC forbids it (too easy to fire on a precious save). Use a dedicated destructive-confirmation step.
- **Raw entity IDs surfacing in palmarés:** the Phase-2 G1 lesson — every name routes through the dual-name resolver; missing dictionary entries fall back to raw IDs and leak. The CI sweep must stay green.
- **Animating during `Advance` resolution or on list-scroll:** UI-SPEC motion budget forbids both (jank risk on low-end).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| List virtualization | A custom windowed `ScrollView` | `@shopify/flash-list` v2 | Recycling, sticky headers, synchronous layout on the New Arch — impossible to match by hand at the ≥50fps low-end bar. |
| Tab navigation + back stack | A custom tab state machine | `@react-navigation/bottom-tabs` 7 | Deep-link, back-stack, focus, accessibility roles all handled; matches the installed nav family. |
| Native-thread animation | `Animated` on the JS thread / `setInterval` tick-ups | `react-native-reanimated` 4 worklets | JS-thread animation drops frames on low-end; worklets run on the UI thread (D-07 requirement). |
| Vector icon rendering | Bundling SVG files / emoji | `@expo/vector-icons` | Consistent cross-platform render, font-scale aware, labelable (D-09). |
| Cross-version migration | Ad-hoc `if (version < n)` branches | Existing forward-only `runMigrations` framework | Already built, golden-tested; the corpus extends it, doesn't replace it. |
| Slot history isolation | A new per-slot storage scheme | The existing `career_id` column + `careerId = rngSeed` | Already in place; reinventing risks cross-contamination bugs. |
| OS font-scale handling | A custom large-text multiplier | `allowFontScaling` (RN default) + `maxFontSizeMultiplier` on chrome | The standard, OS-integrated path (D-17). |

**Key insight:** Almost everything this phase needs is either a first-party RN/Expo library or an extension of a seam Phases 1–3 already built. The temptation to hand-roll comes from the deps not being installed yet — but they ARE the locked stack. The real engineering is in the *wiring* (slot keying, theme context threading, the back-button rules, paged SQLite reads), not in building primitives.

## Runtime State Inventory

> This phase is partly a **persistence-keying / restructure** phase (slot isolation touches stored data + the boot path). The rename/refactor inventory applies to the MMKV-key change and the icon-library migration.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | MMKV save keys `save.active` / `save.backup` (single-slot, in `mmkvSaveStore.ts`) hold an EXISTING career on any dev/test device. SQLite `football-legend-history.db` rows keyed by `career_id` (= rngSeed). | **Data migration:** decide whether an existing single-slot `save.active` save is auto-adopted into `slot1` on first boot of the new build (recommended — don't strip a tester's career). The SQLite rows already carry the right `career_id`, so they map automatically once that career is adopted into a slot. **Code edit:** key scheme change + slot-index seeding. |
| Live service config | None — fully offline single-player app (CLAUDE.md "no server"). No external service holds the renamed keys. | None — verified by the offline architecture. |
| OS-registered state | None — no OS task scheduler / background service registers these keys. | None. |
| Secrets/env vars | `EXPO_PUBLIC_USE_REAL_NAMES` (controls dual-name resolver) — UNCHANGED by this phase; palmarés (D-13) reads through the SAME resolver. No new env vars. | None — palmarés must respect the existing flag; CI sweep stays green. |
| Build artifacts / installed packages | `lucide-react-native` imported in `IconButton.tsx` + `ListRow.tsx` (the `LucideIcon` type) + ~13 screens (per UI-SPEC). After migrating to `@expo/vector-icons` (D-09), lucide must be removed and all callsites updated. New native modules (Reanimated/worklets/gesture-handler/flash-list) require a **new dev-client build** (`expo prebuild` + EAS) — they cannot run in the current build or Expo Go. | **Code edit:** icon migration across 2 primitives + ~13 screens, remove `lucide-react-native`. **Build:** new dev-client (native deps added) — same EAS dependency as Phases 1–2. |

**The canonical question — after every file is updated, what runtime state still has the old keys?** A tester's existing `save.active` MMKV blob on their device. Decision needed (recommendation: auto-adopt into slot 1 on first new-build boot rather than orphan it). SQLite needs nothing — it is already `career_id`-partitioned.

## Common Pitfalls

### Pitfall 1: New native modules silently fail in the current build / Expo Go
**What goes wrong:** Reanimated, worklets, gesture-handler, and FlashList's transitive native bits don't work until a fresh dev-client is built; FlashList v2 additionally **only runs on the New Architecture** and will error on old arch.
**Why it happens:** Native modules are compiled into the app binary; adding them to `package.json` is not enough.
**How to avoid:** SDK 55 forces the New Arch (good — FlashList v2 requirement is satisfied). After install, run `npx expo prebuild` + a new EAS/local dev-client build BEFORE testing. Treat the build as a phase gate (mirrors the Phase-1/2 EAS dependency). The Wave-0 install task must end on a successful dev-client build, not just a green `npm install`.
**Warning signs:** `requireNativeComponent` / "Reanimated worklets not found" / blank FlashList at runtime while jest passes.

### Pitfall 2: Reanimated 4 babel/worklets misconfiguration
**What goes wrong:** Animations no-op or crash because the worklets babel plugin isn't configured, or the worklets package version mismatches Reanimated's peer pin.
**Why it happens:** Reanimated 4 split worklets into a separate package (`react-native-worklets` 0.8.x) with its own babel plugin; the current `babel.config.js` only has `babel-preset-expo` + `module-resolver`.
**How to avoid:** Add the worklets babel plugin per the Reanimated 4 install docs (verify exact plugin name against current docs at install time — it changed between v3 and v4). Pin `react-native-worklets` to the version Reanimated 4.3.1 peer-requires (`0.8.x`). Use `npx expo install` so SDK 55 aligns versions.
**Warning signs:** "Reanimated 2/3/4 failed to create a worklet" runtime error; animations run on the JS thread (janky).

### Pitfall 3: Slot cross-contamination (CD-03 correctness requirement)
**What goes wrong:** Slot 2's save overwrites slot 1, or the History tab shows slot 1's seasons while slot 2 is active.
**Why it happens:** A hard-coded key path leaks (the current `K_ACTIVE` is a static class constant) or the active `careerId` isn't switched on slot change.
**How to avoid:** Make the slot id a constructor parameter (no static keys); set the active SQLite `careerId` = the hydrated slot's seed on every slot switch; write an integration test that boots slot A, advances, boots slot B, and asserts neither save nor history bleeds (goal-backward WIRED-path verification — the Phase-1 LEARNINGS lesson: a green unit suite missed a bypassed save path).
**Warning signs:** Two slots showing identical careers; a deleted slot's history reappearing.

### Pitfall 4: Real-name leakage through palmarés (INFRA-04, PITFALLS #1)
**What goes wrong:** Palmarés (D-13) surfaces a champion/Ballon d'Or winner by raw entity id or a real name, failing the CI sweep / leaking into a public build.
**Why it happens:** Missing dictionary entries fall back to raw ids (the Phase-2 G1 data omission), or a static import bundles real names regardless of the flag (Phase-1 `.hbc` leak).
**How to avoid:** Route every palmarés name through the build-time dual-name resolver; ensure dictionary coverage for all champion-eligible entities; run `sweep:realnames` as part of the phase gate. No raw ids in the UI.
**Warning signs:** `sweep:realnames` leak count > 0; an entity id like `club.eng.AST` rendered verbatim.

### Pitfall 5: History-list memory blowup on long careers (SC2)
**What goes wrong:** A 50-season career stalls or OOMs on low-end Android because the whole history is read into one array.
**Why it happens:** Eager `readSeason` for every season at mount instead of lazy/paged loading.
**How to avoid:** Use `listSeasons` for the index; lazy-load season groups near the viewport; FlashList windowing handles the rest. Memoize cards. (Verified the data already offloads to SQLite at season close — the `closedSeasonFlush` test proves the live save stays bounded across 30 seasons.)
**Warning signs:** Scroll jank that worsens with career age; rising memory in the profiler as you open the History tab.

### Pitfall 6: Tab captions / header overflow at large font scale (D-17 / D-02 flag)
**What goes wrong:** 5 tab captions or the 4 header values overflow / overlap at OS font scale > 1.0× on a 360dp low-end width.
**Why it happens:** Chrome text is unclamped and grows freely.
**How to avoid:** Clamp chrome-only text with `maxFontSizeMultiplier={1.5}` (UI-SPEC); keep English captions to single words; the header stacks to 2 lines rather than crowding. Test at 1.0×, 1.3×, 1.5× (UI-SPEC reflow rule). Body/event copy is NOT clamped.
**Warning signs:** Truncated/overlapping captions; horizontal scroll on the tab bar.

## Code Examples

### Accessibility-enforcing primitive (CD-04)
The two primitives already REQUIRE `accessibilityLabel` (verified — `IconButton.tsx` L11, `ListRow.tsx` L13 both make it a required prop and set `accessibilityRole="button"`). Phase 4 extends this discipline to new compositions and adds a lint gate.

```typescript
// Source: src/ui/primitives/IconButton.tsx (live code — already enforces label)
interface IconButtonProps {
  icon: LucideIcon;           // → becomes @expo/vector-icons glyph component after D-09 migration
  onPress: () => void;
  accessibilityLabel: string; // MANDATORY — required prop, no default
  variant?: 'neutral' | 'accent';
  size?: 20 | 24 | 32;
  disabled?: boolean;
}
// <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} ... />
```

**The CI/lint gate (CD-04):** add an ESLint rule (or the existing `react-native-a11y` plugin's `has-accessibility-props`) that fails on a `Pressable`/`Button` without an `accessibilityLabel`. The project already runs ESLint with `--max-warnings 0` and an i18n no-literal-string rule, so the gate slots into the existing `npm run lint`. Labels resolve through `t()` (INFRA-03) — they are locale keys.

### Live-so-far scorers aggregation (CD-06 — recommendation)
```typescript
// Source: derived from src/persistence/schema.ts WorldStateV2.matchHistory (live shape)
// Aggregate the player's league's already-stored player-relevant matches into a
// live-so-far top-scorers table. NO new cross-league engine.
// Other leagues show the last-completed-season Golden Boot (from season awards).
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| FlashList v1 (`estimatedItemSize` required, native deps) | FlashList v2 (JS-only, New-Arch-only, no estimates) | 2025 | Simpler API; matches SDK 55's New Arch. Don't use v1 examples. |
| Reanimated 3 (worklets bundled, old arch ok) | Reanimated 4 (worklets separate package, New-Arch-only) | 2025 | Must install `react-native-worklets` + configure its babel plugin. v3 tutorials are misleading. |
| react-navigation 6 tab APIs | react-navigation 7 | 2024–25 | API stable; the installed family is already 7.x — use 7 docs. |
| Single-save `save.active` | Slot-keyed `save.slot{N}.active` + slot index | This phase | Per-slot isolation; boot lands on a picker. |

**Deprecated/outdated:**
- `lucide-react-native` in this codebase — to be removed in favor of `@expo/vector-icons` (D-09).
- Any "no Reanimated" guidance from the Phase-1 UI-SPEC — reversed (tightly scoped) by D-07.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The six package NAMES are correct and legitimate | Standard Stack / Audit | slopcheck unavailable; mitigated by all being first-party packages named in CLAUDE.md. Planner adds a verify checkpoint. |
| A2 | `npx expo install` will pin SDK-55-compatible versions ≤ the registry-latest shown | Standard Stack | If SDK 55 pins an OLDER line, the registry-latest numbers here are upper bounds, not exact pins. Mitigated by using `expo install`. |
| A3 | An existing single-slot `save.active` save should be auto-adopted into slot 1 (vs orphaned) | Runtime State Inventory | If wrong, a tester loses an in-progress career on the new build. Low real risk (test careers), but the planner/user should confirm the adoption-vs-orphan choice. |
| A4 | The live-event log should flush to SQLite at season close (new `life_beat` table or additive `lifeBeats` on the record) for unlimited scroll-back | Pattern 4 (CD-03) | If the team prefers keeping life beats in the MMKV save indefinitely, the history timeline's life entries would be bounded by the live save's retention. The flush is the recommended path; the exact storage shape is a planner decision. |
| A5 | A live in-season top-scorers leaderboard for the player's league via cheap on-demand aggregation (no new cross-league engine); other leagues show last-completed Golden Boot | Architectural Map / CD-06 | If the user wants a full live cross-league scorer table, that IS new aggregation work — but it would contradict "no new systems." Recommendation stays the hybrid. |
| A6 | Reanimated 4's worklets babel plugin name/config (exact form) | Pitfall 2 | The plugin changed between v3 and v4; verify the exact name in the Reanimated 4 install docs at install time. |
| A7 | The existing v1/v2 golden fixtures can be collected into the cross-version corpus | Pattern 2 | If the frozen fixtures aren't directly reusable as full envelopes, the corpus needs fresh fixtures frozen at each version. Low risk — fixtures exist (`golden-career-v1.json` + re-frozen v2/v3). |

## Open Questions (RESOLVED)

1. **Auto-adopt the existing single-slot save into slot 1, or start clean?** (A3)
   - What we know: a tester's device has a `save.active` blob; SQLite is already `career_id`-partitioned.
   - What's unclear: whether to adopt it as slot 1 or require a fresh "New career."
   - Recommendation: auto-adopt into slot 1 on first new-build boot (don't orphan a career); flag for the user in discuss/plan.
   - RESOLVED: auto-adopt the legacy single-slot save into slot 1 on first new-build boot (see 04-03/T1).

2. **Where exactly do life beats persist for unlimited scroll-back?** (A4 / CD-03)
   - What we know: closed seasons flush to SQLite; life beats currently live in the MMKV save.
   - What's unclear: new `life_beat` table vs additive `lifeBeats` array on `ClosedSeasonRecord`.
   - Recommendation: a new append-only `life_beat` table (keeps the summary schema stable; same parameterized + Zod-on-read discipline). Planner decides.
   - RESOLVED: a new append-only `life_beat` SQLite table keyed by `(career_id, season)`, flushed at season close, Zod-on-read (see 04-03/T2).

3. **Does the existing season summary already record everything the palmarés view needs?** (D-13)
   - What we know: `ClosedSeasonSummary` has `championPerLeague` + `awards`; `worldStore` records continental/cup champions + Ballon d'Or.
   - What's unclear: whether Euros/World Cup/continental champions per season are queryable in one place for the palmarés FlashList, or scattered across `world.competitions` keys.
   - Recommendation: confirm during planning that the palmarés can read champions per season from `HistoryStore` summaries + `world.competitions`; if not, a thin read-model over existing data (no new game state).
   - RESOLVED: a thin palmarés read-model over `HistoryStore` summaries + `world.competitions` (no new game state) (see 04-07/T2).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node + npm | Install/build | ✓ | (project baseline) | — |
| Expo SDK 55 toolchain (`expo`, `expo-dev-client`) | Native dev-client build | ✓ | ~55.0.25 | — |
| EAS Build / local `expo run:android` | New dev-client with the 4 native deps | ✓ (provisioned in Phase 1) | — | local `expo run:android` on emulator |
| Low-end Android **physical** device | True SC5 (UI-03) thermal/IO verification | ✗ | — | **Low-end Android EMULATOR profile (D-18 interim proxy)** — partial verification only |
| `@react-navigation/bottom-tabs` etc. (6 new deps) | The entire shell + lists + motion | ✗ (not installed) | see Standard Stack | none — must install (Wave 0) |
| `expo-font` | `@expo/vector-icons` peer | ✗ (not installed) | SDK-55 pin | none — must install |
| slopcheck | Package legitimacy audit | ✗ | — | All deps tagged `[ASSUMED]`; planner adds verify checkpoint |

**Missing dependencies with no fallback (block execution until installed):**
- The 6 UI packages + `expo-font` — Wave-0 install + a fresh dev-client build is a hard prerequisite for Waves 2–3.

**Missing dependencies with fallback:**
- Physical low-end Android device → low-end emulator profile (D-18). **SC5 is PARTIALLY verifiable only** — phase verification MUST flag this (mirrors the Phase-1 deferred-iOS-device pattern).
- slopcheck → `[ASSUMED]` tags + planner verify checkpoint.

## Validation Architecture

> `workflow.nyquist_validation` is `true` in config.json — this section is included.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Jest 29.7 + `jest-expo` 55 + `@testing-library/react-native` 13 (verified in `package.json`) |
| Config file | `jest-expo` preset (no standalone jest config file beyond package.json; `testPathIgnorePatterns` excludes `.claude/worktrees/` per Phase-1 LEARNINGS) |
| Quick run command | `npx jest <path> -x` |
| Full suite command | `npm test` (currently 250 tests green) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PERS-01 | Cross-version golden corpus migrates v1/v2/v3 → CURRENT and hydrates | unit | `npx jest tests/persistence/crossVersionGolden.test.ts -x` | ❌ Wave 0/1 |
| PERS-01 | Slot isolation: boot slot A, advance, boot slot B — no save/history bleed | integration | `npx jest tests/integration/slotIsolation.test.ts -x` | ❌ Wave 1 |
| PERS-01 | Delete slot purges save+backup+SQLite rows for that career_id only | integration | `npx jest tests/persistence/slotDelete.test.ts -x` | ❌ Wave 1 |
| PERS-02 | History timeline reads paged closed-season records; `listSeasons`/`readSeason` round-trip | integration | extend `tests/persistence/closedSeasonFlush.test.ts` | ⚠️ partial (flush test exists) |
| PERS-02 | Life-beat flush to SQLite at season close | integration | `npx jest tests/persistence/lifeBeatFlush.test.ts -x` | ❌ Wave 1/3 |
| UI-01 | Tab shell renders 5 tabs; ≤3-tap reachability of common tasks | component | `npx jest tests/ui/tabShell.test.tsx -x` | ❌ Wave 2 |
| UI-01 | Blocking interrupt consumes back, not dismissable (CD-01) | component | `npx jest tests/ui/interruptBackButton.test.tsx -x` | ❌ Wave 2 |
| UI-02 | ESLint a11y rule fails on an unlabeled interactive control (CD-04) | lint | `npm run lint` (rule added) | ❌ Wave 0 |
| UI-02 | Composite controls expose ONE coherent a11y label | component | `npx jest tests/ui/a11yLabels.test.tsx -x` | ❌ Wave 2/3 |
| UI-03 | Memoized rows; SQLite reads paged (regression for non-eager load) | integration | `npx jest tests/persistence/historyPaging.test.ts -x` | ❌ Wave 3 |
| UI-03 (SC5) | Cold start ≤3s / ≥50fps / no major-event jank | **manual on emulator proxy** | manual (low-end emulator profile) | n/a — **PARTIAL, flag** |

### Sampling Rate
- **Per task commit:** `npx jest <touched-area> -x` + `npm run typecheck`
- **Per wave merge:** `npm test` + `npm run lint` + `npm run sweep:realnames` (palmarés leak gate)
- **Phase gate:** full suite green + sweep leak=0 + a successful dev-client build + the SC5 emulator-proxy manual pass (flagged PARTIAL until physical device).

### Wave 0 Gaps
- [ ] Install 6 UI deps + `expo-font` via `npx expo install`; configure Reanimated 4 worklets babel plugin; build a new dev-client.
- [ ] ESLint a11y rule (`react-native-a11y` `has-accessibility-props` or equivalent) wired into `npm run lint`.
- [ ] Icon-library migration (lucide → `@expo/vector-icons`) across 2 primitives + ~13 screens; remove `lucide-react-native`.
- [ ] Theme-through-context refactor scaffold (`ThemeContext`, `getTheme`, dark+light token split).
- [ ] `tests/persistence/crossVersionGolden.test.ts` — collect/freeze v1/v2/v3 corpus fixtures.

*(Existing infra covered: SQLite `career_id` partitioning, the forward-only migration framework, the closed-season flush, the `SaveStore`/`HistoryStore` ports — all already tested.)*

## Security Domain

> `security_enforcement` is not present in config.json; treated as enabled. This is a client-only offline app, so the attack surface is narrow (no network, no auth, no server). The relevant control is **on-disk data validation** (untrusted save files / SQLite rows crossing back into the app).

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No accounts/auth (single-player offline; cloud auth is Phase 7). |
| V3 Session Management | no | No sessions. |
| V4 Access Control | no | No multi-user. |
| V5 Input Validation | **yes** | Zod validation of every save read (existing `SaveEnvelope` discriminated union) AND every SQLite row read (existing `SummarySchema.parse` on read). New slot-index reads + life-beat rows MUST be Zod-validated on read too. User-typed player name already validated via `RawPlayerName`. |
| V6 Cryptography | partial | The save checksum (`computeChecksum` via `expo-crypto`) is an integrity check, not a security boundary. No new crypto. Do NOT hand-roll. |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Corrupt/tampered on-disk save | Tampering | Existing: Zod parse + checksum + D-16 backup-then-`SaveUnreadable` path. Slot keying must preserve this per-slot. |
| SQL injection into history queries | Tampering | Existing: ALL `SqliteHistoryStore` statements parameterized (verified — bind params, never interpolated). New `deleteCareer`/life-beat queries MUST follow the same rule. |
| Untrusted JSON columns crossing back into the app | Tampering | Existing: Zod-validate read rows before returning (verified `SummarySchema.parse`). Apply to any new table. |
| Real-name leakage into a public build | Information Disclosure | Dual-name build flag + CI sweep (INFRA-04); palmarés (D-13) is the new surface — route through the resolver. |

## Sources

### Primary (HIGH confidence)
- The live codebase (read this session): `src/persistence/{mmkvSaveStore,saveStore,sqliteHistoryStore,historyStore,schema,hydrate}.ts`, `src/persistence/migrations/index.ts`, `src/ui/navigation.tsx`, `src/ui/primitives/{IconButton,ListRow}.tsx`, `src/ui/theme/tokens.ts`, `src/stores/careerStore.ts`, `tests/persistence/closedSeasonFlush.test.ts`, `package.json`, `babel.config.js`, `.planning/config.json`.
- npm registry (`npm view`, 2026-05-21): exact versions + peerDependencies for all six packages + `expo-font` requirement.
- CLAUDE.md / STACK.md / 04-CONTEXT.md / 04-UI-SPEC.md / REQUIREMENTS.md / STATE.md (project authority).

### Secondary (MEDIUM confidence)
- `[CITED: shopify.engineering/flashlist-v2]` — FlashList v2 is New-Architecture-only, JS-only, no `estimatedItemSize`. Confirmed via WebSearch + Shopify docs (`shopify.github.io/flash-list`).
- `[CITED: swmansion.com]` — Reanimated 4 New-Arch-only + separate worklets package (CLAUDE.md citation + peer-dep confirmation).

### Tertiary (LOW confidence — flagged for validation)
- Exact Reanimated 4 worklets babel plugin configuration (A6) — verify against the Reanimated 4 install docs at install time.
- SDK-55 exact pinned versions for the six packages (A2) — defer to `npx expo install`.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions + peer deps verified against the registry; identity matches the locked stack (slopcheck unavailable → `[ASSUMED]` tags + planner checkpoint).
- Architecture / seams: HIGH — derived directly from reading the live persistence + nav + store code; slot isolation is largely pre-built (`career_id` + `careerId=rngSeed`).
- Cross-version corpus: HIGH — composes with the verified forward-only `runMigrations` + `validateAndMigrate`.
- Performance / SC5: MEDIUM — patterns are sound, but SC5 is only PARTIALLY verifiable on an emulator proxy (D-18); no physical low-end device.
- Pitfalls: HIGH for the persistence/build ones (code-grounded); MEDIUM for the Reanimated babel config (verify at install).

**Research date:** 2026-05-21
**Valid until:** 2026-06-20 (30 days — stable libraries; re-confirm `expo install` pins if SDK 55 patch-bumps).
