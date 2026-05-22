---
phase: 05-spectator-drama-live-match-engine
slug: spectator-drama-live-match-engine
status: verified
threats_open: 0
asvs_level: 1
created: 2026-05-22
updated: 2026-05-22
---

# Phase 5 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Audit method: FORCE stance — every declared mitigation verified against the SHIPPED
> code on `main`, not against documentation or intent. CR-01/CR-02 (code review) were
> re-verified as fixed in the implementation.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| persisted history → app on read | The synthesized `PlayerLineV1` written to the `player_match` SQLite table is read back later and handed to the History UI | Player line (goals/assists/rating/minutes) — game-integrity data |
| build-time content → shipped bundle | Beat copy in `live.json` + club/player names could leak real names into the public build | Locale strings + entity ids |
| RNG determinism boundary | The new `liveMatch` sub-stream must not perturb the SC5-pinned aggregate outcome streams | Seed-derived pseudo-randomness |
| UI penalty input → domain resolution | The `{corner, power}` the player picks is an untrusted enum input crossing into `resolvePenalty` | Penalty choice (enum) |
| in-match input surface | Only the penalty path may be interactive (D-16); generalizing would break the design charter | UI input capability |
| harness import graph → Node runtime | The headless balance harness must not import SQLite/UI/stores or it crashes pure Node (Pitfall 5) | Module dependency graph |

---

## Threat Register

| Threat ID | Category | Component | Disposition | Mitigation | Status |
|-----------|----------|-----------|-------------|------------|--------|
| T-05-01 | Tampering | synthesized PlayerLineV1 on read | mitigate | **CLOSED (fix `a3d3953`):** the `player_match.line_json` read is now `PlayerLineV1.parse(JSON.parse(r.line_json))` (`sqliteHistoryStore.ts`), mirroring the season-summary (L184) and life-beat (L266) read-validation gates — a tampered/shape-broken row throws at the persistence trust boundary instead of flowing into the History UI. `closedSeasonFlush.test.ts` write→read round-trip green; `match.golden` byte-identical; full suite 621/621. | closed |
| T-05-02 | Information disclosure | live.json beat copy | mitigate | All strings are `t()` keys; names interpolated via `displayName(id)` in `BeatRow.tsx:85-88`, never raw ids; `npm run sweep:realnames` reports leak=0 | closed |
| T-05-03 | Tampering/Integrity | rng.liveMatch sub-stream | mitigate | `PHASE5_SUBSTREAMS=['liveMatch']` name-derived via `hashSeed(`${numericSeed}:liveMatch`)` (`rng/index.ts:89,174`), ZERO base draws (`baseState` stays 3); `match.golden.test.ts` snapshot byte-identical | closed |
| T-05-04 | Information disclosure | live.json opt-in/recap chrome | mitigate | All new chrome via `t()` keys; `displayName(id)` interpolation; `npm run sweep:realnames` leak=0 | closed |
| T-05-05 | Tampering/Integrity | advanceMatchday opt-in path | mitigate | `watchLiveLeagueMatch` (`advanceMatchday.ts:293-324`) builds the tie from the already-resolved `userMatch` scoreline — no second `resolveMatch`; passes `kind:'league'` + `needsShootout:false` (CR-02 fix); `watchLiveOptIn.test.ts` green; golden byte-identical | closed |
| T-05-06 | Integrity | live rating display | mitigate | `LiveRatingIndicator` takes `rating` as a prop and renders `rating.toFixed(1)` verbatim (`LiveRatingIndicator.tsx:74`); `LiveHeader.tsx:96` passes `timeline.line.rating` — no UI recomputation | closed |
| T-05-07 | Tampering | penalty {corner, power} input | mitigate | `PENALTY_CORNERS`(6)/`PENALTY_POWERS`(3) allow-list (`penalty.ts:24,26`); `validatePenaltyChoice` THROWS off-list at the `onTake` trust boundary (`ShootoutScreen.tsx:74`) AND `resolvePenalty` re-validates before the math (`penalty.ts:99-103`); `penalty.test.ts` V5 guard green (CR-01 wiring now threads the real choice) | closed |
| T-05-08 | Elevation of privilege (scope) | in-match input surface | mitigate | Type-level guard: only `LivePenaltyBeat` carries `needsInput:true` (`liveBeat.ts:87`); `DisplayBeat` = `Exclude<BeatKind,'player-penalty'>`; `BeatRow` `onChoice|choice=` grep = 0; `liveMatch.guard.test.tsx` asserts only player-penalty mounts a chooser (green) | closed |
| T-05-09 | Information disclosure | live.json penalty/shootout chrome | mitigate | All penalty/shootout chrome via `t()` keys; no real names; `npm run sweep:realnames` leak=0 | closed |
| T-05-10 | Integrity | shootout determinism | mitigate | NPC kicks from `rng.liveMatch`; player kick deterministic given recorded `{corner,power}` (`ShootoutScreen.tsx` re-resolves via carried `seed`); `shootout.test.ts` green; golden byte-identical | closed |
| T-05-11 | Integrity | SC5 distribution drift | mitigate | `assertLiveVsAggregateConsistency` (`invariants.ts`) 1k-match band-assert wired into `harness:long`; `liveVsAggregate.test.ts` proves consistent passes / skewed throws (6/6) | closed |
| T-05-12 | Denial of service (build) | harness import boundary | mitigate | `invariants.ts` forbidden-import grep = 0; `run.ts` only match is a documentation comment (no real `src/ui`/`src/stores`/`expo-sqlite` import) — boundary held | closed |
| T-05-SC | Tampering | npm/supply-chain | accept | No new packages this phase — `tech-stack.added: []` in all four 05-0x SUMMARYs; Package Legitimacy Audit N/A | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Open Threats (BLOCKER)

