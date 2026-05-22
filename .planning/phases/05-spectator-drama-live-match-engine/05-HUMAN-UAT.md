---
phase: 5
slug: spectator-drama-live-match-engine
status: pending
created: 2026-05-22
items: 2
---

# Phase 5 — Human UAT Items

> Two success criteria require humans/hardware and cannot be verified automatically. The other 4/5 must-haves are programmatically verified (see `05-VERIFICATION.md`). These mirror the Phase-4 device-pending pattern (D-18).

## SC4 — Outside-playtest "exciting" bar (CAR-04 / ROADMAP SC4)

**Criterion:** At least 3 outside playtesters each rate ≥3 of 5 late-knockout live matches as "exciting".

**Why manual:** Subjective enjoyment — no automated proxy exists.

**How to run:**
1. Build a dev client and recruit ≥3 testers (not the developer).
2. Each tester plays into ≥5 late-KO live matches (continental R16+, or a WC/Euros/Copa KO with their nation).
3. Record each tester's per-match exciting / not-exciting rating.
4. PASS when ≥3 testers rate ≥3 of their 5 matches "exciting".

**Status:** ⬜ pending

## SC5 (perf half) — ≥50fps on physical low-end Android (ROADMAP SC5)

**Criterion:** The live match screen + penalty shootout run smoothly (≥50fps, no major-event jank) on the agreed low-end Android validation device (Galaxy A14 tier).

**Why manual:** Requires physical low-end hardware; deferred per D-18 (same family as the Phase-4 SC5 device-pending item and the Phase-1 deferred-device items). Emulator proxy is not a substitute for real thermal/IO behavior.

**How to run:** Profile the live screen (auto-paced beats + Reanimated header flash) and the shootout micro-mode on a Galaxy A14-tier device once hardware is available; confirm ≥50fps and no jank on goal/penalty beats.

**Status:** ⬜ pending (device-pending, D-18)

---

*The statistical half of SC5 (aggregate-vs-live distribution consistency over 1k matches) IS automated and passing via `npm run harness:long` (CD-07).*
