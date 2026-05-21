import { PlayerV1, TransferOfferV2, CURRENT_SCHEMA_VERSION } from '@/persistence/schema';

/**
 * CAR-07 — the extended contract carries clubId, yearsRemaining, weeklyWage,
 * signingBonus, releaseClause, performanceClauses; PlayerV1 carries agentQuality.
 * The new slots are ADDITIVE with defaults so a contract object using only the
 * Phase-1 three keys still validates (no new schemaVersion).
 */

const BASE_PLAYER = {
  id: 'p1',
  nameKey: null,
  rawName: 'Test Player',
  age: 17,
  countryId: 'country.NL',
  positionId: 'ST',
  attributes: {
    pace: 80,
    shooting: 80,
    passing: 70,
    dribbling: 80,
    defending: 40,
    physical: 75,
    subStats: Object.fromEntries(
      // 28 keys — reuse the canonical set via the schema's own default builder by
      // parsing through PlayerV1 below; here we just need a placeholder that the
      // schema fills. Provide an empty object and rely on parse to surface errors.
      [],
    ),
  },
  ovr: 85,
  specialty: 'Finisher',
  contract: {
    clubId: 'club.x',
    yearsRemaining: 3,
    weeklyWage: 50000,
  },
};

describe('extended contract schema (CAR-07)', () => {
  it('applies defaults for the new contract slots when only the Phase-1 three keys are present', () => {
    // Build a valid sub-stats object by reading the parsed shape from a minimal
    // round-trip: we parse a player whose attributes we fill from the schema's
    // expectation. Use safeParse to inspect.
    const parsed = PlayerV1.safeParse({
      ...BASE_PLAYER,
      attributes: { ...BASE_PLAYER.attributes, subStats: validSubStats() },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.contract.signingBonus).toBe(0);
      expect(parsed.data.contract.releaseClause).toBeNull();
      expect(parsed.data.contract.performanceClauses).toEqual([]);
      expect(parsed.data.agentQuality).toBe(0.5);
    }
  });

  it('validates a contract carrying all CAR-07 slots', () => {
    const parsed = PlayerV1.safeParse({
      ...BASE_PLAYER,
      attributes: { ...BASE_PLAYER.attributes, subStats: validSubStats() },
      contract: {
        clubId: 'club.y',
        yearsRemaining: 4,
        weeklyWage: 120000,
        signingBonus: 5_000_000,
        releaseClause: 80_000_000,
        performanceClauses: [
          { trigger: 'goals', threshold: 20, amount: 1_000_000 },
          { trigger: 'ballonDor', threshold: 1, amount: 5_000_000 },
        ],
      },
      agentQuality: 0.8,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.contract.releaseClause).toBe(80_000_000);
      expect(parsed.data.contract.performanceClauses).toHaveLength(2);
    }
  });

  it('the extended contract added NO schema bump of its own (additive within v2)', () => {
    // The CAR-07 contract levers were additive defaults inside v2 — they required
    // no new schemaVersion. 03-01 later bumped CURRENT to 3 (the life systems), so
    // this pins the floor (>= 2) rather than the exact constant; the contract still
    // validates with no migration on a PlayerV1, asserted by the cases above.
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(2);
  });

  it('validates a TransferOffer with all clause slots', () => {
    const parsed = TransferOfferV2.safeParse({
      id: 'offer1',
      clubId: 'club.z',
      leagueId: 'ENG',
      kind: 'transfer',
      fee: 60_000_000,
      wage: 150_000,
      length: 4,
      signingBonus: 3_000_000,
      releaseClause: 100_000_000,
      performanceClauses: [{ trigger: 'assists', threshold: 10, amount: 500_000 }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.clauseTriggered).toBe(false); // defaulted
    }
  });

  it('validates a loan offer kind', () => {
    const parsed = TransferOfferV2.safeParse({
      id: 'offer2',
      clubId: 'club.small',
      leagueId: 'NL1',
      kind: 'loan',
      fee: 0,
      wage: 20_000,
      length: 1,
      signingBonus: 0,
      releaseClause: null,
      performanceClauses: [],
    });
    expect(parsed.success).toBe(true);
  });
});

/** A valid 28-key sub-stats object, all set to 50 (within [1,99]). */
function validSubStats(): Record<string, number> {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
  const { ALL_SUB_STAT_KEYS } = require('@/domain/attributes/schema');
  const out: Record<string, number> = {};
  for (const k of ALL_SUB_STAT_KEYS as string[]) out[k] = 50;
  return out;
}
