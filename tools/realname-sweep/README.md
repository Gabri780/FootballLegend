# Real-name sweep (INFRA-04)

A Node CLI that enforces the legal release blocker: **no real club, league, or
player name may appear in a built bundle.** It fails the build (exit 1) if any
value from `src/content/internal/realNames.json` is found inside a release
artifact.

## Purpose

This is the empirical net under the ID-only dual-name content scheme. The app
routes real names (dev) vs fictional names (release) via the
`EXPO_PUBLIC_USE_REAL_NAMES` build flag (see `eas.json`). The sweep is
defense-in-depth: it catches a developer who accidentally copy-pastes a value
**from** `realNames.json` **into** source code, or any misconfiguration where a
real name reaches a bundle.

## Usage

Run **after** a bundle has been produced (e.g. after `npx expo export` populates
`dist/`):

```bash
npx expo export --platform all --output-dir dist
npm run sweep:realnames
# or directly:
node --import tsx tools/realname-sweep/sweep.ts
```

## What it scans

- **Directories:** `dist`, `android/app/build/intermediates/assets`,
  `ios/build`, `.expo/web-build`. Any `node_modules` subdirectory inside a scan
  dir is skipped. Recursion is capped at depth 8.
- **File extensions:** `.js`, `.json`, `.map`, `.html`, `.txt`, `.hbc`, `.bundle`.
  `.hbc` (Hermes bytecode) and `.bundle` (RN packager output) are included
  because **Hermes does not obfuscate string literals** — a real name embedded
  as a literal survives into the compiled bytecode and must be caught.

## Exit codes

- `0` — clean: no real name found in any scanned file.
- `1` — leak detected: prints `REAL NAME LEAK DETECTED` + offenders to stdout and
  a CI-parseable JSON payload (`{"event":"REAL_NAME_LEAK_DETECTED",...}`) to
  stderr.
- `0` **with a stderr warning** — `src/content/internal/realNames.json` is
  missing. The file is gitignored (real names never enter the repo), so on a
  fresh `npm ci` checkout it may be absent. The sweep can only protect against
  names it knows about; this trade-off is acceptable because the gitignore policy
  already guarantees the file itself cannot be in the artifact.

## When it runs in CI

In `.github/workflows/ci.yml`, the sweep runs **after** lint, typecheck, jest,
and `npx expo export --platform all` (which populates `dist/`). The
locally-exported bundle approach is chosen over downloading EAS Cloud Build
artifacts because it runs on the same GitHub Actions runner with no extra
network round-trip. EAS preview/production cloud builds (`build.yml`) produce the
final signed `.ipa`/`.apk` at a different storage location and are not re-scanned
here.

## Adding new entries

When a future plan expands `realNames.json` (e.g. the full Eredivisie roster or
the origin-country list), the sweep automatically picks up the new keys with no
code change — it reads every value at runtime.
