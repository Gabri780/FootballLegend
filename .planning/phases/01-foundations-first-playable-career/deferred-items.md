# Deferred Items — Phase 1

Out-of-scope discoveries logged during execution. NOT fixed in the discovering plan.

## From 01-05 (balance harness + SC5 golden)

### Two durable save paths are not connected (architectural — Phase 2 PERS)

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
