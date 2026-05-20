// Metro config — INFRA-04 real-name exclusion (legal release blocker).
//
// PROBLEM: contentProvider.ts imports `./internal/realNames.json`. Metro
// statically bundles every resolvable import REGARDLESS of any runtime
// `process.env.EXPO_PUBLIC_USE_REAL_NAMES` branch — the env flag only selects
// which already-bundled dict is read at runtime, it does NOT keep the unread
// one out of the bundle. Because Hermes does not obfuscate string literals,
// the real names embedded in realNames.json survive verbatim into the release
// .hbc bytecode and trip the real-name sweep. A lazy `require()` does not help:
// Metro still resolves and bundles statically-resolvable requires.
//
// FIX: a custom `resolver.resolveRequest`. When real names are disabled
// (EXPO_PUBLIC_USE_REAL_NAMES !== 'true'), ANY module request that resolves to
// a path under `src/content/internal/` is redirected to `src/content/emptyNames.js`
// (an empty `{}` stub). Metro then never even reaches realNames.json, so nothing
// from the internal real-name pack enters the bundle. This also gracefully
// handles the gitignored-absence case (internal/ missing on `npm ci`): the
// redirect fires before Metro tries to stat the missing file.
//
// In dev (EXPO_PUBLIC_USE_REAL_NAMES === 'true'), the redirect is inert and the
// default resolver loads realNames.json normally — dev real names preserved.

const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

const USE_REAL = process.env.EXPO_PUBLIC_USE_REAL_NAMES === 'true';

// Absolute path to the gitignored internal real-name pack and the empty stub.
const INTERNAL_DIR = path.resolve(__dirname, 'src', 'content', 'internal') + path.sep;
const EMPTY_STUB = path.resolve(__dirname, 'src', 'content', 'emptyNames.js');

if (!USE_REAL) {
  const upstreamResolveRequest = config.resolver.resolveRequest;
  const emptyStubResolution = { type: 'sourceFile', filePath: EMPTY_STUB };

  config.resolver.resolveRequest = (context, moduleName, platform) => {
    // Fast path #1 — redirect by REQUEST shape, BEFORE attempting to resolve.
    // This is essential for the gitignored-absence case: on a fresh `npm ci`
    // checkout src/content/internal/** does not exist, so resolving the request
    // would THROW. We detect the internal target from the request itself and
    // short-circuit to the stub without ever touching the (missing) file.
    //   - relative: './internal/realNames.json' from a src/content/* origin
    //   - aliased:  '@/content/internal/...' (babel module-resolver alias)
    const normalized = moduleName.replace(/\\/g, '/');
    const fromInternalRelative =
      /(^|\/)internal\//.test(normalized) &&
      path.resolve(path.dirname(context.originModulePath), moduleName).startsWith(INTERNAL_DIR);
    const fromInternalAliased = /(^|\/)content\/internal\//.test(normalized);

    if (fromInternalRelative || fromInternalAliased) {
      return emptyStubResolution;
    }

    // Default resolution for everything else.
    const resolution =
      typeof upstreamResolveRequest === 'function'
        ? upstreamResolveRequest(context, moduleName, platform)
        : context.resolveRequest(context, moduleName, platform);

    // Fast path #2 — belt-and-suspenders: if anything still resolved to a file
    // physically inside src/content/internal/, redirect it to the stub too.
    if (
      resolution &&
      resolution.type === 'sourceFile' &&
      typeof resolution.filePath === 'string' &&
      path.resolve(resolution.filePath).startsWith(INTERNAL_DIR)
    ) {
      return emptyStubResolution;
    }

    return resolution;
  };
}

module.exports = config;
