// jest-expo preset. Intentionally NO `roots` or `testMatch` keys: leaving them at
// the jest-expo defaults means ALL **/*.test.ts(x) under the repo are collected
// by the default glob, so later plans' tests (01-05 golden + integration) are
// covered by Plan 02's `npm test` step with no per-plan CI edits.
//
// INFRA-04 real-name sidecar redirect (mirrors metro.config.js): when
// EXPO_PUBLIC_USE_REAL_NAMES === 'true' AND a *.private.json sidecar exists on
// disk, redirect the tracked internal/<x>.json stub → the gitignored sidecar so
// tests run against real names locally. With the flag off (CI default) NO mapping
// is added, so jest resolves the committed real-name-free stubs and CI passes on a
// clean checkout with the sidecars absent.
const fs = require('fs');
const path = require('path');

const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';

const internalSidecarMappers = {};
if (USE_REAL) {
  // Map each tracked internal stub to its sidecar IFF the sidecar exists. The
  // moduleNameMapper key matches the resolved absolute file path that jest-resolve
  // produces for the static `./internal/<x>.json` import; anchoring on the
  // internal/ segment + exact stub filename keeps the redirect surgical.
  const stubs = [
    ['realNames.json', 'realNames.private.json'],
    ['countries.json', 'countries.private.json'],
    [path.join('leagues', 'eredivisie.real.json'), path.join('leagues', 'eredivisie.real.private.json')],
    // 02-01 — the 5 new Big-5 leagues + the ROW pool follow the same stub/sidecar
    // redirect (mirrors metro.config.js's generic internal/<x>.json -> sidecar).
    [path.join('leagues', 'eng.real.json'), path.join('leagues', 'eng.real.private.json')],
    [path.join('leagues', 'esp.real.json'), path.join('leagues', 'esp.real.private.json')],
    [path.join('leagues', 'ita.real.json'), path.join('leagues', 'ita.real.private.json')],
    [path.join('leagues', 'ger.real.json'), path.join('leagues', 'ger.real.private.json')],
    [path.join('leagues', 'fra.real.json'), path.join('leagues', 'fra.real.private.json')],
    ['rowClubs.real.json', 'rowClubs.real.private.json'],
    // 02-04 — the named-star real-name stub follows the same stub/sidecar redirect.
    ['namedStars.real.json', 'namedStars.real.private.json'],
  ];
  const internalDir = path.resolve(__dirname, 'src', 'content', 'internal');
  for (const [stub, sidecar] of stubs) {
    const sidecarAbs = path.join(internalDir, sidecar);
    if (fs.existsSync(sidecarAbs)) {
      // Escape for regex; match the stub path ending (handles both / and \ via [\\/]).
      const tail = stub.split(/[\\/]/).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\\\/]');
      internalSidecarMappers[`(.*)[\\\\/]internal[\\\\/]${tail}$`] = sidecarAbs.replace(/\\/g, '\\\\');
    }
  }
}

module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/', '/\\.claude/'],
  moduleNameMapper: {
    ...internalSidecarMappers,
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|lucide-react-native))',
  ],
};
