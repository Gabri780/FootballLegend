# Walking Skeleton — FootballLegend

**Phase:** 1
**Generated:** 2026-05-19

## Capability Proven End-to-End

A user can launch the app, tap through a single character-creation screen (Origin: country picker), commit a `Player` draft to a Zod-validated MMKV save (envelope `{schemaVersion:1, checksum, payload}` with the no-op migration registered), close the app, relaunch it, and find the same draft restored — all atop the locked stack (Expo SDK 55 + RN 0.83 + Hermes + New Architecture + MMKV + Zod + prando + i18next), with one signed Android dev-client artifact built via EAS Cloud Builder from CI.

## Phase 1 Plan Structure (post-revision)

The Walking Skeleton is delivered across two plans (split for context-budget per the planning scope-sanity gate), with the rest of Phase 1 sequenced behind them:

| Plan | Wave | Scope | Requirements |
|---|---|---|---|
| 01-01a | 1 | Foundation trunk: scaffold + Zod save envelope/migrations/MMKV SaveStore + Zustand adapter + seeded RNG (with snapshot/fromSnapshot resume contract) + i18n + dual-name contentProvider + theme tokens | INFRA-01..04 |
| 01-01b | 2 | Walking Skeleton UI: primitives + Origin + SaveUnreadable + App.tsx boot path + eas.json + first dev-client APK | INFRA-03/04/06 |
| 01-02 | 3 | CI + EAS + real-name sweep workflows | INFRA-03/04/06 |
| 01-03a | 3 | Domain attribute math + generatePlayer + 18-club Eredivisie content + leagueProvider | CAR-01, WORLD-02, INFRA-04 |
| 01-03b | 4 | Character-creation funnel screens + createCareer command | CAR-01, INFRA-04 |
| 01-04a | 4 | Pure-domain match engine + EOS delta + NPC gen + WorldStateV1 expansion (tableState backward-compat) | WORLD-02, INFRA-02 |
| 01-04b | 5 | Season-loop UI + commands (RNG resume wired) + flavor corpus | CAR-02, WORLD-02 |
| 01-05 | 6 | Headless harness + SC5 golden + save-round-trip determinism test | INFRA-02, INFRA-06 |

