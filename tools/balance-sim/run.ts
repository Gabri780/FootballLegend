import { writeFileSync } from 'node:fs';
import { Rng } from '../../src/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '../../src/domain/world/init';
import { tickSeason } from '../../src/domain/time/tickSeason';
import { generatePlayer } from '../../src/domain/creation/generatePlayer';
import type { Player, WorldState } from '../../src/domain/entities';
import { assertInvariants } from './invariants';

/**
 * Headless balance harness (CD-05 / SC4). A pure-Node CLI — it imports ONLY from
 * `src/domain/` (never `src/ui`, `src/stores`, or `src/persistence/mmkv*`), which
 * structurally proves the domain core runs outside React Native. CI invokes it via
 * `npm run harness:smoke`; see ./README.md for usage, exit codes, and the Phase-2
 * invariant additions deferred to INFRA-05.
 *
 * Per simulated year: tick one full season, append a CSV row, assert the three
 * Phase-1 smoke invariants. Any violation throws, exiting non-zero — the longest-
 * running Phase-1 protection against world-model drift (PITFALLS.md #4).
 */

const CSV_HEADER = 'year,top_scorer_goals,table_winner_id,player_avg_age_top_league';

interface Args {
  seed: string;
  years: number;
}

function parseArgs(argv: string[]): Args {
  let seed = 'phase1-smoke';
  let years = 10;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--seed' && argv[i + 1] !== undefined) {
      seed = argv[i + 1];
      i++;
    } else if (argv[i] === '--years' && argv[i + 1] !== undefined) {
      years = Number.parseInt(argv[i + 1], 10);
      i++;
    }
  }
  if (!Number.isInteger(years) || years < 1) {
    throw new Error(`--years must be a positive integer, got "${years}"`);
  }
  return { seed, years };
}

function buildInitialState(seed: string, rng: Rng): { state: WorldState; player: Player } {
  // Build the world first (consumes rng.world for NPC squads), then a stub
  // user-player. The harness doesn't need a "real" career — just SOMETHING in the
  // player slot so tickSeason has a player to apply the EOS delta to.
  let state = createWorld({ leagueId: 'NL1', rng });
  const clubId = 'club.eredivisie.AJX';
  const player = generatePlayer({
    seed,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.NL',
    clubId,
    rawName: 'Harness Tester',
    rng,
  });
  state = insertPlayerIntoSquad(state, player, clubId);
  return { state, player };
}

function main(): void {
  const { seed, years } = parseArgs(process.argv.slice(2));
  const rng = new Rng(seed);

  let { state, player } = buildInitialState(seed, rng);

  const rows: string[] = [CSV_HEADER];
  for (let y = 0; y < years; y++) {
    const tick = tickSeason(state, player, rng);
    state = tick.state;
    player = tick.player;
    const r = tick.summary;
    rows.push(`${y},${r.topScorerGoals},${r.tableWinnerId},${r.avgAgeTopLeague}`);
    assertInvariants(state, player, y);
  }

  writeFileSync(`balance-sim-${seed}-${years}y.csv`, rows.join('\n'));
  // rows includes the header, so data rows = rows.length - 1.
  console.log(`OK: ${years} years, ${rows.length - 1} rows written.`);
}

main();
