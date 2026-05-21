/**
 * 03-08 Task 2 — the RN-safe authored-event corpus loader (Gap 1 closure).
 *
 * React Native cannot `fs`-read JSON at runtime and cannot import from `tools/`, so
 * the Node loader (tools/content-validate/loadEvents.ts) is unusable in the app
 * bundle. This module statically `import`s the 12 corpus JSON files — the SAME
 * pattern src/content/leagueProvider.ts uses — so Metro bundles them, then flattens
 * + Zod-parses each event via `EventDef.parse` (mirroring tools/balance-sim/run.ts:98).
 *
 * The concatenation order is BYTE-IDENTICAL to the Node loader's stable order
 * (EVENT_SYSTEM_DIRS order relationships -> money -> image -> health, then filename
 * order within each system) so the wired corpus equals the harness corpus exactly.
 *
 * Tampering mitigation (T-03-08-01): EventDef.parse() runs at LOAD time, so an
 * unknown DSL verb / malformed event throws here rather than silently executing —
 * the SC5 injection-proof guarantee at runtime, not just in the validate CLI.
 *
 * PURE bundle-safe module: imports ONLY the JSON arrays + the EventDef schema. No
 * node:fs / node:path, no `tools/` import, no stores/ui/persistence-runtime imports
 * (eslint-plugin-boundaries: src/content stays bundle-safe).
 */
import { EventDef, type EventDefT } from '@/domain/events/eventDef';

// relationships (filename order: affair, divorce, family)
import relAffair from './relationships/affair.json';
import relDivorce from './relationships/divorce.json';
import relFamily from './relationships/family.json';
// money (filename order: assets, investments, sponsors)
import moneyAssets from './money/assets.json';
import moneyInvestments from './money/investments.json';
import moneySponsors from './money/sponsors.json';
// image (filename order: beef, press, scandal)
import imageBeef from './image/beef.json';
import imagePress from './image/press.json';
import imageScandal from './image/scandal.json';
// health (filename order: injury, lifestyle, surgery)
import healthInjury from './health/injury.json';
import healthLifestyle from './health/lifestyle.json';
import healthSurgery from './health/surgery.json';

/**
 * The 12 raw corpus arrays in the EXACT stable order the Node loader produces
 * (system-dir order, then filename order). Each entry is a JSON array of raw,
 * un-parsed event objects authored under src/content/events/<system>/<file>.json.
 */
const RAW_CORPUS: unknown[][] = [
  relAffair as unknown[],
  relDivorce as unknown[],
  relFamily as unknown[],
  moneyAssets as unknown[],
  moneyInvestments as unknown[],
  moneySponsors as unknown[],
  imageBeef as unknown[],
  imagePress as unknown[],
  imageScandal as unknown[],
  healthInjury as unknown[],
  healthLifestyle as unknown[],
  healthSurgery as unknown[],
];

/** Module-level memo — parse the corpus once (it never changes within a session). */
let memo: EventDefT[] | null = null;

/**
 * Load + Zod-validate the full authored event corpus for the LIVE app bundle.
 * Flattens the 12 statically-imported arrays in stable order and runs
 * `EventDef.parse` on each raw event (mirrors the harness + validate CLI). Throws
 * on the first malformed event (fail-fast at load — T-03-08-01).
 */
export function loadEventCorpus(): EventDefT[] {
  if (memo !== null) return memo;
  const out: EventDefT[] = [];
  for (const arr of RAW_CORPUS) {
    for (const raw of arr) {
      out.push(EventDef.parse(raw));
    }
  }
  memo = out;
  return out;
}
