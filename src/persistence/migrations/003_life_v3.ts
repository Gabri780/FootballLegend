import type { Migration } from './index';

/**
 * 003_life_v3 (03-01) — forward-only v2 -> v3 life migration (T-03-02).
 *
 * v3 adds the four life systems as a NEW top-level `life` payload key
 * (LifeStateV3). A v2 save is a continuing career with no life state, so the
 * migration stamps a COMPLETE valid empty life block: no partner, no children,
 * an empty ledger seeded with the player's current weekly wage, baseline
 * reputation/mental/proneness, no injury, no arcs, no flags, beatIndex 0.
 *
 * The baselines here (reputation 50 / mental 70 / proneness 0.5) are PLACEHOLDERS
 * for migrated careers only — 03-03/03-04 own the real CD-04 baselines via
 * creation seeding. The migration's job is solely to produce a block that
 * validates against SaveEnvelopeV3 with no field loss from v2.
 *
 * Output validates against SaveEnvelopeV3 (asserted in tests/unit/migrate_v2_v3.test.ts).
 */

interface V2Player {
  contract?: { weeklyWage?: number };
}

interface V2Payload {
  rngSeed: string;
  rngState: unknown;
  player: V2Player;
  world: unknown;
  careerLog: unknown[];
  currentDate: { season: number; week: number };
}

export const migration003LifeV3: Migration<unknown, unknown> = {
  from: 2,
  to: 3,
  run: (payload) => {
    const p = payload as V2Payload;
    // Safe fallback so the migration never throws on a bare-seed v2 shape.
    const weeklyWage = p.player?.contract?.weeklyWage ?? 0;

    const life = {
      relationships: {
        partner: null,
        children: [],
        family: {},
      },
      money: {
        netWorth: 0,
        weeklyWage,
        assets: [],
        investments: [],
        sponsors: [],
      },
      image: {
        reputation: 50,
      },
      health: {
        injury: null,
        mental: 70,
        lifestyle: { diet: 'normal', training: 'normal' },
        proneness: 0.5,
      },
      arcs: {},
      flags: {},
      beatIndex: 0,
    };

    return {
      ...p,
      life,
    };
  },
};
