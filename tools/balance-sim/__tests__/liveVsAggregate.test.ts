import type Prando from 'prando';
import type { BracketTieV2T, PlayerLineV1T } from '../../../src/persistence/schema';
import { synthesizeLine, type SynthesizeAttrs } from '../../../src/domain/match/synthesizeLine';
import {
  assertLiveVsAggregateConsistency,
  SC5_DEFAULT_PROFILES,
  SC5_MATCH_COUNT,
  type SC5Profile,
  type LiveLineFn,
} from '../invariants';

/**
 * SC5 (CD-07) coverage for the aggregate-vs-live distribution-comparison invariant.
 *
 * The hybrid drama model (D-05) computes the scoreline from the aggregate resolver,
 * so SC5 holds by construction for the scoreline. The synthesized continental /
 * national player line (CD-02) is a NEW distribution — this invariant proves it is
 * statistically consistent with the aggregate `resolvePlayerLine` over 1k matches.
 *
 * These tests prove the gate has TEETH: a genuinely consistent pair passes; a
 * deliberately-skewed synthesizeLine (doubled goal chance / inflated rating) trips
 * the band with a descriptive message naming the failing metric.
 */

describe('SC5 — assertLiveVsAggregateConsistency (CD-07)', () => {
  it('passes for the default consistent profiles (attacker + defender) over 1k matches', () => {
    expect(() =>
      assertLiveVsAggregateConsistency({
        seed: 'sc5-consistent',
        profiles: SC5_DEFAULT_PROFILES,
      }),
    ).not.toThrow();
  });

  it('uses the 1k-match comparison size by default', () => {
    expect(SC5_MATCH_COUNT).toBe(1000);
  });

  it('passes for an attacking outfield profile (D-09 defensive term = 0, identical rating math)', () => {
    const profile: SC5Profile = { finishing: 80, vision: 70, positionId: 'ST', defending: 40 };
    expect(() =>
      assertLiveVsAggregateConsistency({ seed: 'sc5-st', profiles: [profile] }),
    ).not.toThrow();
  });

  it('passes for a defender profile (D-09 position-weighted rating within the rating band)', () => {
    const profile: SC5Profile = { finishing: 35, vision: 45, positionId: 'CB', defending: 78 };
    expect(() =>
      assertLiveVsAggregateConsistency({ seed: 'sc5-cb', profiles: [profile] }),
    ).not.toThrow();
  });

  it('THROWS naming GOALS when a skewed synthesizer doubles the goal chance', () => {
    // A skewed live path: doubled goal chance → far more player goals than the
    // aggregate path, tripping the GOALS band.
    const skewedGoals: LiveLineFn = (
      profile: SC5Profile,
      teamGoals: number,
      oppGoals: number,
      rng: Prando,
    ): PlayerLineV1T => {
      const tie: BracketTieV2T = {
        homeId: 'sc5-club',
        awayId: 'sc5-opp',
        homeGoals: teamGoals,
        awayGoals: oppGoals,
        advancerId: 'sc5-club',
      };
      const attrs: SynthesizeAttrs = {
        // Skew: an absurdly high finishing pushes goalChance to its cap (0.6),
        // far above the aggregate path's 80/200 = 0.4 → diverging goal distribution.
        finishing: 199,
        vision: profile.vision,
        positionId: profile.positionId,
        defending: profile.defending,
      };
      return synthesizeLine(tie, 'sc5-club', attrs, 'sc5-player', rng);
    };

    expect(() =>
      assertLiveVsAggregateConsistency({
        seed: 'sc5-skew-goals',
        profiles: [{ finishing: 80, vision: 70, positionId: 'ST', defending: 40 }],
        liveFn: skewedGoals,
      }),
    ).toThrow(/SC5 distribution drift — mean GOALS/);
  });

  it('THROWS naming RATING when a skewed synthesizer inflates the rating', () => {
    // A skewed live path: add a fixed +2.0 to every rating → the mean rating gap
    // blows past the RATING band even though goals/assists stay consistent.
    const skewedRating: LiveLineFn = (
      profile: SC5Profile,
      teamGoals: number,
      oppGoals: number,
      rng: Prando,
    ): PlayerLineV1T => {
      const tie: BracketTieV2T = {
        homeId: 'sc5-club',
        awayId: 'sc5-opp',
        homeGoals: teamGoals,
        awayGoals: oppGoals,
        advancerId: 'sc5-club',
      };
      const attrs: SynthesizeAttrs = {
        finishing: profile.finishing,
        vision: profile.vision,
        positionId: profile.positionId,
        defending: profile.defending,
      };
      const base = synthesizeLine(tie, 'sc5-club', attrs, 'sc5-player', rng);
      return { ...base, rating: Math.min(10, base.rating + 2.0) };
    };

    expect(() =>
      assertLiveVsAggregateConsistency({
        seed: 'sc5-skew-rating',
        profiles: [{ finishing: 80, vision: 70, positionId: 'ST', defending: 40 }],
        liveFn: skewedRating,
      }),
    ).toThrow(/SC5 distribution drift — mean RATING/);
  });
});
