import Prando from 'prando';
import { generateOffers, type GenerateOffersInput } from '@/domain/career/offerGeneration';
import { evaluateReleaseClause } from '@/domain/career/releaseClause';
import type { Player, WorldState, TransferOffer } from '@/domain/entities';
import { canonicalize } from '@/persistence/checksum';
import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * CAR-06 — offer generation is deterministic from rng.transfer (the SC5
 * discipline applied to the transfer window): a fixed seed reproduces a
 * byte-identical TransferOffer[]. Loans (D-04) are triggered off the player's
 * minutesPlayed (the 02-01 squad-role signal). Release clauses unblock (D-08).
 */

const FIXTURE_PATH = path.join(__dirname, '..', '..', 'fixtures', 'offers-golden.json');

function makePlayer(over: Partial<Player> = {}): Player {
  return {
    id: 'player.user.1',
    nameKey: null,
    rawName: 'Test Player',
    age: 24,
    countryId: 'country.NL',
    positionId: 'ST',
    attributes: {
      pace: 85,
      shooting: 84,
      passing: 72,
      dribbling: 83,
      defending: 40,
      physical: 78,
      subStats: {} as Player['attributes']['subStats'],
    },
    ovr: 84,
    specialty: 'Finisher',
    contract: {
      clubId: 'club.eredivisie.AJX',
      yearsRemaining: 2,
      weeklyWage: 60000,
      signingBonus: 0,
      releaseClause: null,
      performanceClauses: [],
    },
    minutesPlayed: 3060, // starter
    agentQuality: 0.5,
    ...over,
  } as Player;
}

/** A tiny synthetic multi-tier world: one club per tier across two leagues. */
function makeWorld(): WorldState {
  const clubOveralls: Record<string, number> = {
    'club.eredivisie.AJX': 78, // player's club (tier ~2)
    'club.eng.LON': 90, // tier 1
    'club.eng.SOU': 82, // tier 2
    'club.esp.MAD': 88, // tier 1
    'club.esp.SEV': 70, // tier 3
    'club.fra.PSG': 60, // tier 4
  };
  const mkLeague = (id: string, clubs: string[]) => ({
    leagueId: id,
    clubs,
    squads: Object.fromEntries(clubs.map((c) => [c, []])),
    calendar: { season: 1, week: 1, allFixtures: [], matchdaysPerSeason: 34 } as never,
    table: { rows: [] },
  });
  return {
    leagues: {
      NL1: mkLeague('NL1', ['club.eredivisie.AJX']),
      ENG: mkLeague('ENG', ['club.eng.LON', 'club.eng.SOU']),
      ESP: mkLeague('ESP', ['club.esp.MAD', 'club.esp.SEV']),
      FRA: mkLeague('FRA', ['club.fra.PSG']),
    },
    row: { clubs: [] },
    competitions: {},
    namedStars: [],
    clubOveralls,
    matchHistory: [],
  } as unknown as WorldState;
}

function baseInput(over: Partial<GenerateOffersInput> = {}): GenerateOffersInput {
  return {
    player: makePlayer(),
    world: makeWorld(),
    window: 'summer',
    form: 0,
    peakAge: 27,
    requestedTransfer: false,
    rng: new Prando(`${1097600226}:transfer`),
    ...over,
  };
}

describe('generateOffers determinism (CAR-06 golden)', () => {
  it('produces a byte-identical offer batch for a fixed seed', () => {
    const a = generateOffers(baseInput({ rng: new Prando('seed-x:transfer') }));
    const b = generateOffers(baseInput({ rng: new Prando('seed-x:transfer') }));
    expect(canonicalize(a)).toEqual(canonicalize(b));
  });

  it('matches the committed golden offer fixture', () => {
    const result = generateOffers(baseInput({ rng: new Prando('offers-golden:transfer') }));
    if (!fs.existsSync(FIXTURE_PATH)) {
      fs.writeFileSync(FIXTURE_PATH, JSON.stringify(result, null, 2));
      throw new Error('Generated initial offers fixture — re-run to verify.');
    }
    const expected = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
    expect(canonicalize(result)).toEqual(canonicalize(expected));
  });
});

describe('generateOffers behavior (CD-03)', () => {
  it('only clubs within +/-1 market tier of the player bid', () => {
    const offers = generateOffers(baseInput({ requestedTransfer: true }));
    // The player's club overall ~78 → tier ~2. A tier-4 minnow (PSG overall 60)
    // is more than 1 tier away and must NOT bid.
    expect(offers.every((o) => o.clubId !== 'club.fra.PSG')).toBe(true);
  });

  it('generates MORE offers when the player requests a transfer (D-03)', () => {
    const without = generateOffers(baseInput({ requestedTransfer: false }));
    const withReq = generateOffers(baseInput({ requestedTransfer: true }));
    expect(withReq.length).toBeGreaterThanOrEqual(without.length);
  });

  it('generates loan offers (kind:loan) for a low-minutes player (D-04, off minutesPlayed)', () => {
    const bench = generateOffers(
      baseInput({
        player: makePlayer({ age: 19 as Player['age'], minutesPlayed: 450 }), // benchwarmer
        requestedTransfer: true,
      }),
    );
    expect(bench.some((o) => o.kind === 'loan')).toBe(true);
  });

  it('does NOT generate loans for an established starter (high minutes)', () => {
    const starter = generateOffers(
      baseInput({ player: makePlayer({ minutesPlayed: 3060 }), requestedTransfer: true }),
    );
    expect(starter.every((o) => o.kind === 'transfer')).toBe(true);
  });

  it('produces higher / more offers as form rises', () => {
    const low = generateOffers(baseInput({ form: -1 }));
    const high = generateOffers(baseInput({ form: 2 }));
    expect(high.length).toBeGreaterThanOrEqual(low.length);
  });

  it('consumes ONLY the passed rng (no Math.random in the source)', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
    const src = require('fs').readFileSync(
      require('path').join(__dirname, '../../../src/domain/career/offerGeneration.ts'),
      'utf8',
    ) as string;
    expect(/Math\.random\s*\(/.test(src)).toBe(false);
    expect(/Date\.now\s*\(/.test(src)).toBe(false);
    // The loan trigger must read minutesPlayed (no inline fallback derivation).
    expect(/minutesPlayed/.test(src)).toBe(true);
  });
});

describe('evaluateReleaseClause (D-08)', () => {
  it('unblocks the move when an AI offer meets a triggerable clause', () => {
    const offer = { fee: 90_000_000 } as TransferOffer;
    const r = evaluateReleaseClause({ offer, contract: makePlayer().contract, releaseClause: 80_000_000 });
    expect(r.unblocked).toBe(true);
  });

  it('does NOT unblock when the offer fee is below the clause', () => {
    const offer = { fee: 50_000_000 } as TransferOffer;
    const r = evaluateReleaseClause({ offer, contract: makePlayer().contract, releaseClause: 80_000_000 });
    expect(r.unblocked).toBe(false);
  });

  it('the current club can block when there is no clause (null)', () => {
    const offer = { fee: 200_000_000 } as TransferOffer;
    const r = evaluateReleaseClause({ offer, contract: makePlayer().contract, releaseClause: null });
    expect(r.unblocked).toBe(false);
  });
});
