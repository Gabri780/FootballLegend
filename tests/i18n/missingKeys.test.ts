import * as fs from 'fs';
import * as path from 'path';
import common from '@/i18n/locales/en/common.json';
import ui from '@/i18n/locales/en/ui.json';
import events from '@/i18n/locales/en/events.json';
import flavor from '@/i18n/locales/en/flavor.json';
import live from '@/i18n/locales/en/live.json';

const SRC_ROOT = path.resolve(__dirname, '..', '..', 'src');

const resources: Record<string, unknown> = { common, ui, events, flavor, live };

/** Recursively collect all .ts/.tsx files under src/. */
function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Resolve a dot-notation key against a namespace resource object. */
function resolveKey(ns: string, key: string): boolean {
  const root = resources[ns];
  if (root === undefined) return false;
  let cur: unknown = root;
  for (const part of key.split('.')) {
    if (typeof cur !== 'object' || cur === null || !(part in (cur as Record<string, unknown>))) {
      return false;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'string';
}

// Matches t('ns:some.dotted.key') / t("ns:key") with optional interpolation args.
const T_CALL = /\bt\(\s*['"]([a-zA-Z]+):([a-zA-Z0-9_.]+)['"]/g;

describe('i18n missing-key audit — INFRA-03', () => {
  const files = fs.existsSync(SRC_ROOT) ? walk(SRC_ROOT) : [];

  it('has the five namespaces loaded', () => {
    expect(Object.keys(resources).sort()).toEqual(['common', 'events', 'flavor', 'live', 'ui']);
  });

  it('every t("ns:key") reference in src resolves to a string in its namespace', () => {
    const missing: string[] = [];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      let m: RegExpExecArray | null;
      T_CALL.lastIndex = 0;
      while ((m = T_CALL.exec(text)) !== null) {
        const [, ns, key] = m;
        if (!resolveKey(ns, key)) {
          missing.push(`${path.relative(SRC_ROOT, file)} -> ${ns}:${key}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
