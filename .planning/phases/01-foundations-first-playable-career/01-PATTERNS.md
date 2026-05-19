# Phase 01: Foundations & First Playable Career — Pattern Map

**Mapped:** 2026-05-19
**Files analyzed:** 64 (including config, source, tests, content, CI workflows, locale resources)
**Analogs found (internal codebase):** 0 / 64 — **greenfield project**, codebase root contains only `.planning/`, `.claude/`, `.git/`, `CLAUDE.md`
**External canonical analogs used:** 12 (RESEARCH.md §Architecture Patterns + §Code Examples; library docs for MMKV, Zustand, Zod, react-navigation, i18next, prando, EAS, react-i18next, eslint-plugin-i18next, expo-localization, jest-expo)

**Important:** Because no internal analog exists for any file, every "Analog" reference below points to either:
- An RESEARCH.md section + line range (the canonical pattern the executor must copy verbatim or near-verbatim).
- An external library doc / reference URL (when RESEARCH.md only summarizes the shape).

The executor's job is to translate these canonical patterns into the file paths listed below — not to invent new patterns.

---

## File Classification

### Config & Bootstrap (Genesis files — no internal analog possible)

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `package.json` | config | static | `npx create-expo-app --template blank-typescript@sdk-55` output | external-template |
| `app.json` | config | static | Expo SDK 55 default `app.json` + MMKV/dev-client plugins | external-template |
| `eas.json` | config | static | RESEARCH.md §"Code Examples → EAS Build profile" (L1141-1158) | canonical |
| `tsconfig.json` | config | static | Expo SDK 55 TS template default (extends `expo/tsconfig.base`) | external-template |
| `babel.config.js` | config | static | Expo SDK 55 TS template default (`babel-preset-expo`) | external-template |
| `jest.config.js` | config | static | `jest-expo` preset (RESEARCH.md §"Validation Architecture" L1336-1343) | canonical |
| `.eslintrc.js` | config | static | RESEARCH.md §"Pattern 7" L737-762 (boundaries + i18next rules) | canonical |
| `.gitignore` | config | static | Expo SDK 55 template default + `src/content/internal/realNames.json` line | external-template |
| `tests/setup.ts` | test-config | static | Jest setup for `jest-expo` (mock MMKV in node env) | external-template |
| `App.tsx` | entry | startup-routing | RESEARCH.md §"Pattern 1" L484-503 | canonical |

