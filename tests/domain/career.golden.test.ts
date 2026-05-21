import * as fs from 'node:fs';
import * as path from 'node:path';
import { Rng } from '@/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { tickMatchday } from '@/domain/time/tickMatchday';
import { tickSeason } from '@/domain/time/tickSeason';
import { endOfSeasonDelta } from '@/domain/progression/endOfSeasonDelta';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { seedLifeState } from '@/domain/life/createLife';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { canonicalize } from '@/persistence/checksum';
import { SaveEnvelope } from '@/persistence/schema';
import type { LeagueState, MatchResult, Player, WorldState } from '@/domain/entities';
import type { SaveEnvelopeT } from '@/persistence/schema';

/**
 * SC5 — full-career determinism golden test (Phase 1 Success Criterion 5).
 *
 * Two seeded careers with identical seed + identical choices MUST produce
 * byte-identical outcomes. This test runs ONE full season (34 matchdays + the
 * end-of-season aging delta) from a fixed seed + fixed creation choices,
 * serializes the resulting SaveEnvelope, and asserts it equals a committed
 * frozen fixture. ANY future change to match math, RNG consumption order, NPC
 * generation, or the EOS delta that introduces a non-determinism leak breaks
 * this test — blocking the merge.
 *
 * The committed fixture (`tests/fixtures/career-golden-snapshot.json`) is the
 * load-bearing reference. Regenerating it is a deliberate maintainer act that
 * MUST be documented in the accompanying SUMMARY note (T-05-01 process control).
 */

const GOLDEN_SEED = 'phase1-career-golden';
const FIXTURE_PATH = path.join(__dirname, '..', 'fixtures', 'career-golden-snapshot.json');

// Deterministic checksum mirroring the test-mock of expo-crypto's SHA-256 digest
// (see tests/setup.ts). Keeping the hash in-test keeps the golden serialization
// fully synchronous + reproducible without awaiting the native crypto module.
function checksumOf(payload: unknown): string {
  const data = canonicalize(payload);
  let h = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    h ^= data.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0').repeat(8).slice(0, 64);
}

/**
 * Run a full season from `seed` with fixed creation choices, then serialize the
 * resulting domain state into a validated SaveEnvelope. Pure + deterministic.
 */
function simulateFullSeason(seed: string): SaveEnvelopeT {
  const rng = new Rng(seed);

  // (1) Build the multi-league world (consumes rng.world for NPC squads — NL1 is
  //     generated first, so its squads + the rng.match stream are byte-identical
  //     to the Phase-1 single-league path).
  let state: WorldState = createWorld({ rng });

  // (2) Generate the user-player deterministically + insert into their club.
  const clubId = 'club.eredivisie.AJX';
  const player = generatePlayer({
    seed,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.NL',
    clubId,
    rawName: 'Golden Tester',
    rng,
  });
  state = insertPlayerIntoSquad(state, player, clubId);

  // (3) Tick all 34 matchdays of NL1's season (the player's league), folding the
  //     player-relevant results into the world-level matchHistory (D-35).
  let nl1: LeagueState = state.leagues.NL1;
  const playerMatches: MatchResult[] = [];
  const matchdays = nl1.calendar.matchdaysPerSeason;
  for (let week = 0; week < matchdays; week++) {
    const tick = tickMatchday(nl1, rng, player.id);
    nl1 = tick.league;
    for (const r of tick.results) {
      if (r.playerLine && r.playerLine.playerId === player.id) playerMatches.push(r);
    }
  }
  state = {
    ...state,
    leagues: { ...state.leagues, NL1: nl1 },
    matchHistory: [...state.matchHistory, ...playerMatches],
  };

  // (4) Apply the end-of-season aging delta + decrement the contract — the same
  //     season-boundary work advanceMatchday performs at week 34.
  const playerMinutes = playerMatches.reduce((sum, r) => sum + (r.playerLine?.minutes ?? 0), 0);
  const eos = endOfSeasonDelta({ player, seasonMinutes: playerMinutes, rng: rng.world });
  const finalPlayer = {
    ...player,
    attributes: eos.newAttributes,
    ovr: eos.newOvr,
    contract: { ...player.contract, yearsRemaining: player.contract.yearsRemaining - 1 },
  };

  // (5) Serialize into a SaveEnvelope (round-tripped through Zod for validation).
  // 03-05 — re-frozen ADDITIVELY to v3: the seeded `life` block is appended (the
  // CD-04 creation baselines via seedLifeState). seedLifeState draws ONLY the
  // NAME-DERIVED life sub-streams (rng.mental / rng.injuryRoll), which consume ZERO
  // base-stream values — so rngState (baseState) AND the match/world/player slices
  // are byte-identical to the prior v2 fixture; ONLY the additive `life` block + the
  // new checksum differ. Any non-life drift here means a stream leaked (fix it,
  // never mask). The life block is the SEEDED creation state (beatIndex 0) — the
  // determinism guarantee now covers the four life systems too (SC5 incl life).
  const life = seedLifeState(seed, finalPlayer);
  const payload = {
    rngSeed: seed,
    rngState: rng.snapshot(),
    player: finalPlayer,
    world: toPersistedWorld(state),
    life,
    careerLog: [],
    currentDate: { season: nl1.calendar.season, week: nl1.calendar.week },
  };
  const envelope: SaveEnvelopeT = {
    schemaVersion: 3,
    checksum: checksumOf(payload),
    payload,
  };
  // Validate against the schema so the fixture is a real, parseable SaveEnvelope.
  return SaveEnvelope.parse(envelope);
}