None — all threats closed.

### T-05-01 — RESOLVED (fix `a3d3953`)

The auditor's first pass flagged T-05-01 OPEN: the declared "Zod-validated (`PlayerLineV1`) on read" control was absent — `player_match.line_json` was read with a raw `JSON.parse` (`sqliteHistoryStore.ts:200`) while the sibling reads (season summary L184, life beat L266) validated. **Closed by fix `a3d3953`:** the read is now `PlayerLineV1.parse(JSON.parse(r.line_json))`, so a corrupted/tampered on-disk player line throws at the persistence trust boundary instead of reaching the History UI un-narrowed — implementing the control the register declared. Verified: `closedSeasonFlush.test.ts` write→read round-trip green (legitimate rows accepted), `match.golden` byte-identical, full suite 621/621, tsc 0, lint 0.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-05-SC | T-05-SC | Phase 5 added zero npm/native packages (`tech-stack.added: []` across all four plan SUMMARYs); no supply-chain surface changed. Standing acceptance for a phase with no dependency delta. | gsd-security-auditor | 2026-05-22 |

*Accepted risks do not resurface in future audit runs.*

> Note: T-05-01 is NOT accepted here — it is an OPEN mitigate threat. To accept it instead of fixing, add an explicit R-05-01 row with named sign-off and re-disposition the PLAN entry.

---

## Unregistered Flags

None. All four 05-0x SUMMARY `## Threat Flags` sections report "None — no new network/auth/file surface." No new attack surface appeared during implementation without a threat mapping.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-05-22 | 13 | 12 | 1 | gsd-security-auditor |
| 2026-05-22 | 13 | 13 | 0 | secure-phase (post-fix `a3d3953`) |

Verification commands run (read-only):
- `npm run sweep:realnames` → "OK: no real names in release bundle." (leak=0)
- `npx jest match.golden.test.ts liveMatch.guard.test.tsx penalty.test.ts` → 3 suites / 20 tests pass, 1 snapshot byte-identical
- `npx jest shootout.test.ts liveVsAggregate.test.ts watchLiveOptIn.test.ts` → 3 suites / 19 tests pass
- `grep -c "onChoice|choice=" src/ui/screens/live/BeatRow.tsx` → 0
- forbidden-import grep on `tools/balance-sim/{invariants,run}.ts` → 0 real imports (run.ts match is a doc comment)

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log (R-05-SC)
- [x] `threats_open: 0` confirmed — T-05-01 closed by fix `a3d3953`
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-05-22 — 13/13 threats closed (12 mitigations verified in shipped code + 1 accepted-risk supply-chain; T-05-01 mitigation added and verified).