### Domain Core (Pure TypeScript, zero RN imports — boundaries lint enforced)

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `src/domain/rng/index.ts` | utility | transform | RESEARCH.md §"Code Examples → Seeded RNG + named streams" L1093-1113 | canonical |
| `src/domain/time/calendar.ts` | service | transform | RESEARCH.md §"Pattern 2" L513-528 + WORLD-02 fixture math | canonical-shape |
| `src/domain/time/tickMatchday.ts` | service | transform | RESEARCH.md §"Pattern 2" L513-528 | canonical |
| `src/domain/time/tickSeason.ts` | service | transform | RESEARCH.md §"Pattern 8" harness usage L779-786 | canonical-shape |
| `src/domain/match/oneShotResolver.ts` | service | transform | RESEARCH.md §"CD-04" L918-954 | canonical |
| `src/domain/match/poisson.ts` | utility | transform | RESEARCH.md §"CD-04" L948-953 (Knuth's algorithm) | canonical |
| `src/domain/entities/index.ts` | model | static | Zod-inferred types from `src/persistence/schema.ts` | derived |
| `src/domain/attributes/schema.ts` | model | static | RESEARCH.md §"CD-02 + CD-03" L863-871 (28 sub-stats) | canonical |
| `src/domain/attributes/ovr.ts` | utility | transform | RESEARCH.md §"CD-02 + CD-03" L874-900 | canonical |
| `src/domain/creation/specialty.ts` | service | transform | RESEARCH.md §"CD-02 + CD-03" L902-910 (specialty boost table) | canonical |
| `src/domain/creation/generatePlayer.ts` | service | transform | D-06 + RESEARCH.md L31, L34 (position-weighted bands) | canonical-shape |
| `src/domain/npcs/generateClubSquad.ts` | service | transform | D-07 + RESEARCH.md L32 (tier-banded deterministic) | canonical-shape |
| `src/domain/progression/endOfSeasonDelta.ts` | service | transform | D-08 (minutes + age curve) | canonical-shape |
| `src/domain/world/init.ts` | service | transform | RESEARCH.md §"Pattern 8" L778 (`createWorld({leagueId,rng})`) | canonical |

### State Layer (Zustand stores + commands)

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `src/stores/careerStore.ts` | store | event-driven | Zustand 5 docs + RESEARCH.md L319-323 slice split | canonical-shape |
| `src/stores/worldStore.ts` | store | event-driven | Zustand 5 docs + RESEARCH.md L319-323 | canonical-shape |
| `src/stores/uiStore.ts` | store | event-driven | Zustand 5 docs (transient, NOT persisted) | external |
| `src/stores/commands/index.ts` | service | event-driven | RESEARCH.md L298-302 CommandBus | canonical-shape |
| `src/stores/persistence.ts` | adapter | request-response | RESEARCH.md §"Code Examples → Zustand persist with MMKV" L1121-1132 | canonical |
| `src/stores/selectors/index.ts` | utility | transform | Zustand 5 selector-subscription docs | external |

### Persistence Layer (SaveStore interface + MMKV impl)

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `src/persistence/saveStore.ts` | interface | request-response | RESEARCH.md §"Pattern 6" L659-667 | canonical |
| `src/persistence/mmkvSaveStore.ts` | adapter | request-response | RESEARCH.md §"Pattern 6" L669-688 | canonical |
| `src/persistence/schema.ts` | model | static | RESEARCH.md §"Pattern 3" L538-577 | canonical |
| `src/persistence/checksum.ts` | utility | transform | RESEARCH.md L1417 (SHA-256 via `expo-crypto`) | external |
| `src/persistence/migrations/index.ts` | service | transform | RESEARCH.md §"Pattern 3" L581-597 | canonical |
| `src/persistence/migrations/001_initial_noop.ts` | migration | transform | RESEARCH.md L425 (no-op satisfies INFRA-01) | canonical-shape |
| `src/persistence/hydrate.ts` | service | request-response | RESEARCH.md §"Pattern 1" L483-503 (boot path) | canonical-shape |

### Content Layer (Dual-name dictionaries + provider)

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `src/content/contentProvider.ts` | service | static | RESEARCH.md §"Pattern 4" L604-615 | canonical |
| `src/content/internal/realNames.json` | data | static | RESEARCH.md §"CD-08" L1004-1011 (dev-only, gitignored) | canonical-shape |
| `src/content/internal/leagues/eredivisie.real.json` | data | static | Phase-1 18-club Eredivisie roster (dev-only) | canonical-shape |
| `src/content/public/fictionalNames.json` | data | static | RESEARCH.md §"Pattern 4" L618-626 + §"CD-08" L1004-1011 | canonical |
| `src/content/public/leagues/eredivisie.public.json` | data | static | Mirror of `eredivisie.real.json` with fictional IDs | canonical-shape |
| `src/content/flavorLines.en.json` | data | static | Routed via `t()` instead — see `src/i18n/locales/en/flavor.json` below | obsolete-path |

### i18n Layer (Localization scaffolding)

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `src/i18n/index.ts` | service | static | RESEARCH.md §"Pattern 7" L704-722 | canonical |
| `src/i18n/locales/en/common.json` | data | static | UI-SPEC L122-145 (CTA labels, error states, confirms) | canonical-shape |
| `src/i18n/locales/en/ui.json` | data | static | UI-SPEC L146-164 (funnel prompts, specialty names) | canonical-shape |
| `src/i18n/locales/en/events.json` | data | static | Phase 3 placeholder — empty `{}` for Phase 1 | future-stub |
| `src/i18n/locales/en/flavor.json` | data | static | RESEARCH.md §"Pattern 7" L726-734 + §"CD-09" L1019-1032 | canonical |

### UI Layer (RN screens + primitives — every Phase-1 surface in UI-SPEC §"Surface Inventory")

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `src/ui/navigation.tsx` | router | request-response | RESEARCH.md §"Pattern 5" L640-650 | canonical |
| `src/ui/theme/tokens.ts` | config | static | UI-SPEC §"Spacing Scale" L34-49 + §"Typography" L54-77 + §"Color" L82-117 | canonical |
| `src/ui/primitives/Screen.tsx` | component | request-response | RN `View` + `react-native-safe-area-context` + UI-SPEC L48 safe-area | external |
| `src/ui/primitives/Text.tsx` | component | static | RN `Text` + UI-SPEC L54-77 typography roles | canonical-shape |
| `src/ui/primitives/Button.tsx` | component | event-driven | RN `Pressable` + 44pt hitSlop + UI-SPEC L48 | canonical-shape |
| `src/ui/primitives/IconButton.tsx` | component | event-driven | RN `Pressable` + `lucide-react-native` + 44pt hitSlop | canonical-shape |
| `src/ui/primitives/Card.tsx` | component | static | RN `View` with `tokens.color.surfaceSecondary` | canonical-shape |
| `src/ui/primitives/Bar.tsx` | component | static | RN `View` width-percent fill + UI-SPEC L98-105 fill scale | canonical-shape |
| `src/ui/primitives/ListRow.tsx` | component | event-driven | RN `Pressable` row + 48pt height (UI-SPEC L240) | canonical-shape |
| `src/ui/primitives/Modal.tsx` | component | event-driven | RN `Modal` + scrim color tokens | external |
| `src/ui/primitives/Pill.tsx` | component | static | RN `View` rounded-pill + tokens | canonical-shape |
| `src/ui/screens/character-creation/origin.tsx` | screen | event-driven | UI-SPEC L199 + RESEARCH.md §"Pattern 5" + ListRow pattern | canonical-shape |
| `src/ui/screens/character-creation/position.tsx` | screen | event-driven | UI-SPEC L200 | canonical-shape |
| `src/ui/screens/character-creation/attributes.tsx` | screen | event-driven | UI-SPEC L201 (specialty picker) | canonical-shape |
| `src/ui/screens/character-creation/starting-club.tsx` | screen | event-driven | UI-SPEC L202 | canonical-shape |
| `src/ui/screens/character-creation/confirm.tsx` | screen | event-driven | UI-SPEC L203 (name input + summary card) | canonical-shape |
| `src/ui/screens/career/hub.tsx` | screen | event-driven | UI-SPEC L204 | canonical-shape |
| `src/ui/screens/career/player-card.tsx` | screen | static | UI-SPEC L205 (FIFA 6-bar) | canonical-shape |
| `src/ui/screens/career/sub-stats.tsx` | screen | static | UI-SPEC L206 | canonical-shape |
| `src/ui/screens/career/matchday.tsx` | screen | event-driven | UI-SPEC L207 (week summary) | canonical-shape |
| `src/ui/screens/career/eos-summary.tsx` | screen | event-driven | UI-SPEC L208 | canonical-shape |
| `src/ui/screens/career/contract-renewal.tsx` | screen | event-driven | UI-SPEC L209 (Modal) | canonical-shape |
| `src/ui/screens/system/save-unreadable.tsx` | screen | event-driven | UI-SPEC L210 + RESEARCH.md L497 (D-16) | canonical |
| `src/ui/screens/system/settings.tsx` | screen | event-driven | UI-SPEC L211 | canonical-shape |

### Tests (Wave 0 — every test below is a gap)

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `tests/persistence/migration.test.ts` | test | golden | RESEARCH.md §"Validation Architecture" L1349, INFRA-01 row | canonical-shape |
| `tests/persistence/saveStore.test.ts` | test | round-trip | RESEARCH.md L1350 | canonical-shape |
| `tests/persistence/loadFailure.test.ts` | test | integration | RESEARCH.md L1351, D-16 | canonical-shape |
| `tests/domain/rng.test.ts` | test | unit | RESEARCH.md L1353 (named-stream independence) | canonical-shape |
| `tests/domain/match.golden.test.ts` | test | golden | RESEARCH.md L1352 (byte-identical seeded outcome) | canonical |
| `tests/domain/career.golden.test.ts` | test | golden | RESEARCH.md L1371 (SC5 full-season snapshot) | canonical |
| `tests/domain/calendar.test.ts` | test | unit | RESEARCH.md L1360 (34 fixtures double round-robin) | canonical-shape |
| `tests/domain/seasonBoundary.test.ts` | test | unit | RESEARCH.md L1361 | canonical-shape |
| `tests/domain/creation.test.ts` | test | unit | RESEARCH.md L1364 (OVR in [60,75] at age 17) | canonical-shape |
| `tests/integration/fullSeason.test.ts` | test | integration | RESEARCH.md L1365, CAR-02 | canonical-shape |
| `tests/integration/relaunchRoundTrip.test.ts` | test | integration | RESEARCH.md L1366, SC3 | canonical-shape |
| `tests/i18n/missingKeys.test.ts` | test | unit | RESEARCH.md L1355 + UI-SPEC L122 lint discipline | canonical-shape |
| `tests/ui/screens/character-creation/origin.test.tsx` | test | component | RESEARCH.md L1363 + @testing-library/react-native | external |
| `tests/fixtures/golden-career-v1.json` | data | static | VALIDATION.md L70 frozen save fixture | canonical-shape |

### Tooling (Headless harness + CI sweep)

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `tools/balance-sim/run.ts` | cli | batch | RESEARCH.md §"Pattern 8" L769-787 | canonical |
| `tools/balance-sim/invariants.ts` | utility | batch | RESEARCH.md §"Pattern 8" L791-807 + §"CD-05" L962-969 | canonical |
| `tools/balance-sim/README.md` | docs | static | (n/a — short usage notes) | n/a |
| `tools/realname-sweep/sweep.ts` | cli | batch | RESEARCH.md §"Code Examples → Real-name CI sweep" L1199-1225 | canonical |

### CI / Build Pipeline

| New File | Role | Data Flow | Closest Analog | Match Quality |
|----------|------|-----------|----------------|---------------|
| `.github/workflows/ci.yml` | ci | event-driven | RESEARCH.md §"Code Examples → CI workflow" L1178-1195 | canonical |
| `.github/workflows/build.yml` | ci | event-driven | RESEARCH.md §"Code Examples → EAS PR workflow" L1160-1175 | canonical |
| `.github/workflows/harness.yml` | ci | event-driven | VALIDATION.md L56 (push to main, harness run) | canonical-shape |

---

## Pattern Assignments

### `App.tsx` (entry, startup-routing)

**Analog:** RESEARCH.md §"Pattern 1: Walking Skeleton" L484-503 (canonical pattern, not internal — this is the bootstrap example).

**Imports pattern (copy verbatim):**
```typescript
import { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { I18nextProvider } from 'react-i18next';
import { i18n } from './src/i18n';
import { hydrateFromSave } from './src/persistence/hydrate';
import { Stack } from './src/ui/navigation';
import { SaveUnreadableScreen } from './src/ui/screens/system/save-unreadable';
```

**Boot path pattern (RESEARCH.md L493-502):**
```typescript
export default function App() {
  const [hydration, setHydration] = useState<'pending' | 'ok' | 'failed'>('pending');
  useEffect(() => {
    hydrateFromSave()
      .then(() => setHydration('ok'))
      .catch(() => setHydration('failed'));
  }, []);
  if (hydration === 'pending') return null;  // expo-splash-screen holds
  if (hydration === 'failed') return <SaveUnreadableScreen />;  // D-16
  return (
    <I18nextProvider i18n={i18n}>
      <NavigationContainer><Stack /></NavigationContainer>
    </I18nextProvider>
  );
}
```

**Source rationale:** This is the *only* file that crosses every layer (i18n provider, navigation root, save hydration, load-failure routing). RESEARCH.md L491 explicitly names this the "Walking Skeleton entry point that makes everything click together."

---

### `src/domain/rng/index.ts` (utility, transform)

**Analog:** RESEARCH.md §"Code Examples → Seeded RNG + named streams" L1093-1113 (canonical, [CITED: prando README]).

**Full pattern (copy near-verbatim — adjust class name per project conventions):**
```typescript
import Prando from 'prando';

export class Rng {
  private base: Prando;
  match: Prando;
  world: Prando;
  flavor: Prando;
  constructor(public readonly seed: string) {
    this.base = new Prando(seed);
    // Derive sub-streams deterministically from the base seed
    this.match  = new Prando(this.base.next().toString());
    this.world  = new Prando(this.base.next().toString());
    this.flavor = new Prando(this.base.next().toString());
  }
  next(min?: number, max?: number) {
    return min === undefined ? this.base.next() : this.base.next(min, max);
  }
  // For serialization into save:
  snapshot() { return { seed: this.seed, baseState: this.base.toString() }; }
}
```

**Determinism contract:** The `flavor` stream is split from `match` deliberately (per RESEARCH.md L1030) so flavor-line variation does NOT affect simulation determinism. SC5 (byte-identical careers) depends on this split — golden tests will assert match outcomes are stable while flavor lines may differ across `rng.flavor` consumption order.

---

### `src/persistence/schema.ts` (model, static)

**Analog:** RESEARCH.md §"Pattern 3: Schema-Versioned Save + Forward-Only Migrations" L538-577 (canonical — INFRA-01 requirement).

**Imports + envelope pattern (copy verbatim):**
```typescript
import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 1;

const PlayerV1 = z.object({
  id: z.string(),
  nameKey: z.string().nullable(),
  rawName: z.string().min(1).max(40),
  age: z.literal(17),  // D-04 — fixed starting age
  countryId: z.string(),
  positionId: z.enum(['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']),
  attributes: z.object({
    pace: z.number().int().min(1).max(99),
    shooting: z.number().int().min(1).max(99),
    passing: z.number().int().min(1).max(99),
    dribbling: z.number().int().min(1).max(99),
    defending: z.number().int().min(1).max(99),
    physical: z.number().int().min(1).max(99),
    subStats: z.record(z.string(), z.number().int().min(1).max(99)),
  }),
  ovr: z.number().int().min(1).max(99),
  specialty: z.enum(['Finisher', 'Playmaker', 'Speedster', 'Wall', 'Sweeper']),
  contract: z.object({
    clubId: z.string(),
    yearsRemaining: z.number().int(),
    weeklyWage: z.number().int()
  }),
});

const SaveEnvelopeV1 = z.object({
  schemaVersion: z.literal(1),
  checksum: z.string(),
  payload: z.object({
    rngSeed: z.string(),
    player: PlayerV1,
    world: z.object({
      leagueId: z.literal('NL1'),
      clubs: z.array(z.string()),
      tableState: z.unknown()
    }),
    careerLog: z.array(z.object({
      kind: z.string(),
      ts: z.object({ season: z.number(), week: z.number() }),
      data: z.unknown()
    })),
    currentDate: z.object({ season: z.number().int(), week: z.number().int() }),
  }),
});

export const SaveEnvelope = z.discriminatedUnion('schemaVersion', [SaveEnvelopeV1]);
export type SaveEnvelopeT = z.infer<typeof SaveEnvelope>;
```

**Player-name validation rule (Security Domain RESEARCH.md L1434):**
```typescript
// Augment PlayerV1.rawName at the character-creation screen, not in the save schema (Zod's regex is run on parsed user input):
const RawPlayerName = z.string().regex(/^[\p{L}\p{N} '\-.]+$/u).max(40);
```

**Note on type export:** Domain entities (`src/domain/entities/index.ts`) should import types FROM this schema (`z.infer<>`), not the other way around — keeps the single source of truth in the persistence schema.

---

### `src/persistence/migrations/index.ts` (service, transform)

**Analog:** RESEARCH.md §"Pattern 3" L581-597 (canonical migration runner).

**Full pattern (copy verbatim):**
```typescript
export interface Migration<From, To> {
  from: number;
  to: number;
  run(s: From): To;
}

import { migration001NoOp } from './001_initial_noop';
export const migrations: Migration<unknown, unknown>[] = [migration001NoOp];

export function runMigrations(
  parsed: { schemaVersion: number; payload: unknown },
  current: number
) {
  let cur = parsed;
  while (cur.schemaVersion < current) {
    const m = migrations.find(x => x.from === cur.schemaVersion);
    if (!m) throw new Error(`No migration from v${cur.schemaVersion}`);
    cur = { schemaVersion: m.to, payload: m.run(cur.payload) };
  }
  if (cur.schemaVersion > current) throw new Error('Save from newer app version');
  return cur;
}
```

**Failure handling:** `throw` propagates up to `hydrateFromSave()` in `App.tsx`, which catches into the D-16 backup-then-friendly-screen path.

---

### `src/persistence/migrations/001_initial_noop.ts` (migration, transform)

**Analog:** RESEARCH.md L425 (the required no-op migration to satisfy INFRA-01's "at least one migration registered").

**Pattern:**
```typescript
import type { Migration } from './index';

// INFRA-01 — at least one migration must be registered, even at v1.
// This is intentionally a no-op; the first real schema change in Phase 2+ replaces this with a from-1-to-2 migration alongside this entry.
export const migration001NoOp: Migration<unknown, unknown> = {
  from: 1,
  to: 1,
  run: (payload) => payload,
};
```

---

### `src/persistence/saveStore.ts` + `src/persistence/mmkvSaveStore.ts`

**Analog:** RESEARCH.md §"Pattern 6: SaveStore Interface" L659-688 (canonical — CD-07 resolution).

**Interface (copy verbatim, `src/persistence/saveStore.ts`):**
```typescript
export interface SaveStore {
  read(): Promise<unknown | null>;
  write(payload: unknown): Promise<void>;
  readBackup(): Promise<unknown | null>;
  writeBackup(payload: unknown): Promise<void>;
  rotateBackup(): Promise<void>;
  clear(): Promise<void>;  // for "Start new career" after load failure
}
```

**MMKV implementation (canonical, `src/persistence/mmkvSaveStore.ts`):**
```typescript
import { MMKV } from 'react-native-mmkv';
import { computeChecksum } from './checksum';
import type { SaveStore } from './saveStore';

const mmkv = new MMKV({ id: 'football-legend-save' });

export class MmkvSaveStore implements SaveStore {
  private static K_ACTIVE = 'save.active';
  private static K_BACKUP = 'save.backup';

  async read() {
    const s = mmkv.getString(MmkvSaveStore.K_ACTIVE);
    return s ? JSON.parse(s) : null;
  }
  async write(payload: unknown) {
    const envelope = {
      schemaVersion: 1,
      checksum: computeChecksum(payload),
      payload
    };
    mmkv.set(MmkvSaveStore.K_ACTIVE, JSON.stringify(envelope));
  }
  async readBackup() {
    const s = mmkv.getString(MmkvSaveStore.K_BACKUP);
    return s ? JSON.parse(s) : null;
  }
  async writeBackup(payload: unknown) {
    const envelope = { schemaVersion: 1, checksum: computeChecksum(payload), payload };
    mmkv.set(MmkvSaveStore.K_BACKUP, JSON.stringify(envelope));
  }
  async rotateBackup() {
    const active = mmkv.getString(MmkvSaveStore.K_ACTIVE);
    if (active) mmkv.set(MmkvSaveStore.K_BACKUP, active);
  }
  async clear() {
    mmkv.delete(MmkvSaveStore.K_ACTIVE);
    mmkv.delete(MmkvSaveStore.K_BACKUP);
  }
}
```

**Forward-compat note:** Phase 7's `CloudSyncSaveStore` is a *decorator* over `MmkvSaveStore` — see RESEARCH.md L690-697 sketch. Do NOT implement in Phase 1; the interface shape above is what enables the swap.

---

### `src/stores/persistence.ts` (Zustand+MMKV adapter)

**Analog:** RESEARCH.md §"Code Examples → Zustand persist with MMKV adapter" L1121-1132 (CITED: official `react-native-mmkv/docs/WRAPPER_ZUSTAND_PERSIST_MIDDLEWARE.md`). **No third-party `zustand-mmkv-storage` package** — RESEARCH.md L185, L274 explicitly rules it out (single maintainer, 4 months old).

**Full pattern (copy verbatim):**
```typescript
import { MMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

const mmkv = new MMKV({ id: 'football-legend-zustand' });

export const mmkvZustandStorage: StateStorage = {
  setItem: (name, value) => { mmkv.set(name, value); },
  getItem: (name) => mmkv.getString(name) ?? null,
  removeItem: (name) => { mmkv.delete(name); },
};
```

**Debounce wiring (D-13, ~1s):** Zustand's `persist` middleware doesn't natively debounce — wrap the store's `setState` or use `subscribeWithSelector` + a debounced write. RESEARCH.md L837 notes "easy to get the debounce wrong" — the inline pattern is preferred over `lodash.debounce` to avoid the dep.

```typescript
// In each persisted slice (careerStore.ts, worldStore.ts):
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkvZustandStorage } from './persistence';

export const useCareerStore = create(
  persist(
    (set) => ({ /* career state + actions */ }),
    {
      name: 'career',
      storage: createJSONStorage(() => mmkvZustandStorage),
      // Phase 1: debounce is handled by a custom wrapper around set() rather than zustand internals
    }
  )
);
```

**Important:** The `uiStore` (transient UI state — modal open, focus) must NOT use `persist`. Per RESEARCH.md L322-323, only `careerSlice` and `worldSlice` persist.

---

### `src/content/contentProvider.ts` (service, static — INFRA-04 enforcement)

**Analog:** RESEARCH.md §"Pattern 4: ID-Only Content with Dual-Name Build Flag" L604-615 (canonical).

**Full pattern (copy verbatim):**
```typescript
import realNames from './internal/realNames.json';     // dev-only; build-time excluded when EXPO_PUBLIC_USE_REAL_NAMES !== 'true'
import fictionalNames from './public/fictionalNames.json';

const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';
const dict: Record<string, string> = USE_REAL
  ? (realNames as Record<string, string>)
  : (fictionalNames as Record<string, string>);

export function displayName(id: string): string {
  return dict[id] ?? id;  // never crash on missing — show the ID
}
```

**Build-flag default (Security V14, RESEARCH.md L1425):** `EXPO_PUBLIC_USE_REAL_NAMES` MUST default to `false` in `eas.json` `production` profile. The CI real-name sweep (`tools/realname-sweep/sweep.ts`) verifies empirically — any leak fails the build.

**Gitignore line (required):** `src/content/internal/realNames.json` and `src/content/internal/**` must be in `.gitignore` per RESEARCH.md L410 (`internal/` is gitignored dev pack).

---

### `src/content/public/fictionalNames.json` (data, static — CD-08)

**Analog:** RESEARCH.md §"Pattern 4" L618-626 + §"CD-08" L1004-1011 (PES-style city initials + kit color).

**Sample (Phase 1 — full 18-club list is plan-phase content work):**
```json
{
  "club.eredivisie.AJX": "AM Red Whites",
  "club.eredivisie.PSV": "EH Red Whites",
  "club.eredivisie.FEY": "RT Red Whites",
  "club.eredivisie.AZA": "AK Red Whites",
  "club.eredivisie.UTR": "UT Red Whites",
  "club.eredivisie.TWE": "TW Red Whites"
}
```

**Disambiguation rule (RESEARCH.md L1013):** When the kit-color rule produces collisions (Eredivisie has many red-and-white clubs), append a second-most-dominant color (`AM Red White Stripes`) OR use the simpler descriptor (`AM Red`). Planner generates the full 18-club mapping; the *convention* is locked.

**Anti-pattern (RESEARCH.md L1015, PITFALLS.md #1):** Do NOT use Spotify-style puns (`Real Madrid` → `Royal Madrid`) — still a trademark passing-off risk.

---

### `src/i18n/index.ts` (service, static — INFRA-03)

**Analog:** RESEARCH.md §"Pattern 7: i18n Discipline with Namespaces" L704-722 (canonical).

**Full pattern (copy verbatim):**
```typescript
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import common from './locales/en/common.json';
import ui from './locales/en/ui.json';
import events from './locales/en/events.json';
import flavor from './locales/en/flavor.json';

i18n.use(initReactI18next).init({
  resources: { en: { common, ui, events, flavor } },
  lng: getLocales()[0]?.languageCode ?? 'en',
  fallbackLng: 'en',
  ns: ['common', 'ui', 'events', 'flavor'],
  defaultNS: 'common',
  interpolation: { escapeValue: false },
  returnNull: false,        // Security: missing keys log warning, fall back to key (RESEARCH.md L1435)
  returnEmptyString: false, // Same
});
export { i18n };
```

**Locale-key naming convention (RESEARCH.md L1023):** `<namespace>:<class>.<n>` for flavor lines (e.g., `flavor:match.youScored.winner.1`), `<namespace>:<screen>.<element>` for UI strings (e.g., `ui:characterCreation.origin.heading`).

---

### `src/i18n/locales/en/flavor.json` (data, static — CD-09 + D-12)

**Analog:** RESEARCH.md §"Pattern 7" L726-734 (sample lines) + UI-SPEC L166-170 (tone-locked samples).

**Sample structure (50-100 lines total: 10-20 per outcome class × 5 classes):**
```json
{
  "match.youScored.winner.1": "Late winner — your name on the scoreboard, the away end on its feet.",
  "match.youScored.winner.2": "78th minute, your boot, the back of the net.",
  "match.youScored.winner.3": "A goal that will live on the highlight reels.",
  "match.youAssisted.1": "Your through-ball cut them open.",
  "match.uneventful.1": "Quiet shift — full 90, no headlines.",
  "match.youSubbedOff.1": "Subbed at 70 — manager protecting your legs."
}
```

**Outcome classes (RESEARCH.md L1023-1029):** `youScored.{winner|equalizer|consolation}`, `youAssisted`, `youSubbedOff`, `uneventful`, `youSubbedIn` (Phase 1 reserves the last; rare for 17yo starter).

**Tone guardrails (UI-SPEC L172-178):** Second person, present tense, ≤90 chars, never blame user, never reference real entities, never reference injuries/scandals/health.

**RNG stream (RESEARCH.md L1030):** Flavor-line selection MUST consume from `rng.flavor`, NOT `rng.match`. This is what allows SC5 (byte-identical match outcomes) while allowing future Phase-2+ flavor expansion without breaking golden tests.

---

### `src/domain/match/oneShotResolver.ts` (service, transform — CD-04)

**Analog:** RESEARCH.md §"CD-04" L918-954 (canonical match math, Poisson-based).

**Full pattern (copy verbatim, tune constants via harness):**
```typescript
import type { Fixture, Club, MatchResult } from '../entities';
import type { Rng } from '../rng';

const HOME_ADVANTAGE_GOALS = 0.3;   // tune via harness — RESEARCH.md L922
const BASELINE_XG = 1.3;             // tune via harness
const DIFF_SCALE = 30;               // tune via harness

export function resolveMatch(
  f: Fixture,
  clubs: Record<string, Club>,
  rng: Rng
): MatchResult {
  const h = clubs[f.homeId], a = clubs[f.awayId];
  const hAtk = avgFaceForPositionGroup(h.squad, 'attack');
  const hDef = avgFaceForPositionGroup(h.squad, 'defense');
  const aAtk = avgFaceForPositionGroup(a.squad, 'attack');
  const aDef = avgFaceForPositionGroup(a.squad, 'defense');

  const hxG = clamp(0, 5, (hAtk - aDef) / DIFF_SCALE + BASELINE_XG + HOME_ADVANTAGE_GOALS);
  const axG = clamp(0, 5, (aAtk - hDef) / DIFF_SCALE + BASELINE_XG);

  const hGoals = samplePoissonInt(rng, hxG);
  const aGoals = samplePoissonInt(rng, axG);

  return {
    fixtureId: f.id,
    homeGoals: hGoals,
    awayGoals: aGoals,
    playerLine: resolvePlayerLine(f, h, a, hGoals, aGoals, rng),
  };
}

function samplePoissonInt(rng: Rng, lambda: number): number {
  // Knuth's algorithm — deterministic given rng (RESEARCH.md L948-953)
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do { k++; p *= rng.match.next(); } while (p > L);
  return k - 1;
}
```

**Determinism contract (RESEARCH.md L958):** "The math intentionally consumes exactly two `rng.next()` calls per fixture (one per side) for byte-identical reproducibility (SC5)." Actually Knuth's algorithm consumes a variable number per Poisson draw — this is still deterministic given the same `rng` stream. Document the per-fixture RNG-consumption count in a comment; if the planner wants a fixed consumption count, switch to a different sampling algorithm.

**Tuning target (RESEARCH.md L958):** Top club ~70–80 pts, bottom club ~20–30 pts over 34 fixtures. Harness CSV makes this visible.

---

### `src/domain/attributes/ovr.ts` (utility, transform — CD-02/CD-03)

**Analog:** RESEARCH.md §"CD-02 + CD-03" L874-900 (canonical OVR formula).

**Sub-stat schema (28 stats grouped by 6 faces, RESEARCH.md L863-871):**
```typescript
// Faces and their sub-stats — RESEARCH.md L864-870
export const SUB_STATS_BY_FACE = {
  pace:      ['acceleration', 'sprintSpeed'],
  shooting:  ['positioning', 'finishing', 'shotPower', 'longShots', 'volleys', 'penalties'],
  passing:   ['vision', 'crossing', 'freeKick', 'shortPassing', 'longPassing', 'curve'],
  dribbling: ['agility', 'balance', 'reactions', 'ballControl', 'dribbling', 'composure'],
  defending: ['interceptions', 'heading', 'defAwareness', 'standingTackle', 'slidingTackle'],
  physical:  ['jumping', 'stamina', 'strength', 'aggression'],
} as const;
```

**Face formula (RESEARCH.md L876-882):**
```typescript
export function computeFaceFromSubStats(face: Face, subStats: Record<string, number>): number {
  const stats = SUB_STATS_BY_FACE[face];
  const sum = stats.reduce((acc, key) => acc + (subStats[key] ?? 0), 0);
  return Math.round(sum / stats.length);
}
```

**Position-weighted OVR (RESEARCH.md L886-900):**
```typescript
// Weights per position — sum to 100 per row
export const POSITION_FACE_WEIGHTS: Record<Position, [number, number, number, number, number, number]> = {
  // [Pa, Sh, Pa, Dr, De, Ph]
  GK:  [0, 0, 15, 10, 50, 25],
  CB:  [5, 0, 15, 10, 55, 15],
  LB:  [25, 5, 15, 15, 30, 10],
  RB:  [25, 5, 15, 15, 30, 10],
  CDM: [10, 10, 25, 15, 30, 10],
  CM:  [15, 15, 30, 20, 10, 10],
  CAM: [15, 25, 30, 25, 0, 5],
  LW:  [25, 25, 15, 30, 0, 5],
  RW:  [25, 25, 15, 30, 0, 5],
  ST:  [20, 40, 5, 20, 0, 15],
};

export function computeOvr(
  position: Position,
  faces: { pace: number; shooting: number; passing: number; dribbling: number; defending: number; physical: number }
): number {
  const w = POSITION_FACE_WEIGHTS[position];
  const weighted = faces.pace * w[0] + faces.shooting * w[1] + faces.passing * w[2]
                 + faces.dribbling * w[3] + faces.defending * w[4] + faces.physical * w[5];
  return Math.max(1, Math.min(99, Math.round(weighted / 100)));
}
```

**Note on weight table:** RESEARCH.md L888-895 lists these as *starting values* — the planner should treat as tunable, not invariants. Harness should confirm starting OVR at 17 lands in [60, 75] range (test target from RESEARCH.md L1364).

---

### `src/domain/creation/specialty.ts` (service, transform — D-06)

**Analog:** RESEARCH.md §"CD-02 + CD-03" L902-910 (canonical specialty boost table).

**Pattern (copy verbatim):**
```typescript
export const SPECIALTY_BOOSTS = {
  Finisher:  { finishing: 3, positioning: 3, composure: 3 },
  Playmaker: { vision: 3, shortPassing: 3, longPassing: 3 },
  Speedster: { acceleration: 3, sprintSpeed: 3, agility: 3 },
  Wall:      { standingTackle: 3, slidingTackle: 3, defAwareness: 3 },
  Sweeper:   { interceptions: 3, defAwareness: 3, reactions: 3 },
} as const;

export type Specialty = keyof typeof SPECIALTY_BOOSTS;

export function applySpecialty(subStats: Record<string, number>, specialty: Specialty): Record<string, number> {
  const next = { ...subStats };
  for (const [key, boost] of Object.entries(SPECIALTY_BOOSTS[specialty])) {
    next[key] = Math.min(99, (next[key] ?? 0) + boost);
  }
  return next;
}
```

**Determinism note (D-06):** "No random rolls in character creation." `applySpecialty` is purely additive — no RNG consumption.

---

### `src/domain/time/tickMatchday.ts` (service, transform — Pattern 2)

**Analog:** RESEARCH.md §"Pattern 2: Deterministic Pure-Domain Tick" L513-528 (canonical, the load-bearing invariant for SC5).

**Pattern (copy verbatim):**
```typescript
import type { WorldState, MatchResult } from '../entities';
import type { Rng } from '../rng';
import { resolveMatch } from '../match/oneShotResolver';
import { applyResultsToTable } from './leagueTable';

export interface TickResult {
  state: WorldState;
  results: MatchResult[];
}

export function tickMatchday(state: WorldState, rng: Rng): TickResult {
  const fixtures = state.calendar.fixturesThisMatchday();
  const results = fixtures.map(f => resolveMatch(f, state.world.clubs, rng));
  const newTable = applyResultsToTable(state.table, results);
  const newCalendar = state.calendar.advance();
  return {
    state: {
      ...state,
      calendar: newCalendar,
      table: newTable,
      matchHistory: [...state.matchHistory, ...results]
    },
    results,
  };
}
```

**Boundaries enforcement:** This file MUST NOT import React, MMKV, `react-native`, `@sentry/*`, OR call `Math.random()` / `Date.now()`. Enforced by `eslint-plugin-boundaries` (see `.eslintrc.js` pattern below).

---

### `tools/balance-sim/run.ts` (cli, batch — INFRA-06 partial)

**Analog:** RESEARCH.md §"Pattern 8: Headless Multi-Decade Harness" L769-787 (canonical).

**Pattern (copy verbatim):**
```typescript
import { createWorld } from '../../src/domain/world/init';
import { tickSeason } from '../../src/domain/time/tickSeason';
import { Rng } from '../../src/domain/rng';
import { assertInvariants } from './invariants';
import { writeFileSync } from 'fs';

const seed = process.argv[process.argv.indexOf('--seed') + 1] ?? 'phase1-smoke';
const years = Number(process.argv[process.argv.indexOf('--years') + 1] ?? 10);
const rng = new Rng(seed);
let state = createWorld({ leagueId: 'NL1', rng });
const rows: string[] = ['year,top_scorer_goals,table_winner_id,player_avg_age_top_league'];
for (let y = 0; y < years; y++) {
  const r = tickSeason(state, rng);
  state = r.state;
  rows.push(`${y},${r.summary.topScorerGoals},${r.summary.tableWinnerId},${r.summary.avgAgeTopLeague}`);
  assertInvariants(state, y);
}
writeFileSync(`balance-sim-${seed}-${years}y.csv`, rows.join('\n'));
console.log(`OK: ${years} years, ${rows.length - 1} rows written.`);
```

---

### `tools/balance-sim/invariants.ts` (utility, batch — CD-05)

**Analog:** RESEARCH.md §"Pattern 8" L791-807 (canonical, three smoke invariants only).

**Pattern (copy verbatim — Phase 1 ships these THREE only; Phase 2 INFRA-05 adds the full set):**
```typescript
import type { WorldState } from '../../src/domain/entities';

export function assertInvariants(s: WorldState, year: number) {
  // (1) No NaN/out-of-bound attributes
  for (const p of [s.playerCareer.player, ...s.world.npcs.filter(n => n.active)]) {
    for (const [k, v] of Object.entries(p.attributes)) {
      if (typeof v !== 'number' || Number.isNaN(v)) {
        throw new Error(`NaN attr ${k} on ${p.id} year ${year}`);
      }
      if (v < 1 || v > 99) {
        throw new Error(`Attr out of bounds: ${p.id}.${k} = ${v}`);
      }
    }
  }
  // (2) Season counter monotonic
  if (s.currentDate.season !== year + 1) {
    throw new Error(`Season drift: expected ${year + 1}, got ${s.currentDate.season}`);
  }
  // (3) Player always has a contract
  if (!s.playerCareer.player.contract?.clubId) {
    throw new Error(`Player has no contract year ${year}`);
  }
}
```

**Phase 2 deferral (RESEARCH.md L809):** Top-league avg age in [24,30], Ballon d'Or rotation, league-strength ordering, no implausible minnow wins — all Phase 2.

---

### `tools/realname-sweep/sweep.ts` (cli, batch — INFRA-04)

**Analog:** RESEARCH.md §"Code Examples → Real-name CI sweep" L1199-1225 (canonical).

**Pattern (copy verbatim):**
```typescript
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

const realNames: Record<string, string> = JSON.parse(
  readFileSync('src/content/internal/realNames.json', 'utf-8')
);
const dirsToScan = ['dist', 'android/app/build/intermediates/assets', 'ios/build'];
const offenders: { file: string; name: string }[] = [];

function walk(dir: string): string[] {
  try {
    return readdirSync(dir).flatMap(f => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  } catch { return []; }
}

for (const dir of dirsToScan) {
  for (const file of walk(dir)) {
    if (!/\.(js|json|map|html|txt)$/.test(file)) continue;
    const content = readFileSync(file, 'utf-8');
    for (const name of Object.values(realNames)) {
      if (content.includes(name)) offenders.push({ file, name });
    }
  }
}

if (offenders.length > 0) {
  console.error('REAL NAME LEAK DETECTED:');
  offenders.forEach(o => console.error(`  ${o.file}: "${o.name}"`));
  process.exit(1);
}
console.log('OK: no real names in release bundle.');
```

**Important:** This script reads `realNames.json` from the local filesystem — it's a CI-only tool. In a release-build pipeline, `realNames.json` would NOT be in the artifact (it's gitignored), but the sweep script needs it from the repo to know what to look for. The sweep job runs after the bundle is built, scanning the bundle output dirs.

---

### `.github/workflows/build.yml` (ci, event-driven — INFRA-06)

**Analog:** RESEARCH.md §"Code Examples → EAS Build profile + GitHub Actions PR workflow" L1160-1175 (canonical).

**Pattern (copy verbatim):**
```yaml
name: PR Build (iOS + Android signed)
on: [pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    permissions: { contents: read }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24.x }
      - uses: expo/expo-github-action@v8
        with:
          eas-version: latest
          token: ${{ secrets.EXPO_TOKEN }}
      - run: npm ci
      - run: eas build --profile preview --platform all --non-interactive --no-wait
```

**Cost note (RESEARCH.md L1284-1287, Open Question 2):** PR builds on every PR may exceed EAS free tier (15/platform/month). Plan accordingly: (a) upgrade to Starter $19/mo, (b) limit per-PR to Android only, (c) label-gate iOS builds.

---

### `.github/workflows/ci.yml` (ci, event-driven)

**Analog:** RESEARCH.md §"Code Examples → CI workflow" L1178-1195 (canonical).

**Pattern (copy verbatim):**
```yaml
name: PR CI
on: [pull_request]
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24.x }
      - run: npm ci
      - run: npm run lint           # eslint-plugin-i18next no-literal-string + boundaries
      - run: npm run typecheck      # tsc --noEmit
      - run: npm test               # jest (domain + migration tests)
      - run: npm run sweep:realnames # tools/realname-sweep/sweep.ts against built bundle
      - run: npm run harness:smoke  # tools/balance-sim/run.ts --seed phase1-smoke --years 5
```

---

### `eas.json` (config, static — INFRA-06)

**Analog:** RESEARCH.md §"Code Examples → EAS Build profile" L1141-1158 (canonical).

**Pattern (copy verbatim — add `EXPO_PUBLIC_USE_REAL_NAMES=false` env block to `production`):**
```json
{
  "cli": { "version": ">=18.0.0", "appVersionSource": "remote" },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "env": { "EXPO_PUBLIC_USE_REAL_NAMES": "true" }
    },
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" },
      "ios": { "simulator": false },
      "env": { "EXPO_PUBLIC_USE_REAL_NAMES": "false" }
    },
    "production": {
      "android": { "buildType": "app-bundle" },
      "ios": {},
      "env": { "EXPO_PUBLIC_USE_REAL_NAMES": "false" }
    }
  },
  "submit": { "production": {} }
}
```

**Security note (RESEARCH.md L1425):** `EXPO_PUBLIC_USE_REAL_NAMES` MUST be `"false"` (not `"true"`, not unset) for `preview` and `production` profiles. The CI sweep verifies empirically.

---

### `.eslintrc.js` (config, static — INFRA-03 + boundaries enforcement)

**Analog:** RESEARCH.md §"Pattern 7" L737-762 (canonical).

**Pattern (copy verbatim):**
```javascript
module.exports = {
  extends: ['expo'],
  plugins: ['i18next', 'boundaries'],
  rules: {
    'i18next/no-literal-string': ['error', { mode: 'jsx-text-only' }],
    'boundaries/element-types': ['error', {
      default: 'allow',
      rules: [
        { from: 'domain', disallow: ['ui', 'stores', 'persistence', 'platform'] },
        { from: 'domain', disallow: ['react', 'react-native', 'react-native-mmkv', '@sentry/*'] },
      ],
    }],
  },
  settings: {
    'boundaries/elements': [
      { type: 'domain', pattern: 'src/domain/*' },
      { type: 'ui', pattern: 'src/ui/*' },
      { type: 'stores', pattern: 'src/stores/*' },
      { type: 'persistence', pattern: 'src/persistence/*' },
      { type: 'platform', pattern: 'src/platform/*' },
    ],
  },
};
```

**Mode justification (RESEARCH.md A13):** `jsx-text-only` catches the common case (raw text in JSX) without false positives in JSX attribute values; tighten to `jsx-only` in Phase 3 once event copy lands.

---

### `src/ui/navigation.tsx` (router, request-response)

**Analog:** RESEARCH.md §"Pattern 5: Linear Funnel Character Creation" L640-650 (canonical, react-navigation 7 native-stack).

**Pattern (copy verbatim, extend with career-loop screens per UI-SPEC L196-211):**
```typescript
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { OriginScreen } from './screens/character-creation/origin';
import { PositionScreen } from './screens/character-creation/position';
import { AttributesScreen } from './screens/character-creation/attributes';
import { StartingClubScreen } from './screens/character-creation/starting-club';
import { ConfirmScreen } from './screens/character-creation/confirm';
import { HubScreen } from './screens/career/hub';
import { PlayerCardScreen } from './screens/career/player-card';
import { SubStatsScreen } from './screens/career/sub-stats';
import { MatchdayScreen } from './screens/career/matchday';
import { EosSummaryScreen } from './screens/career/eos-summary';
import { ContractRenewalScreen } from './screens/career/contract-renewal';

const S = createNativeStackNavigator();

export const Stack = () => (
  <S.Navigator screenOptions={{ headerBackTitle: '', headerShown: false }}>
    {/* Character creation funnel — D-01 */}
    <S.Screen name="Origin" component={OriginScreen} />
    <S.Screen name="Position" component={PositionScreen} />
    <S.Screen name="Attributes" component={AttributesScreen} />
    <S.Screen name="StartingClub" component={StartingClubScreen} />
    <S.Screen name="Confirm" component={ConfirmScreen} />
    {/* Career loop */}
    <S.Screen name="Hub" component={HubScreen} />
    <S.Screen name="PlayerCard" component={PlayerCardScreen} />
    <S.Screen name="SubStats" component={SubStatsScreen} />
    <S.Screen name="Matchday" component={MatchdayScreen} />
    <S.Screen name="EosSummary" component={EosSummaryScreen} />
    {/* Modal for contract renewal — UI-SPEC L239 */}
    <S.Group screenOptions={{ presentation: 'modal' }}>
      <S.Screen name="ContractRenewal" component={ContractRenewalScreen} />
    </S.Group>
  </S.Navigator>
);
```

**Animation budget (UI-SPEC L237):** No `react-native-reanimated` in Phase 1 — defaults from `@react-navigation/native-stack` (iOS slide-right, Android fade-up) are sufficient.

---

### `src/ui/theme/tokens.ts` (config, static)

**Analog:** UI-SPEC §"Spacing Scale" L34-49 + §"Typography" L54-77 + §"Color" L82-117 (canonical — the design contract).

**Pattern:**
```typescript
import { Platform } from 'react-native';

export const spacing = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32, '2xl': 48, '3xl': 64,
} as const;

export const typography = {
  body:    { size: 16, weight: '400' as const, lineHeight: 24 },
  label:   { size: 14, weight: '600' as const, lineHeight: 20 },
  heading: { size: 20, weight: '600' as const, lineHeight: 24 },
  display: { size: 28, weight: '600' as const, lineHeight: 32 },
} as const;

export const fontFamily = {
  default: Platform.select({ ios: 'System', android: 'Roboto', default: 'System' }),
  mono:    Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
};

export const colors = {
  // 60% dominant
  bgInk:            '#0F1419',
  // 30% secondary
  surface:          '#1B2330',
  surfaceElevated:  '#262F3D',
  textPrimary:      '#FFFFFF',
  textMuted:        '#A0AAB4',
  // 10% accent — reserved per UI-SPEC L91-95
  accent:           '#22C55E',
  // Destructive — reserved per UI-SPEC L88
  destructive:      '#EF4444',
  // Attribute-bar data colors (UI-SPEC L97-105)
  bar: {
    legend: '#22C55E',   // 80-99
    high:   '#84CC16',   // 70-79
    mid:    '#EAB308',   // 60-69
    low:    '#F97316',   // 50-59
    muted:  '#A0AAB4',   // <50
  },
} as const;

// Hard floor — UI-SPEC L48
export const TOUCH_TARGET_MIN = 44;
```

**Numeric-rendering rule (UI-SPEC L73):** Every numeric `<Text>` MUST set `fontVariant={['tabular-nums']}`. Encode this default in `src/ui/primitives/Text.tsx` for body/label/heading/display variants used for numbers.

---

### `src/ui/screens/system/save-unreadable.tsx` (screen, event-driven — D-16)

**Analog:** UI-SPEC L210 + L233-236 (interaction contract for save resilience) + RESEARCH.md L497 (`LoadFailureScreen` boot routing).

**Pattern shape:**
```typescript
// Imports: standard screen pattern
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react-native';
import { Screen } from '@/ui/primitives/Screen';
import { Text } from '@/ui/primitives/Text';
import { Button } from '@/ui/primitives/Button';
import { colors } from '@/ui/theme/tokens';
import { useSaveResilience } from '@/stores/commands/useSaveResilience';

export function SaveUnreadableScreen() {
  const { t } = useTranslation(['common', 'ui']);
  const { retryCount, retry, startNew } = useSaveResilience();
  const retryDisabled = retryCount >= 3;  // UI-SPEC L235

  return (
    <Screen>
      <AlertTriangle size={32} color={colors.textMuted} />
      <Text variant="heading">{t('ui:error.saveUnreadable.heading')}</Text>
      <Text variant="body">{t('ui:error.saveUnreadable.body')}</Text>
      <Button
        label={t('common:cta.startNewCareer')}
        variant="destructive-outline"
        onPress={startNew}
      />
      <Button
        label={t('common:cta.tryAgain')}
        variant="neutral"
        onPress={retry}
        disabled={retryDisabled}
      />
    </Screen>
  );
}
```

**Retry semantics (UI-SPEC L235):** Three consecutive failures of `Try again` disable the button for the session.
**Destructive flow (UI-SPEC L236):** `Start new career` routes through the destructive-confirmation dialog (UI-SPEC L143) before wiping.
**Copy keys:** ALL strings via `t()` per INFRA-03; raw strings would fail `eslint-plugin-i18next`.

---

### `tests/domain/match.golden.test.ts` (test, golden — SC5)

**Analog:** RESEARCH.md L1352 (golden snapshot for byte-identical outcomes).

**Pattern shape:**
```typescript
import { Rng } from '@/domain/rng';
import { resolveMatch } from '@/domain/match/oneShotResolver';
import { createWorld } from '@/domain/world/init';

describe('match resolver — INFRA-02 / SC5 determinism', () => {
  it('same seed + same inputs produces byte-identical outcome', () => {
    const seed = 'golden-match-001';
    const rng1 = new Rng(seed);
    const rng2 = new Rng(seed);
    const w1 = createWorld({ leagueId: 'NL1', rng: rng1 });
    const w2 = createWorld({ leagueId: 'NL1', rng: rng2 });
    const fixture = w1.calendar.fixturesThisMatchday()[0];

    const r1 = resolveMatch(fixture, w1.world.clubs, rng1);
    const r2 = resolveMatch(fixture, w2.world.clubs, rng2);
    expect(JSON.stringify(r1)).toEqual(JSON.stringify(r2));
  });

  it('golden snapshot regression', () => {
    const rng = new Rng('phase1-golden-fixture');
    const w = createWorld({ leagueId: 'NL1', rng });
    const fixture = w.calendar.fixturesThisMatchday()[0];
    const result = resolveMatch(fixture, w.world.clubs, rng);
    expect(result).toMatchSnapshot();
  });
});
```

---

### `tests/persistence/migration.test.ts` (test, golden — INFRA-01)

**Analog:** RESEARCH.md L1349 + Pattern 3 migration runner.

**Pattern shape:**
```typescript
import { runMigrations, migrations } from '@/persistence/migrations';
import { SaveEnvelope, CURRENT_SCHEMA_VERSION } from '@/persistence/schema';
import goldenV1 from '../fixtures/golden-career-v1.json';

describe('Save migrations — INFRA-01', () => {
  it('at least one migration is registered', () => {
    expect(migrations.length).toBeGreaterThanOrEqual(1);
  });

  it('v1 → current passes through Zod validation', () => {
    const migrated = runMigrations(
      { schemaVersion: 1, payload: goldenV1.payload },
      CURRENT_SCHEMA_VERSION
    );
    expect(() => SaveEnvelope.parse({
      schemaVersion: migrated.schemaVersion,
      checksum: goldenV1.checksum,
      payload: migrated.payload
    })).not.toThrow();
  });

  it('rejects save from newer version', () => {
    expect(() =>
      runMigrations({ schemaVersion: 99, payload: {} }, CURRENT_SCHEMA_VERSION)
    ).toThrow(/newer app version/);
  });
});
```

---

## Shared Patterns

### Authentication / Authorization
**Not applicable for Phase 1.** Per RESEARCH.md L1413: "Phase 1 has no auth — single-player offline game; no accounts. Phase 7 may add iCloud/Play Games auth for cloud save."

### Error Handling
**Source:** RESEARCH.md §"Pattern 1" L494-497 (boot-time) + §"Pattern 3" L591-594 (migration runner) + UI-SPEC L138-142 (save-unreadable copy).

**Pattern (apply to all data-layer + domain-layer entry points):**
```typescript
// In hydrateFromSave() and similar boot-time IO:
try {
  const parsed = await saveStore.read();
  if (!parsed) return { fresh: true };
  const validated = SaveEnvelope.parse(parsed);            // Zod throws on invalid
  const migrated = runMigrations(validated, CURRENT_SCHEMA_VERSION);
  return { fresh: false, state: migrated.payload };
} catch (err) {
  // D-16 — try backup, then friendly screen
  const backup = await saveStore.readBackup();
  if (backup) { /* same pipeline */ return ... }
  throw err;  // propagates to App.tsx → SaveUnreadableScreen
}
```

**Apply to:** `src/persistence/hydrate.ts`, `App.tsx`, every `SaveStore.read()` caller.

**Anti-pattern (RESEARCH.md PITFALLS Pitfall #5):** Never silently overwrite a broken save; never auto-strip invalid fields; never `JSON.parse` without Zod validation.

### Validation (Input + Save Schemas)
**Source:** RESEARCH.md §"Pattern 3" L538-577 + Security V5 L1416.

**Pattern:** Every persisted structure has a Zod schema. Every user-typed input has a `.regex()` constraint. Every i18n missing key falls back to the key (never null/empty per `returnNull: false`).

**Apply to:**
- Save reads: `SaveEnvelope.parse(parsed)` in `src/persistence/hydrate.ts`.
- User name: `z.string().regex(/^[\p{L}\p{N} '\-.]+$/u).max(40)` at `src/ui/screens/character-creation/confirm.tsx`.
- Migration outputs: Zod-validate after `runMigrations()` completes (catches bad migration logic).

### i18n (Localization)
**Source:** RESEARCH.md §"Pattern 7" L704-722 + UI-SPEC L122 copy contract.

**Pattern:** Every player-visible string lives in `src/i18n/locales/en/{common,ui,events,flavor}.json`. Components call `t('namespace:key')`. The `eslint-plugin-i18next` `no-literal-string` rule (mode `jsx-text-only`) fails the build on raw text.

**Apply to:** Every TSX file in `src/ui/screens/**` and every flavor-line consumer in `src/stores/commands/` (when a domain event needs a string for the UI, the UI does the `t()` call — never the domain).

**Key namespacing:**
- `common:cta.*` — buttons, generic CTAs (UI-SPEC L127-145)
- `ui:characterCreation.*` — funnel-specific (UI-SPEC L147-164)
- `ui:error.*`, `ui:confirm.*`, `ui:emptyState.*` — system states
- `events:*` — Phase 3 reserved
- `flavor:match.*` — week-summary flavor lines (D-12, CD-09)

### RNG Stream Discipline
**Source:** RESEARCH.md L1093-1113 (named streams) + L1030 (flavor split).

**Pattern:** Every consumer in `src/domain/` declares which stream it consumes:
- `rng.match` — match-outcome resolver, player stat-line sampling.
- `rng.world` — NPC squad generation (init), end-of-season delta sampling.
- `rng.flavor` — flavor-line selection (NEVER `rng.match` — golden tests would break on flavor changes).

**Apply to:** `src/domain/match/oneShotResolver.ts`, `src/domain/npcs/generateClubSquad.ts`, `src/domain/progression/endOfSeasonDelta.ts`, and the flavor-line picker in `src/stores/commands/`.

### Boundary Enforcement (Domain Purity)
**Source:** RESEARCH.md §"Pattern 7" L744-761 + ARCHITECTURE.md §4 Anti-Pattern 1.

**Pattern:** `src/domain/**/*.ts` MUST NOT import `react`, `react-native`, `react-native-mmkv`, `@sentry/*`, `expo-*`, OR any other RN/UI/storage library. Enforced by `eslint-plugin-boundaries` rule above.

**Apply to:** Every file under `src/domain/`. CI step `npm run lint` fails the build on violation.

### MMKV Storage Pattern (Phase 1)
**Source:** RESEARCH.md §"Code Examples → Zustand persist with MMKV" L1121-1132 + §"Pattern 6" L669-688.

**Pattern:** Single MMKV instance per concern: `'football-legend-save'` for save blobs (active + backup), `'football-legend-zustand'` for Zustand-persisted slice metadata, `'football-legend-settings'` for user prefs. Reads are synchronous (`mmkv.getString()`); writes are debounced (D-13) for hot paths.

**Apply to:** `src/persistence/mmkvSaveStore.ts`, `src/stores/persistence.ts`, settings store (future).

---

## No Analog Found

**All files** are technically "no internal analog" since this is a greenfield project. However, the following files have NO direct canonical pattern in RESEARCH.md either — the executor must synthesize from library docs + the UI-SPEC contract:

| File | Role | Data Flow | Reason | Synthesis Source |
|------|------|-----------|--------|------------------|
| `src/ui/primitives/*.tsx` (11 files) | component | mixed | RESEARCH.md describes WHERE primitives live (L390) but not HOW each is implemented | RN docs + `react-native-safe-area-context` docs + UI-SPEC tokens |
| `src/ui/screens/character-creation/*.tsx` (5 files) | screen | event-driven | RESEARCH.md gives navigation shape (Pattern 5); UI-SPEC gives surface inventory; specific TSX is plan-phase work | UI-SPEC L196-211 + primitives + i18n keys |
| `src/ui/screens/career/*.tsx` (6 files) | screen | mixed | Same as above | UI-SPEC L196-211 |
| `src/stores/careerStore.ts`, `worldStore.ts`, `uiStore.ts` | store | event-driven | RESEARCH.md gives slice taxonomy (L319-323) and persistence mechanism; concrete actions are plan-phase | Zustand 5 docs + slice taxonomy |
| `src/stores/commands/*.ts` | service | event-driven | RESEARCH.md names the CommandBus (L298-302) but no concrete pattern | TBD — straightforward dispatch fn; can use a simple `Record<string, (state, payload) => state>` map |
| `src/domain/time/calendar.ts` | service | transform | WORLD-02 requires 34-fixture double round-robin Eredivisie; specific algorithm not in RESEARCH.md | Standard round-robin tournament scheduling algorithm (Berger tables) — implement straightforwardly |
| `src/domain/creation/generatePlayer.ts` | service | transform | D-06 locks "position-weighted preset bands"; specific bands are CD-02 starter and need harness tuning | Synthesize from position face-weights (CD-02) + specialty boost table (CD-03) |
| `src/domain/npcs/generateClubSquad.ts` | service | transform | D-07 locks "tier-banded deterministic from seed"; specific algorithm not in RESEARCH.md | Sample from per-position attribute distributions (mean+stddev per tier), consume `rng.world` |
| `src/domain/progression/endOfSeasonDelta.ts` | service | transform | D-08 locks inputs (minutes + age curve); specific math not in RESEARCH.md | Linear delta function on minutes-played; age curve is a simple peak-at-27 quadratic for Phase 1 |
| `src/persistence/checksum.ts` | utility | transform | RESEARCH.md L1417 names `expo-crypto` SHA-256; no full code example | `expo-crypto`'s `digestStringAsync(SHA256, canonicalize(payload))` — straightforward |

These are not "missing patterns" — they are areas where the planner writes implementations from the docs cited above, not where new architectural patterns need to be invented.

---

## Notes for Planner

**The most load-bearing patterns to enforce in plan-phase task ordering:**

1. **Zod schema + envelope first.** Every other persistence task depends on `src/persistence/schema.ts` existing. INFRA-01 is non-negotiable from PR #1.
2. **Boundaries lint rule second.** Once `src/domain/` exists with even one file, the boundaries rule must be active — otherwise developers will accidentally import React into domain code and the cleanup later is costly.
3. **i18n-no-raw-strings lint third.** Same logic: once any TSX file exists, the lint must be active or raw strings will land.
4. **Real-name dual dictionary fourth.** Before any club data is authored (even dev-time), the `realNames.json` / `fictionalNames.json` split + `contentProvider.ts` MUST exist or the cleanup at INFRA-04 audit is a refactor.
5. **Seeded RNG fifth.** Before any domain code consumes randomness. `Math.random()` calls in early code will break SC5 golden tests later.
6. **EAS dev-client + signed PR builds early.** INFRA-06 is the only requirement that can't be tested locally on Windows (no Xcode) — getting EAS Cloud Builders proven to work is the highest-risk pipeline step.

**Pattern application is NOT a recipe for the screens.** The screen TSX files (`origin.tsx`, `position.tsx`, etc.) are implementation work that combines: the navigation pattern (Pattern 5) + the primitives (`src/ui/primitives/`) + the i18n keys (UI-SPEC copy contract) + Zustand commands (CommandBus). The planner should treat each screen as a *thin composition* — most pattern weight is in the layers below, not in the screen files themselves.

**Tunable constants flagged for harness verification:**
- `HOME_ADVANTAGE_GOALS=0.3`, `BASELINE_XG=1.3`, `DIFF_SCALE=30` in `oneShotResolver.ts` (RESEARCH.md A5)
- Position face weights in `POSITION_FACE_WEIGHTS` (RESEARCH.md A4)
- Attribute-bar fill thresholds (UI-SPEC L99-105, "tune via harness" L251)

Once the harness runs for 10 simulated years, the planner reviews the CSV and proposes constant tweaks — but the *patterns* (Poisson sampling, position weighting, threshold bands) are locked.

---

## Metadata

**Analog search scope:** Entire codebase root (`C:\dev\projects\FootballLegend\`) — only `.planning/`, `.claude/`, `.git/`, `CLAUDE.md` present.
**Files scanned:** 1 (CLAUDE.md root)
**External canonical patterns referenced:** 12 from RESEARCH.md (Patterns 1–8 + Code Examples 1–4) + 4 supporting library docs.
**Pattern extraction date:** 2026-05-19
**Greenfield justification:** Per CONTEXT.md L103-107: "This is the first phase of a greenfield project... contains only `.planning/`, `.claude/`, and `.git/`. No source code, no `package.json`, no Expo project yet."