describe('SC5: career determinism golden test', () => {
  it('full-season outcome matches the committed golden snapshot', () => {
    const result = simulateFullSeason(GOLDEN_SEED);

    // Bootstrap: on the first ever run the fixture does not exist. Write it and
    // fail loudly so a maintainer re-runs to verify against the frozen reference.
    if (!fs.existsSync(FIXTURE_PATH)) {
      fs.writeFileSync(FIXTURE_PATH, JSON.stringify(result, null, 2));
      throw new Error(
        'Generated initial fixture (career-golden-snapshot.json) — re-run test to verify.',
      );
    }

    const expected = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
    expect(canonicalize(result)).toEqual(canonicalize(expected));
  });

  it('two seeded runs produce byte-identical results (same-process determinism)', () => {
    const a = simulateFullSeason(GOLDEN_SEED);
    const b = simulateFullSeason(GOLDEN_SEED);
    expect(canonicalize(a)).toEqual(canonicalize(b));
  });

  it('a different seed produces a different outcome (the seed actually matters)', () => {
    const golden = simulateFullSeason(GOLDEN_SEED);
    const other = simulateFullSeason('phase1-career-other');
    expect(canonicalize(golden)).not.toEqual(canonicalize(other));
  });

  // 03-05 — SC5 incl life: the additive `life` block is itself deterministic from
  // the seed (seedLifeState draws name-derived sub-streams), so re-running the same
  // seed reproduces the IDENTICAL life state, and a different seed produces a
  // different one. This pins the four-life-systems slice into the determinism gate.
  it('the same seed reproduces the identical life block (SC5 incl life)', () => {
    const a = simulateFullSeason(GOLDEN_SEED);
    const b = simulateFullSeason(GOLDEN_SEED);
    if (a.schemaVersion !== 3 || b.schemaVersion !== 3) throw new Error('expected v3 envelope');
    expect(canonicalize(a.payload.life)).toEqual(canonicalize(b.payload.life));
    // The frozen fixture's life block is the reference (re-frozen additively).
    const expected = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
    expect(canonicalize(a.payload.life)).toEqual(canonicalize(expected.payload.life));
  });

  it('a different seed produces a different life block', () => {
    const golden = simulateFullSeason(GOLDEN_SEED);
    const other = simulateFullSeason('phase1-career-other');
    if (golden.schemaVersion !== 3 || other.schemaVersion !== 3) {
      throw new Error('expected v3 envelope');
    }
    expect(canonicalize(golden.payload.life)).not.toEqual(canonicalize(other.payload.life));
  });
});

// ---------------------------------------------------------------------------
// SC5 (extended) — MULTI-LEAGUE full-world determinism golden (02-05 / D-38).
//
// The Phase-1 golden above ticks only NL1's matchdays. This extends SC5 to the
// FULL v2 living world: one `tickSeason` ticks ALL 6 modeled leagues, resolves
// every domestic cup, computes the four awards, evolves every club's overall, ages
// the world + backfills newgens, and applies the user's EOS delta. Two identical
// seeds MUST produce a byte-identical multi-league career; the frozen fixture
// guards against ANY future non-determinism leak across the whole world tick.
// ---------------------------------------------------------------------------

const MULTI_SEED = 'phase2-multileague-golden';
const MULTI_FIXTURE_PATH = path.join(
  __dirname,
  '..',
  'fixtures',
  'career-multileague-golden-snapshot.json',
);

/**
 * Run ONE full season across the entire 6-league world via tickSeason, then
 * serialize the resulting world (flattened via toPersistedWorld so Calendar class
 * instances become plain objects) + the user-player + the season summary into a
 * canonical, deterministic snapshot object. Pure + deterministic from the seed.
 */
function simulateMultiLeagueSeason(seed: string): unknown {
  const rng = new Rng(seed);
  let state: WorldState = createWorld({ rng });
  const clubId = 'club.eredivisie.AJX';
  const player = generatePlayer({
    seed,
    position: 'ST',
    specialty: 'Finisher',
    countryId: 'country.NL',
    clubId,
    rawName: 'Multi Tester',
    rng,
  });
  state = insertPlayerIntoSquad(state, player, clubId);

  const tick = tickSeason(state, player, rng);
  const finalPlayer: Player = tick.player;

  // Canonical, fully-serializable snapshot: the persisted world shape + the
  // post-EOS player + the season summary + the final RNG snapshot. tickSeason
  // returns a live WorldState (Calendar instances) — flatten it for serialization.
  return {
    world: toPersistedWorld(tick.state),
    player: finalPlayer,
    summary: tick.summary,
    rngState: rng.snapshot(),
  };
}

describe('SC5 (extended): multi-league full-world determinism golden (02-05)', () => {
  it('full multi-league season matches the committed golden snapshot', () => {
    const result = simulateMultiLeagueSeason(MULTI_SEED);

    if (!fs.existsSync(MULTI_FIXTURE_PATH)) {
      fs.writeFileSync(MULTI_FIXTURE_PATH, JSON.stringify(result, null, 2));
      throw new Error(
        'Generated initial fixture (career-multileague-golden-snapshot.json) — re-run test to verify.',
      );
    }

    const expected = JSON.parse(fs.readFileSync(MULTI_FIXTURE_PATH, 'utf8'));
    expect(canonicalize(result)).toEqual(canonicalize(expected));
  });

  it('two identical seeds produce byte-identical multi-league careers', () => {
    const a = simulateMultiLeagueSeason(MULTI_SEED);
    const b = simulateMultiLeagueSeason(MULTI_SEED);
    expect(canonicalize(a)).toEqual(canonicalize(b));
  });

  it('a different seed produces a different multi-league career', () => {
    const golden = simulateMultiLeagueSeason(MULTI_SEED);
    const other = simulateMultiLeagueSeason('phase2-multileague-other');
    expect(canonicalize(golden)).not.toEqual(canonicalize(other));
  });
});
