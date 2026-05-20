# Deferred Items — Phase 1

Out-of-scope discoveries logged during execution. NOT fixed in the discovering plan.

## From 01-05 (balance harness + SC5 golden)

### Two durable save paths are not connected (architectural — Phase 2 PERS) — RESOLVED 2026-05-20

> **RESOLVED (INFRA-01 gap-closure, 2026-05-20).** The two paths are now unified
> onto the single validated SaveEnvelope. `src/persistence/careerSaveWriter.ts`
> serializes the careerStore's committed slice → `MmkvSaveStore.write()`
> (`football-legend-save`) behind a ~1s debounce (D-13) with backup rotation
> before each durable write (D-14). `createCareer`, `advanceMatchday`,
> `renewContract`, and the App.tsx AppState-background hook now persist through
> `persistCareerNow`/`flushCareerSave` instead of the raw Zustand flush.
> Zustand-persist is `partialize`d to ONLY the in-funnel `playerDraft`, so
> `football-legend-zustand` is no longer a second silent copy of the durable
> career save. `App.tsx`'s `hydrateFromSave` → `rehydrateFromPayload` boot path
> and the D-16 corruption→backup→SaveUnreadable recovery now fire on the REAL
> boot path (previously dead code on-device). Proven by
> `tests/integration/livePersistenceWiring.test.ts` (live write → hydrateFromSave
> → identical careerStore incl rngState; corrupt active → live D-14 backup
> fallback). The latent NPC-shape strip the note below predicted IS real and is
> the accepted persisted contract: the user-player's `world.squads` copy validates
> as `NpcPlayerV1` (drops `weeklyWage`); the canonical Player lives in
> `payload.player` and is re-inserted on the next tick — the durable determinism
> slice round-trips byte-identically. The original deferred analysis is retained
> below for history.

While building the SC5 golden + save-round-trip tests, observed that the project
has TWO independent durable-save paths that are not wired together:

1. **`careerStore` Zustand `persist`** — writes the live career to its own MMKV
   instance via `mmkvZustandStorage`. This is the ONLY path the running app
   actually writes to (advanceMatchday → setWorldPersisted → flush). It does NOT
   validate against `SaveEnvelope` on rehydrate.
2. **`MmkvSaveStore` + `hydrate()`** — `App.tsx` boots via `hydrateFromSave()`
   which reads/validates a `SaveEnvelope` from the `football-legend-save` MMKV
   instance. But NOTHING in `src/` ever calls `MmkvSaveStore.write()` — only
   tests do. So the boot-time validated-load path reads a save the live app never
   produced.

Net effect: the Zod `SaveEnvelope` schema validation + D-16 backup/migrate path
(`hydrate.ts`) is currently exercised only by tests, not by the real save the
game writes. The golden test exposed that the persisted world (with the
user-player inserted into a squad) did not satisfy `NpcPlayerV1` until the
in-scope `clubId` fix — which means the live Zustand-persisted save, if ever fed
through `SaveEnvelope.parse`, would have been rejected pre-fix.

**Recommended Phase 2 work (PERS):** connect the two paths — have the careerStore
flush route through `MmkvSaveStore.write()` (or have `hydrateFromSave` read the
Zustand-persisted blob), so the validated/migrated/backup path actually guards
the save the game writes. This is the natural home for the WorldStateV1
`tableState`-deprecation + required-fields v1→v2 migration already flagged by
01-04a.

Not fixed in 01-05: out of scope (Plan 05 is harness + determinism tests, zero
`src/` behavior changes beyond the determinism-neutral squad-`clubId` stamp).
