---
phase: 01
slug: foundations-first-playable-career
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-05-19
---

# Phase 01 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Authoritative source: `01-RESEARCH.md` §"Validation Architecture" (every Phase-1 requirement mapped to file + command, full Wave 0 gap list).

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Jest 29.x + @testing-library/react-native (per STACK.md) |
| **Config file** | `jest.config.js` (Wave 0 creates — does not exist yet, greenfield) |
| **Quick run command** | `pnpm test --bail` |
| **Full suite command** | `pnpm test` |
| **Estimated runtime** | ~30s for the Phase 1 unit + golden + harness slice |

---

## Sampling Rate

- **After every task commit:** Run `pnpm test --bail`
- **After every plan wave:** Run `pnpm test`
- **Before `/gsd:verify-work`:** Full suite must be green, real-name CI sweep must be green, headless harness scaffold must boot N years without crashing
- **Max feedback latency:** ~30s (Wave 0 establishes; if Jest startup balloons past 60s, fix with `--maxWorkers=50%`)

---

## Per-Task Verification Map

*Populated by the planner during plan-phase. Each task references this row by its `validation_ref` field.*

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | INFRA-01..INFRA-04, INFRA-06, WORLD-02, CAR-01, CAR-02 | — | — | unit / golden / integration / CI | TBD | ❌ W0 | ⬜ pending |

---

## Wave 0 Requirements

Greenfield phase: every test file is a Wave 0 gap. See `01-RESEARCH.md` §"Validation Architecture" for the exhaustive list. Summary:

- [ ] `jest.config.js` — TypeScript preset, RN testing-library setup
- [ ] `package.json` — `test`, `test:harness`, `test:golden`, `lint`, `lint:i18n` scripts
- [ ] `eas.json` — EAS Build profiles (development, preview, production) with Cloud Builder for iOS
- [ ] `.github/workflows/ci.yml` — PR pipeline: install → lint → lint:i18n → test → real-name sweep → EAS build (Android + iOS via Cloud Builder)
- [ ] `.github/workflows/harness.yml` — Headless multi-decade harness on push to main (boot, run N seasons, dump CSV)
- [ ] `tests/unit/save-schema.test.ts` — Zod envelope `{schemaVersion, checksum, payload}` validates / round-trips
- [ ] `tests/unit/save-migrations.test.ts` — Migration chain registry: noop v1 → v1 passes; missing migration rejects
- [ ] `tests/unit/rng-determinism.test.ts` — Two prando instances with same seed produce identical N-call streams
- [ ] `tests/golden/career-determinism.test.ts` — Two seeded careers, identical choices → byte-identical save (SC5)
- [ ] `tests/unit/character-creation.test.ts` — Linear funnel produces valid Player record (D-01..D-06)
- [ ] `tests/unit/match-engine.test.ts` — Poisson goal sampling: deterministic, attack-vs-defense + home/away modifier shape (CD-04)
- [ ] `tests/unit/end-of-season-delta.test.ts` — Delta hook consumes minutes + age curve; no NaN attributes (D-08)
- [ ] `tests/unit/savestore-interface.test.ts` — `SaveStore` decorator pattern: MMKV impl satisfies the interface (CD-07)
- [ ] `tests/unit/content-rename.test.ts` — Dev build resolves `realNames`; release build resolves `fictionalNames` (CD-08)
- [ ] `tests/unit/i18n-no-raw.test.ts` — ESLint rule catches inline JSX strings outside whitelist
- [ ] `tests/ci/real-name-sweep.test.ts` — Public bundle contains zero entries from `realNames.json` (INFRA-04)
- [ ] `tests/harness/multi-decade.test.ts` — Boot harness, run N seasons headless, assert: no NaN, monotonic season counter, every player has a contract (CD-05)
- [ ] `tests/fixtures/golden-career-v1.json` — Frozen save fixture for migration chain regression

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Sub-2-minute character creation flow (SC1) | INFRA-01, CAR-01 | Time-to-first-decision is a UX claim; automation can prove screens render and choices are recorded, but cannot prove "the player feels it's fast enough." | Cold launch → reach first decision screen with stopwatch on a Galaxy A14 5G (CD-06). Target ≤ 120s including reading time. Run before each release candidate. |

All other Phase 1 success criteria (SC2, SC3, SC4, SC5) have automated coverage above.

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references (greenfield — every row above is MISSING at start)
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
