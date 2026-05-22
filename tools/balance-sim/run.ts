import { writeFileSync } from 'node:fs';
import { Rng } from '../../src/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '../../src/domain/world/init';
import { tickSeason } from '../../src/domain/time/tickSeason';
import { generatePlayer } from '../../src/domain/creation/generatePlayer';
import { resolveContinental } from '../../src/domain/competitions/continental';
import { deriveClubOveralls } from '../../src/domain/world/clubStrength';
import type { Player, WorldState } from '../../src/domain/entities';
import { seedLifeState } from '../../src/domain/life/createLife';
import { runLifeBeat } from '../../src/domain/events/engine';
import { applyEffects } from '../../src/domain/events/apply';
import { settleMonth, type LifestyleTag } from '../../src/domain/life/money/ledger';
import { tickSponsors } from '../../src/domain/life/image/sponsors';
import { EventDef, type EventDefT } from '../../src/domain/events/eventDef';
import { loadEvents } from '../content-validate/loadEvents';
import type { LifeStateV3T, PlayerV1T, WorldStateV2T } from '../../src/persistence/schema';
import {
  assertInvariants,
  createInvariantContext,
  ballonDorWinnerFromAwards,
  assertLifeInvariants,
  assertLifeMeters,
  createLifeInvariantContext,
  assertLiveVsAggregateConsistency,
  SC5_DEFAULT_PROFILES,
  SC5_MATCH_COUNT,
  type LifeInvariantContext,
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

// ---------------------------------------------------------------------------
// Phase-3 LIFE sweep (CD-06 — SC2 ruin reachability + SC4 injury sanity). Drives
// `runLifeBeat` headlessly per season over a 30y multi-seed sweep, threading the
// shared event corpus + the monthly ledger. Imports src/domain ONLY (+ the pure
// loadEvents helper) — NEVER stores/ui/persistence-runtime (boundary preserved).
// ---------------------------------------------------------------------------

/** ~10 monthly life beats per season (the MONTHLY life clock, D-01). */
const BEATS_PER_SEASON = 10;

/** Load + Zod-parse the shipped corpus once (the same defs the app loads). */
function loadCorpus(): EventDefT[] {
  return loadEvents().map(({ raw }) => EventDef.parse(raw));
}

/**
 * A "reckless" career archetype (the ruin-pressure minority): modest wage, lavish
 * spending, risky major-event choices, a high-jealousy child-wanting partner (the
 * divorce path). The PRUDENT majority earns well, spends within means, and takes
 * the safe choice — so ruin is REACHABLE (the reckless quarter) but NOT ubiquitous
 * (the prudent majority stays solvent). This deterministic 1-in-4 split is the
 * Pitfall-3 oracle spread; the magnitudes themselves are the 03-03 constants.
 */
function isReckless(seedIndex: number): boolean {
  return seedIndex % 4 === 0;
}

/**
 * Derive a lifestyle burn tag from a seed: reckless careers live lavishly (ruin
 * pressure); prudent careers live normally (most stay solvent). A `partied_recently`
 * flag bumps a prudent player to lavish for that beat only.
 */
function lifestyleForSeed(seedIndex: number, life: LifeStateV3T): LifestyleTag {
  if (isReckless(seedIndex)) return 'lavish';
  if (life.flags.partied_recently) return 'lavish';
  return 'normal';
}

/**
 * Run the multi-seed life sweep + assert the three life invariants. A seed whose
 * career spends lavishly on a modest wage, takes risky major-event choices, and
 * weathers a divorce/investment chain can reach ruin (netWorth <= 0); most do not.
 */
function lifeSweep(baseSeed: string, years: number): LifeInvariantContext {
  const ctx = createLifeInvariantContext();
  const corpus = loadCorpus();
  const SEEDS = 16;
  const world = {} as unknown as WorldStateV2T;

  for (let s = 0; s < SEEDS; s++) {
    const seed = `${baseSeed}-life-${s}`;
    const rng = new Rng(seed);
    const reckless = isReckless(s);
    // Reckless careers earn modestly (a lavish lifestyle bites → ruin pressure); the
    // prudent majority earn a top wage that comfortably outpaces a normal lifestyle.
    const weeklyWage = reckless ? 40_000 : 140_000;
    const stubPlayer = {
      contract: { weeklyWage, signingBonus: 250_000, clubId: 'club.eredivisie.AJX' },
    } as unknown as PlayerV1T;
    let life = seedLifeState(seed, stubPlayer);
    // A married, child-wanting partner makes the divorce + children arcs reachable.
    // RECKLESS seeds get a HIGH-jealousy partner (the divorce gate jealousy>=60
    // opens → the court-battle ruin path); prudent married seeds get a low-jealousy,
    // loyal partner so divorce stays rare for them.
    const married = s % 2 === 0;
    if (married) {
      life = {
        ...life,
        flags: { ...life.flags, married: true },
        relationships: {
          ...life.relationships,
          partner: {
            nameKey: null,
            rawName: 'Partner',
            affection: 80,
            fame: 50,
            spend: reckless ? 80 : 40,
            personality: reckless ? 'jealous' : 'homebody',
            wantsChildren: true,
            jealousy: reckless ? 75 : 25,
            loyalty: reckless ? 40 : 90,
          },
        },
      };
    }

    let age = 24;
    let ruined = false;
    const country = 'country.NL';

    for (let y = 0; y < years; y++) {
      let injuredThisSeason = false;
      for (let b = 0; b < BEATS_PER_SEASON; b++) {
        const player = { age, positionId: 'ST', minutesPlayed: 0 } as unknown as PlayerV1T;

        // (1) Monthly ledger settlement (D-18) — wage take-home − lifestyle burn −
        //     upkeep. A lavish burn on a modest wage trends netWorth down (ruin).
        const lifestyle = lifestyleForSeed(s, life);
        const settlement = settleMonth(life.money, country, { lifestyle });
        const sponsorTick = tickSponsors(life.money.sponsors);
        life = {
          ...life,
          money: { ...life.money, netWorth: settlement.netWorth, sponsors: sponsorTick.active },
        };

        // (2) The shared engine beat — selects + auto-resolves minors, returns majors.
        const beat = runLifeBeat(life, player, world, rng, corpus);
        life = beat.life;

        // (3) Resolve majors headlessly. RECKLESS seeds take the LAST choice (the
        //     riskier "fight it in court" / "go all in" path → ruin pressure); the
        //     prudent majority take the first (safe) choice → most stay solvent
        //     (Pitfall 3 — ruin reachable but not ubiquitous).
        for (const interrupt of beat.interrupts) {
          const choices = interrupt.def.choices;
          const choice = reckless ? choices[choices.length - 1] : choices[0];
          const res = applyEffects(life, choice.effects, rng.lifeRoll, { beatIndex: life.beatIndex });
          life = res.life;
        }

        if (life.health.injury !== null) injuredThisSeason = true;
        if (life.money.netWorth <= 0) ruined = true;

        // (4) Injury recovery — the real app heals an injury as matchdays elapse
        //     (recoveryMatchdaysRemaining ticks down on the matchday loop). The
        //     headless harness models the same decay per life beat so an injury is a
        //     bounded ABSENCE, not a permanent state (else every season reads as
        //     injured → 100%). ~4 matchdays elapse per monthly life beat.
        if (life.health.injury !== null) {
          const remaining = life.health.injury.recoveryMatchdaysRemaining - 4;
          life = {
            ...life,
            health: {
              ...life.health,
              injury: remaining > 0 ? { ...life.health.injury, recoveryMatchdaysRemaining: remaining } : null,
            },
          };
        }

        // (L2) Per-beat meter sanity — no NaN / OOB on any meter.
        assertLifeMeters(
          {
            reputation: life.image.reputation,
            mental: life.health.mental,
            proneness: life.health.proneness,
            netWorth: life.money.netWorth,
          },
          seed,
          life.beatIndex,
        );
      }
      ctx.playerSeasons++;
      if (injuredThisSeason) ctx.injuredPlayerSeasons++;
      age++;
    }

    ctx.seeds++;
    if (ruined) ctx.ruinedSeeds++;
  }

  assertLifeInvariants(ctx);
  return ctx;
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

  // Phase-3 life sweep — drive runLifeBeat over a 30y multi-seed sweep + assert the
  // three life invariants (SC2 ruin reachability + SC4 injury sanity + meter bounds).
  const life = lifeSweep(seed, years);
  const ruinPct = ((life.ruinedSeeds / life.seeds) * 100).toFixed(0);
  const injPct = ((life.injuredPlayerSeasons / life.playerSeasons) * 100).toFixed(1);
  console.log(
    `OK life: ${life.seeds} seeds, ruin ${life.ruinedSeeds}/${life.seeds} (${ruinPct}%), ` +
      `injury ${injPct}% of player-seasons. Life invariants pass (SC2/SC4).`,
  );

  // Phase-5 SC5 (CD-07) — the aggregate-vs-live distribution comparison. NOT a
  // per-year invariant: it samples 1000 synthetic KO matches for each held-constant
  // profile (attacker + defender) and band-asserts the live synthesized PlayerLineV1
  // goal/assist/rating distributions match the aggregate resolvePlayerLine path. Run
  // ONCE per harness run (after the season loops). The hybrid model (D-05) makes the
  // SCORELINE consistent by construction; this proves the SYNTHESIZED line (CD-02 /
  // D-09) stays statistically consistent — a divergent synthesizeLine fails the long
  // harness in CI (T-05-11). Domain-only imports (Pitfall 5 — no SQLite/UI/stores).
  assertLiveVsAggregateConsistency({ seed, profiles: SC5_DEFAULT_PROFILES });
  console.log(
    `OK SC5: ${SC5_MATCH_COUNT} matches × ${SC5_DEFAULT_PROFILES.length} profiles — ` +
      `aggregate-vs-live PlayerLineV1 goal/assist/rating distributions consistent (CD-07).`,
  );
}

main();
