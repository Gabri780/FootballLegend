// INFRA-04 — release-build stub for src/content/internal/** real-name modules.
//
// When EXPO_PUBLIC_USE_REAL_NAMES !== 'true', metro.config.js's
// resolver.resolveRequest redirects ANY import that resolves under
// src/content/internal/** to this module. That guarantees Metro never
// statically bundles realNames.json (or any other internal real-name data)
// into the Hermes bytecode for public/release builds — Hermes does not
// obfuscate string literals, so a bundled real name would survive verbatim
// into the .hbc and trip the real-name sweep (a legal release blocker).
//
// It also covers the gitignored-absence case: src/content/internal/** is
// gitignored, so on a fresh `npm ci` checkout realNames.json does not exist.
// The redirect resolves to THIS module instead of failing the build, so a
// public build with no internal pack on disk still bundles cleanly.
//
// This file lives OUTSIDE the gitignored src/content/internal/** glob so it is
// tracked in git and ships in every build. It contains NO real names — an empty
// object is all that is required; contentProvider falls back to
// fictionalNames.json whenever the active dict is empty.
module.exports = {};
