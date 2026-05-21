import { Rng } from '@/domain/rng';
import type { LifeStateV3T, PlayerV1T } from '@/persistence/schema';

/**
 * 03-05 (CD-04 / D-04) — the CREATION baselines for a fresh four-life-systems
 * block. This is the real seeding the migration's 003_life_v3 placeholder
 * (reputation 50 / mental 70 / proneness 0.5) explicitly defers to (its own
 * comment names this file's owner: "03-03/03-04 own the real CD-04 baselines via
 * creation seeding").
 *
 * A 17-year-old debutant (D-04 fixed start age) starts:
 *  - image.reputation LOW (an unknown academy graduate — they earn fame on the
 *    pitch). Deliberately ≠ 50 so a freshly-created career is visibly NOT a
 *    migrated one.
 *  - health.mental seeded from a creation draw around a healthy baseline.
 *  - health.proneness seeded LOW from a creation draw (a fit teenager) — the
 *    HIDDEN dynamic proneness (D-22) climbs only after a bad injury.
 *  - money.weeklyWage from the player's contract; netWorth seeded from the
 *    signing bonus (the only money they have at debut).
 *
 * Determinism (Pitfall 1, the #1 trap): all randomness is drawn from the NAME-
 * DERIVED life sub-streams (`rng.mental` / `rng.injuryRoll`), which consume ZERO
 * base-stream draws. So seeding a life block NEVER advances the persisted resume
 * cursor (`baseState` stays at 3) and the SC5-pinned match/world/golden streams
 * are byte-identical with or without the life block. Same seed -> same life block.
 *
 * Pure: type-only schema import + the Rng (itself pure). NO store / ui imports.
 */

/** Creation-baseline tuning constants (CD-04 — harness-tunable via 03-07). */
export const CREATION_BASELINES = {
  /** A debutant's starting public reputation (low — they are unknown). */
  reputationStart: 30,
  /** Mental baseline band (a healthy, eager teenager). */
  mental: { min: 65, max: 85 },
  /** Hidden injury-proneness baseline band (a fit teenager, low). */
  proneness: { min: 0.05, max: 0.25 },
} as const;

/**
 * Seed a complete, schema-valid `LifeStateV3` from the career seed + the committed
 * player. Drawn deterministically from the name-derived life sub-streams so the
 * resume cursor + every golden fixture stay byte-identical (see module note).
 */
export function seedLifeState(seed: string | number, player: PlayerV1T): LifeStateV3T {
  const rng = new Rng(seed);
  const b = CREATION_BASELINES;

  const mental = Math.round(rng.mental.next(b.mental.min, b.mental.max));
  const proneness = rng.injuryRoll.next(b.proneness.min, b.proneness.max);

  return {
    relationships: {
      partner: null,
      children: [],
      family: {},
    },
    money: {
      // The debutant's only money at signing is the signing bonus (often 0).
      netWorth: player.contract.signingBonus ?? 0,
      weeklyWage: player.contract.weeklyWage,
      assets: [],
      investments: [],
      sponsors: [],
    },
    image: {
      reputation: b.reputationStart,
    },
    health: {
      injury: null,
      mental,
      lifestyle: { diet: 'normal', training: 'normal' },
      proneness,
    },
    arcs: {},
    flags: {},
    beatIndex: 0,
  };
}
