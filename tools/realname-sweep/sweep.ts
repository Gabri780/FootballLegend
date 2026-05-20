/**
 * Real-name sweep CLI (INFRA-04).
 *
 * Defense-in-depth against a real club / league / player name leaking into a
 * built release bundle. Reads every value from src/content/internal/realNames.json
 * and grep-scans the build output directories for any literal occurrence.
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

const REAL_NAMES_PATH = 'src/content/internal/realNames.json';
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

function loadRealNames(): Record<string, string> | null {
  try {
    return JSON.parse(readFileSync(REAL_NAMES_PATH, 'utf-8')) as Record<string, string>;
  } catch {
    return null;
  }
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
  const realNames = loadRealNames();

  if (realNames === null) {
    process.stderr.write(
      `WARNING: ${REAL_NAMES_PATH} not found (gitignored / absent in this checkout). ` +
        `The sweep can only protect against names it knows about; skipping. Exit 0.\n`,
    );
    process.exit(0);
  }

  const names = Object.values(realNames).filter((n) => typeof n === 'string' && n.length > 0);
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