The `SaveStore` interface, RNG named-stream taxonomy + snapshot/fromSnapshot resume contract, i18n namespace layout, ID-only content scheme, deterministic pure-domain tick contract, and Zod schema-versioned envelope remain the immutable contracts for the next six phases.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Expo SDK 55 managed workflow + prebuild | Locked by CONTEXT.md D-13..D-16 + STACK.md + CLAUDE.md. SDK 55 stable since Feb 2026, bundles RN 0.83 + React 19.2 + Hermes v1; Legacy Architecture permanently disabled. New Architecture mandatory. |
| Mobile runtime | React Native 0.83.x bundled with SDK 55 | Pinned by SDK 55. Do NOT upgrade RN independently. |
| Language | TypeScript 5.6 (conservative pin) | Required for Zod 4 inference. TS 6 deferred to Phase 2 evaluation. |
| In-memory state | Zustand 5 (`careerStore`, `worldStore`, `uiStore` — split slices) | One big career tree fits Zustand's hook-based model. `uiStore` is transient (NOT persisted). |
| Key-value persistence | react-native-mmkv 4.3 (+ react-native-nitro-modules peer) | 30× faster than AsyncStorage, JSI-based, New Arch only. Forces `expo-dev-client` from PR #1 (Expo Go cannot host native modules). |
| Save envelope | `{ schemaVersion:number, checksum:string, payload:unknown }` validated by Zod `discriminatedUnion('schemaVersion', [...])` | INFRA-01 enforcement. Forward-only migration chain with `001_initial_noop.ts` registered from day 1. |
| RNG | prando 6 with named streams (`rng.match`, `rng.world`, `rng.flavor`) derived from a single seed | INFRA-02 enforcement. `Math.random()` banned in `src/domain/` by `eslint-plugin-boundaries`. `flavor` is split from `match` so flavor-line variation does not affect SC5 byte-identical determinism. |
| Localization | i18next 26 + react-i18next 17 + expo-localization (system stack fonts only in Phase 1) | INFRA-03. Spanish-ready folder layout from PR #1. `eslint-plugin-i18next` `no-literal-string` in `jsx-text-only` mode fails the build on raw JSX text. |
| Content / naming | ID-only references everywhere; dual dictionary: `src/content/internal/realNames.json` (gitignored, dev-only) and `src/content/public/fictionalNames.json` (always shipped). `EXPO_PUBLIC_USE_REAL_NAMES` build flag selects which loads. | INFRA-04 enforcement. PES-style "city initials + kit color" convention (CD-08 resolution). CI sweep against the release bundle is the empirical guarantee. |
| Navigation | @react-navigation/native 7 + native-stack | Phase-1 screen graph is tiny (~14 surfaces, all stack-pushed). Expo Router considered and deferred — file-system routing is over-engineered for the linear funnel + career hub. |
| Single Phase-1 league | Eredivisie (NL1 — 18 clubs, 34-match double round-robin, single table, single domestic cup at lowest fidelity) | CD-01 resolution. Simplest "top European" calendar shape; Phase 2 generalizes to all 5 top leagues (WORLD-01). |
| Attribute model | FIFA-canonical 6 faces (PAC/SHO/PAS/DRI/DEF/PHY) over 28 sub-stats; OVR = position-weighted face average clamped [1,99] | D-05 + CD-02 + CD-03 resolutions. UI: front-of-card 6-bar layout, drill-down navigation push to per-face sub-stat screens (NOT modal). Position face-weights and Poisson match constants flagged as harness-tunable. |
| Match resolver (Phase 1 fidelity) | One-shot Poisson goal sampling per fixture, attack-vs-defense aggregates + home-advantage modifier, consumes `rng.match` | CD-04 resolution. Constants `HOME_ADVANTAGE_GOALS=0.3`, `BASELINE_XG=1.3`, `DIFF_SCALE=30` are starter values; tuned via headless harness CSV until top club lands at 70–80 pts / bottom 20–30 pts over 34 fixtures. |
| Deployment target | EAS Build (Cloud Builder covers iOS — no Mac needed) + EAS Submit gated to tagged releases only. PR builds use `preview` profile, internal distribution. | INFRA-06. EAS free tier (15 builds/platform/month) flagged as a risk in `.planning/phases/01-.../01-RESEARCH.md` Open Question 2 — Phase-1 plan mitigates with `--platform android` on every PR by default. |
| Validation device | Samsung Galaxy A14 5G (MediaTek Dimensity 700, 60Hz, ~$199) primary; Moto G Play 2024 secondary | CD-06 resolution. iOS device validation deferred to Phase 4 (UI-03); iOS Simulator + signed `.ipa` artifact is sufficient for Phase-1 INFRA-06. |
| Directory layout | `src/{domain,stores,persistence,content,i18n,ui,platform}` + `tools/{balance-sim,realname-sweep}` + `tests/` mirroring `src/` + `.github/workflows/` | RESEARCH.md §"Recommended Project Structure". `src/domain/` is PURE — `eslint-plugin-boundaries` blocks imports of `react`, `react-native`, `react-native-mmkv`, `@sentry/*` from `src/domain/`. |
| Test runner | Jest 30 + `jest-expo` preset + @testing-library/react-native 13 + property-based testing via fast-check 4 (optional) | Wave 0 of every plan creates the test files first per VALIDATION.md (greenfield — every test is a gap). Golden tests are the SC5 enforcement. |

## Stack Touched in Phase 1

- [x] Project scaffold (Expo SDK 55 + TS template, ESLint with boundaries + i18next rules, Jest + jest-expo, Babel preset-expo)
- [x] Routing — `@react-navigation/native-stack` with the 5-screen character-creation funnel + career-loop screens (matchday → EOS → contract-renewal) + system screens (save-unreadable, settings)
- [x] Database — MMKV-backed `MmkvSaveStore` implementing the `SaveStore` interface, write + read + readBackup + writeBackup + rotateBackup + clear; SQLite explicitly deferred to Phase 2+ per D-15
- [x] UI — character-creation funnel screens consuming i18n keys, FIFA 6-bar player card, matchday tap → week summary card with flavor line, end-of-season summary card, contract renewal modal — all text + icons only (no avatars, no 2D/3D characters) per CLAUDE.md
- [x] Deployment — EAS Build profiles (development with dev-client, preview internal-distribution APK + IPA, production app-bundle + IPA) + GitHub Actions `build.yml` running `eas build --profile preview --platform all --non-interactive --no-wait` on every PR + `ci.yml` running lint + typecheck + jest + real-name sweep + harness smoke

## Out of Scope (Deferred to Later Slices)

The following are explicitly excluded from the Walking Skeleton — re-litigating them in any later phase requires a roadmap change, not a quiet "we should also do this in Phase 1" decision:

- **expo-sqlite** — Phase 2+ when career history outgrows MMKV's comfortable range (D-15 lock)
- **@shopify/flash-list** — Phase 4 virtualized career history (PERS-02)
- **react-native-reanimated, react-native-gesture-handler, react-native-worklets** — Phase 4 UI shell polish; Phase 1 ships zero motion beyond `@react-navigation/native-stack` defaults
- **react-native-google-mobile-ads (AdMob)** — Phase 7 (MONEY-01, MONEY-03)
- **react-native-purchases (RevenueCat)** — Phase 7 (MONEY-02)
- **@sentry/react-native** — Phase 7 (PLAT-02); Phase 1 D-16 load-failure path logs locally only
- **@react-native-firebase/* (Remote Config + Crashlytics)** — Phase 7 (PLAT-02)
- **posthog-react-native** — Phase 7 (PLAT-02)
- **expo-router** — Phase 4 if file-system routing becomes useful for the BitLife shell; react-navigation 7 is the Phase 1+2+3 router
- **Transfer market, contracts beyond a single end-of-season renewal, agents, release clauses** — Phase 2 (CAR-06..CAR-09)
- **National teams, World Cup, Euros, Copa América** — Phase 2 (WORLD-03)
- **WorldSim full invariants** (Ballon d'Or rotation, top-league avg age in [24,30], league strength ordering, no implausible minnow wins) — Phase 2 (INFRA-05); Phase 1 ships only the three CD-05 smoke invariants
- **Four life systems (relationships, money, image, health) + EventEngine + condition DSL** — Phase 3 (LIFE-* + CONTENT-01)
- **Multi-slot save UI, virtualized history, accessibility audit, low-end Android weekly device run** — Phase 4 (PERS-01, PERS-02, UI-01..UI-03)
- **Live match-by-match dramatization, penalty shootouts, persistent scoreline header** — Phase 5 (CAR-03..CAR-05)
- **Post-retirement life, coaching, ≥800-event corpus** — Phase 6 (POST-01, POST-02, CONTENT-02)
- **GDPR/ATT consent, cloud save (iCloud/Play Games Services), store metadata, real-name pre-submission audit, sensitive-content review, soft launch** — Phase 7 (PLAT-01..PLAT-05, MONEY-01..MONEY-03)
- **Mid-season injury cards, training intensity selector, birth-city/family-tier on origin** — explicitly cut from Phase 1 per CONTEXT.md `<deferred>`. These hooks return in Phase 3 (life systems) or Phase 4 (UI shell).
- **Random/point-buy character creation, Football-Manager-style 50-attribute schema, more than one rotating backup** — anti-pattern alternatives considered and rejected in CONTEXT.md `<deferred>`.
- **i18next-icu (ICU MessageFormat for plurals/genders)** — Phase 3+ when life-event copy needs it; Phase 1 has no plural-sensitive strings.

## Subsequent Slice Plan

Every later phase adds one vertical slice on top of this skeleton **without altering any architectural decision above**. The contract:

- **Phase 2 — Living Football World & Career Backbone:** Adds transfer market + contracts + agents + national teams + 4 more leagues (full WORLD-01) + 28 more matchdays in some leagues (Premier League / Ligue 1 etc.) + full WorldSim invariants tightened in CI. Persistence layer **must** absorb this without touching `SaveStore` interface — the decorator pattern (CD-07) is the seam. Save schema goes v1 → v2 here; the first real migration replaces the no-op.
- **Phase 3 — Four Life Systems (Thin Integrated Slice):** Adds EventEngine + condition DSL + 4 life systems (relationships/money/image/health) at ~20% depth + ≥150 starter events authored as Zod-validated JSON. **i18next-icu** lands here for plural sensitivity in life copy. The `flavor` RNG stream extends to life-event flavor selection.
- **Phase 4 — Persistence Hardening & BitLife UI Shell:** Adds multi-slot save UI (PERS-01) + `@shopify/flash-list`-virtualized career history (PERS-02) + accessibility (UI-02) + low-end Android weekly device validation formalized (UI-03 against the CD-06 device acquired in Phase 1) + `react-native-reanimated` for menu polish. SQLite split (per CLAUDE.md MMKV caveat) lands here if MMKV size has grown past comfort range.
- **Phase 5 — Spectator Drama (Live Match Engine):** Adds the dramatized 8–15 beat presentation for CL R16+ / WC KO / Euros KO matches + penalty shootouts. The aggregate Phase-1 match resolver remains as the fast path for non-live fixtures; the live mode shares the same attribute-weight tables for statistical consistency.
- **Phase 6 — Endgame, Coaching & Content Depth:** Adds post-retirement life loop + lightweight coaching path + final summary screen + the ≥800-event corpus.
- **Phase 7 — Monetization, Platform Integration & Submission Readiness:** Adds AdMob interstitials + rewarded ads (charter-bounded) + RevenueCat premium + GDPR/ATT consent order + Sentry/PostHog/Firebase Remote Config + iCloud/Play Games Services cloud save via the **decorator pattern over Phase 1's `SaveStore` interface** + rename-pass CI verification + store metadata + soft launch.

The skeleton's `SaveStore` interface, RNG named-stream taxonomy, i18n namespace layout, ID-only content scheme, deterministic pure-domain tick contract, and Zod schema-versioned envelope are **immutable contracts** for the next six phases. Any later phase that proposes modifying one of these without an explicit migration plan is reverting Phase-1 infrastructure work, which CLAUDE.md and PITFALLS.md both flag as 10× more expensive than getting it right here.
