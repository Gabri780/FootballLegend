// Metro config — INFRA-04 real-name exclusion (legal release blocker).
//
// SCHEME: "stubs + sidecars, real names NEVER in git".
//
// Every static import under src/content/internal/ resolves to a TRACKED,
// real-name-FREE stub committed at the imported path:
//   - internal/realNames.json                 → {}
//   - internal/countries.json                 → {}
//   - internal/leagues/eredivisie.real.json   → ID-only league metadata
// These stubs are in git, so a clean checkout (CI / fresh `npm ci`) resolves
// every import — lint, tsc, jest, and `expo export` all succeed, and a public
// build bundles only the empty/ID-only stub. Hermes does not obfuscate string
// literals, so keeping real names out of the bundled module is what keeps them
// out of the .hbc bytecode (and out of the real-name sweep's reach).
//
// The actual real-name data lives in gitignored *.private.json SIDECARS next to
// each stub (local dev only):
//   - internal/realNames.private.json
//   - internal/countries.private.json
//   - internal/leagues/eredivisie.real.private.json
//
// REDIRECT: when EXPO_PUBLIC_USE_REAL_NAMES === 'true' AND the matching
// *.private.json sidecar exists on disk, this resolver redirects the
// internal/<x>.json import → internal/<x>.private.json (dev gets real names).
// Otherwise the default resolver loads the committed stub. Net effect:
//   - release / public / CI builds (flag off, or sidecar absent): empty/ID-only
//     stub → zero real names enter the bundle.
//   - internal / dev builds (flag on, sidecars present): real names from the
//     gitignored sidecars, never from git.

const { getDefaultConfig } = require('expo/metro-config');
const fs = require('fs');
const path = require('path');

const config = getDefaultConfig(__dirname);

const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';

// Absolute path to the gitignored internal real-name pack.
const INTERNAL_DIR = path.resolve(__dirname, 'src', 'content', 'internal') + path.sep;

// Map a resolved `internal/<x>.json` stub path to its `<x>.private.json` sidecar.
// Returns the sidecar path if the request targets a tracked .json stub AND the
// sidecar exists on disk; otherwise null (caller falls through to the stub).
function sidecarFor(absJsonPath) {
  if (!absJsonPath.startsWith(INTERNAL_DIR)) return null;
  if (!absJsonPath.endsWith('.json') || absJsonPath.endsWith('.private.json')) return null;
  const sidecar = absJsonPath.slice(0, -'.json'.length) + '.private.json';
  return fs.existsSync(sidecar) ? sidecar : null;
}

if (USE_REAL) {
  const upstreamResolveRequest = config.resolver.resolveRequest;

  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const resolution =
      typeof upstreamResolveRequest === 'function'
        ? upstreamResolveRequest(context, moduleName, platform)
        : context.resolveRequest(context, moduleName, platform);

    // Redirect a resolved internal stub .json → its real-name sidecar (dev only).
    if (
      resolution &&
      resolution.type === 'sourceFile' &&
      typeof resolution.filePath === 'string'
    ) {
      const sidecar = sidecarFor(path.resolve(resolution.filePath));
      if (sidecar) {
        return { type: 'sourceFile', filePath: sidecar };
      }
    }

    return resolution;
  };
}

module.exports = config;
