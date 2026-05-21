import { writeFileSync } from 'node:fs';
import { Rng } from '../../src/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '../../src/domain/world/init';
import { tickSeason } from '../../src/domain/time/tickSeason';
import { generatePlayer } from '../../src/domain/creation/generatePlayer';
import { resolveContinental } from '../../src/domain/competitions/continental';
import { deriveClubOveralls } from '../../src/domain/world/clubStrength';
import type { Player, WorldState } from '../../src/domain/entities';
import {
  assertInvariants,
  createInvariantContext,
  ballonDorWinnerFromAwards,
} from './invariants';

/**
 * Headless balance harness (INFRA-05 / SC4). A pure-Node CLI — it imports ONLY from
 * `src/domain/` + `src/content/` (NEVER `src/ui`, `src/stores`, or
 * `src/persistence/historyStore` — SQLite breaks Node, Pitfall 5). This structurally
 * proves the domain core + the world simulation run outside React Native. CI invokes
 * it via `npm run harness:smoke` (short) and `npm run harness:long` (30y, full set).
 *
 * Per simulated year: tick one full season of the 6-league world (Big-5 + NL1),
 * resolve the continental champion, append a CSV row, and assert the FULL 7-invariant
 * INFRA-05 set. Any violation throws, exiting non-zero — the longest-running
 * protection against world-model drift (PITFALLS.md #4).
 */

const CSV_HEADER =
  'year,top_scorer_goals,table_winner_id,player_avg_age_top_league,ballon_dor_winner,continental_champion,league_order';

interface Args {
  seed: string;
  years: number;
}

function parseArgs(argv: string[]): Args {
  let seed = 'phase1-smoke';
  // INFRA-05 (D-38): the harness fast-forwards 30 in-game years by default.
  let years = 30;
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
  // Build the FULL 6-league world (Big-5 + retained NL1) — createWorld builds all
  // modeled leagues + the ROW pool + the named-star roster (02-01/02-04). Then a
  // stub user-player in NL1's AJX so tickSeason has a player to age each season.
  let state = createWorld({ rng });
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
  const ctx = createInvariantContext();

  const rows: string[] = [CSV_HEADER];
  for (let y = 0; y < years; y++) {
    const tick = tickSeason(state, player, rng);
    state = tick.state;
    player = tick.player;
    const r = tick.summary;

    // The Ballon d'Or winner for the just-finished season (invariant 5 input).
    const ballonDorWinnerId = ballonDorWinnerFromAwards(r.awards);

    // Resolve the continental champion of the season that just finished (D-15) so
    // invariant 7 has a champion to plausibility-check. Uses rng.cont (the shared
    // continental sub-stream) on the post-tick world — harness-only, never persisted.
    const continentalSeason = y + 1; // the finished season (createWorld starts at 1)
    const continental = resolveContinental(state, continentalSeason, rng.cont);
    const continentalChampionId = continental.champion;

    // Per-league strength order (descending mean club overall) for the CSV.
    const overalls = deriveClubOveralls(state);
    const order = Object.entries(state.leagues)
      .map(([id, l]) => {
        const vals = l.clubs.map((c) => overalls[c] ?? 0);
        const mean = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
        return { id, mean };
      })
      .sort((a, b) => (b.mean !== a.mean ? b.mean - a.mean : a.id.localeCompare(b.id)))
      .map((m) => m.id)
      .join('|');

    rows.push(
      `${y},${r.topScorerGoals},${r.tableWinnerId},${r.avgAgeTopLeague},${ballonDorWinnerId},${continentalChampionId},${order}`,
    );

    assertInvariants({
      state,
      player,
      year: y,
      ballonDorWinnerId,
      continentalChampionId,
      ctx,
    });
  }

  writeFileSync(`balance-sim-${seed}-${years}y.csv`, rows.join('\n'));
  // rows includes the header, so data rows = rows.length - 1.
  console.log(`OK: ${years} years, ${rows.length - 1} rows written.`);
}

main();
