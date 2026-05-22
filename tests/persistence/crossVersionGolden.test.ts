import * as fs from 'node:fs';
import * as path from 'node:path';
import { hydrate } from '@/persistence/hydrate';
import { CURRENT_SCHEMA_VERSION } from '@/persistence/schema';
import type { SaveStore } from '@/persistence/saveStore';
import v1Save from '@/persistence/migrations/__fixtures__/v1-save.json';
import v2Save from '@/persistence/migrations/__fixtures__/v2-save.json';
import v3Save from '@/persistence/migrations/__fixtures__/v3-save.json';

/**
 * 04-03 Task 3 (CD-02 / PERS-01 SC1 / T-04-03-05) — the cross-version golden corpus.
 *
 * A frozen full envelope per schemaVersion (v1, v2, v3) is fed through the LIVE
 * boot loader `hydrate(store)`. Each MUST migrate → validate → hydrate cleanly
 * under the CURRENT build (`{ fresh: false }`). This proves a save written under
 * ANY shipped schema version still loads after a schema update — the single
 * sneakiest failure mode in life-sims — on EVERY PR.
 *
 * Maintenance rule (also documented beside CURRENT_SCHEMA_VERSION in schema.ts):
 * every future schemaVersion bump MUST add a frozen OLD-version fixture to
 * `migrations/__fixtures__/` before merge. The coverage assertion below fails CI
 * if a version between 1 and CURRENT is missing a fixture.
 */

/** Minimal in-memory SaveStore returning a single frozen envelope (no backup). */
function makeInMemoryStore(envelope: unknown): SaveStore {
  return {
    async read() {
      return envelope;
    },
    async write() {},
    async readBackup() {
      return null;
    },
    async writeBackup() {},
    async rotateBackup() {},
    async clear() {},
  };
}

const corpus = [v1Save, v2Save, v3Save] as { schemaVersion: number }[];

describe('cross-version golden corpus (PERS-01 SC1 / T-04-03-05)', () => {
  for (const env of corpus) {
    it(`migrates v${env.schemaVersion} → CURRENT (v${CURRENT_SCHEMA_VERSION}) and hydrates cleanly`, async () => {
      const result = await hydrate(makeInMemoryStore(env));
      expect(result.fresh).toBe(false);
      if (result.fresh === false) {
        // The hydrated payload is always the current shape — sanity-check the v3 `life` key.
        expect(result.payload.life).toBeDefined();
        expect(result.payload.world.leagues).toBeDefined();
      }
    });
  }

  it('covers EVERY schema version from 1 through CURRENT (maintenance gate)', () => {
    const fixtureDir = path.resolve(
      __dirname,
      '..',
      '..',
      'src',
      'persistence',
      'migrations',
      '__fixtures__',
    );
    const present = new Set(
      fs
        .readdirSync(fixtureDir)
        .map((f) => /^v(\d+)-save\.json$/.exec(f))
        .filter((m): m is RegExpExecArray => m !== null)
        .map((m) => Number(m[1])),
    );
    for (let v = 1; v <= CURRENT_SCHEMA_VERSION; v++) {
      expect(present.has(v)).toBe(true);
    }
    // The in-memory corpus array also covers every version (no silent drift).
    const corpusVersions = new Set(corpus.map((c) => c.schemaVersion));
    for (let v = 1; v <= CURRENT_SCHEMA_VERSION; v++) {
      expect(corpusVersions.has(v)).toBe(true);
    }
  });
});
