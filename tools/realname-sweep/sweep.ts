/**
 * Real-name sweep CLI (INFRA-04).
 *
 * Defense-in-depth against a real club / league / player name leaking into a
 * built release bundle. Reads every real-name value and grep-scans the build
 * output directories for any literal occurrence.
 *
 * INFRA-04 source of truth: the real names live in the gitignored sidecar
 * src/content/internal/realNames.private.json (NEVER in git). The tracked stub
 * src/content/internal/realNames.json is `{}`. The sweep reads the sidecar when
 * it exists (local dev → full teeth against real names); on a clean checkout
 * (CI) the sidecar is absent and the stub is empty, so the hunt set is empty and
 * the sweep exits 0 — which is correct, because no real names exist to leak.
 *
 * Canonical pattern: 01-PATTERNS.md L811-846 / 01-RESEARCH.md L1199-1225, with
 * robustness adjustments (see tools/realname-sweep/README.md):
 *   - .expo/web-build added to the scan dir list
 *   - .hbc (Hermes bytecode) + .bundle (RN packager output) added to the file regex
 *     (Hermes does NOT obfuscate string literals — real names embedded as literals
 *      survive into the bytecode and MUST be caught)
 *   - structured JSON to stderr (CI-parseable) + human-readable summary to stdout
 *   - missing realNames.json => exit 0 with a stderr warning (file is gitignored;
 *     it cannot be in the artifact, so the sweep guards against copy-paste FROM it)
 *   - recursion capped at depth 8
 *   - node_modules subdirectories inside scan dirs are skipped
 *
 * Exit codes: 0 = clean (or realNames.json missing); 1 = real-name leak detected.
 */
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

// Prefer the gitignored sidecar (real names, local dev); fall back to the tracked
// stub path (= {} on a clean checkout). The sweep's teeth come from whichever has
// content — the empty stub yields an empty hunt set (exit 0), which is correct
// because a clean checkout has no real names to leak.
const REAL_NAMES_SIDECAR = 'src/content/internal/realNames.private.json';
const REAL_NAMES_STUB = 'src/content/internal/realNames.json';
// The public (release) name dictionary legitimately ships in every bundle. Some
// of its values are intentionally identical to real names (e.g. country names
// like "Netherlands" / "Japan" are NOT trademarked and are reused verbatim), and
// its keys (e.g. "club.eredivisie.PSV") contain real-club abbreviations as
// substrings by design. Those legitimately-public strings must NOT be counted as
// leaks — otherwise the sweep can never go green even after the real names are
// correctly excluded from the bundle. We load the public dict to build an
// allow-list and only flag real names that are NOT explainable by public content.
const PUBLIC_NAMES_PATH = 'src/content/public/fictionalNames.json';
const DIRS_TO_SCAN = [
  'dist',
  'android/app/build/intermediates/assets',
  'ios/build',
  '.expo/web-build',
];
const SCAN_FILE_RE = /\.(js|json|map|html|txt|hbc|bundle)$/;
const MAX_DEPTH = 8;

interface Offender {
  file: string;
  name: string;
}

function loadJson(p: string): Record<string, string> | null {
  try {
    return JSON.parse(readFileSync(p, 'utf-8')) as Record<string, string>;
  } catch {
    return null;
  }
}

/**
 * Real names we must hunt for = real-dict VALUES that do NOT also appear as a
 * legitimately-public string (a public-dict key or value). This subtracts:
 *   - shared country names (identical in both dicts — legal to ship), and
 *   - real-club abbreviations embedded in public ID keys (e.g. "PSV" inside the
 *     public key "club.eredivisie.PSV").
 * What remains is the set of real club/league/player display names that must
 * NEVER reach a public bundle — the sweep keeps full teeth on exactly those.
 */
function leakHuntSet(
  realNames: Record<string, string>,
  publicNames: Record<string, string> | null,
): string[] {
  const publicStrings = publicNames
    ? [...Object.keys(publicNames), ...Object.values(publicNames)]
    : [];
  return Object.values(realNames).filter((name) => {
    if (typeof name !== 'string' || name.length === 0) return false;
    // Drop any real value that is a substring of (or equal to) a legitimately
    // public string — that occurrence in the bundle is explained by public content.
    return !publicStrings.some((pub) => pub.includes(name));
  });
}

function walk(dir: string, depth: number): string[] {
  if (depth > MAX_DEPTH) return [];
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  return entries.flatMap((f) => {
    if (f === 'node_modules') return [];
    const p = join(dir, f);
    let isDir: boolean;
    try {
      isDir = statSync(p).isDirectory();
    } catch {
      return [];
    }
    return isDir ? walk(p, depth + 1) : [p];
  });
}

function main(): void {
  // Sidecar first (real names, local dev), then the tracked stub (= {} on CI).
  const realNames = loadJson(REAL_NAMES_SIDECAR) ?? loadJson(REAL_NAMES_STUB);

  if (realNames === null) {
    process.stderr.write(
      `WARNING: neither ${REAL_NAMES_SIDECAR} nor ${REAL_NAMES_STUB} found ` +
        `(gitignored / absent in this checkout). The sweep can only protect against ` +
        `names it knows about; skipping. Exit 0.\n`,
    );
    process.exit(0);
  }

  const publicNames = loadJson(PUBLIC_NAMES_PATH);
  const names = leakHuntSet(realNames, publicNames);

  if (names.length === 0) {
    // Empty hunt set = the stub ({}) was used (clean checkout / CI), or every real
    // value is explainable by public content. Nothing to leak. Exit 0 explicitly.
    process.stderr.write(
      `INFO: real-name hunt set is empty (clean checkout uses the {} stub, or all ` +
        `real values are public-explainable). No real names to scan for. Exit 0.\n`,
    );
    console.log('OK: no real names to sweep for (empty hunt set).');
    process.exit(0);
  }
  const offenders: Offender[] = [];

  for (const dir of DIRS_TO_SCAN) {
    for (const file of walk(dir, 0)) {
      if (!SCAN_FILE_RE.test(file)) continue;
      let content: string;
      try {
        content = readFileSync(file, 'utf-8');
      } catch {
        continue;
      }
      for (const name of names) {
        if (content.includes(name)) offenders.push({ file, name });
      }
    }
  }

  if (offenders.length > 0) {
    // CI-parseable structured payload to stderr.
    process.stderr.write(
      JSON.stringify({ event: 'REAL_NAME_LEAK_DETECTED', count: offenders.length, offenders }) + '\n',
    );
    // Human-readable summary to stdout.
    console.error('REAL NAME LEAK DETECTED:');
    offenders.forEach((o) => console.error(`  ${o.file}: "${o.name}"`));
    process.exit(1);
  }

  console.log('OK: no real names in release bundle.');
  process.exit(0);
}

main();
