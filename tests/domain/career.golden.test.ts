import * as fs from 'node:fs';
import * as path from 'node:path';
import { Rng } from '@/domain/rng';
import { createWorld, insertPlayerIntoSquad } from '@/domain/world/init';
import { tickMatchday } from '@/domain/time/tickMatchday';
import { endOfSeasonDelta } from '@/domain/progression/endOfSeasonDelta';
import { generatePlayer } from '@/domain/creation/generatePlayer';
import { toPersistedWorld } from '@/stores/worldSerialization';
import { canonicalize } from '@/persistence/checksum';
import { SaveEnvelope, CURRENT_SCHEMA_VERSION } from '@/persistence/schema';
import type { LeagueState, MatchResult, WorldState } from '@/domain/entities';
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
  const payload = {
    rngSeed: seed,
    rngState: rng.snapshot(),
    player: finalPlayer,
    world: toPersistedWorld(state),
    careerLog: [],
    currentDate: { season: nl1.calendar.season, week: nl1.calendar.week },
  };
  const envelope: SaveEnvelopeT = {
    schemaVersion: CURRENT_SCHEMA_VERSION as 2,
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
});
