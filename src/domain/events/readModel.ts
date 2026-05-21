import type {
  LifeStateV3T,
  PlayerV1T,
  WorldStateV2T,
  PartnerV3T,
  ChildV3T,
  ArcStateV3T,
  SponsorshipV3T,
  InjuryStateV3T,
} from '@/persistence/schema';

/**
 * 03-02 Task 1 — the flattened, queryable read-model the condition evaluator
 * reads against (RESEARCH §"Pattern 1"). A PURE flatten of the persisted
 * life/player/world state into a single record with no nesting the evaluator must
 * navigate.
 *
 * PURE + RNG-FREE: same input → same output. NO imports from stores/ui/
 * persistence-runtime/platform — schema TYPE imports only (src/domain stays pure).
 */

export interface ReadModelStats {
  reputation: number;
  mental: number;
  netWorth: number;
  age: number;
  /** Recent-form proxy (0-100). Phase 3 has no live form signal in `life`; derive
   *  a neutral 50 baseline (03-05 wiring may pass the real form through). */
  form: number;
  /** Match-fitness proxy (0-100). 100 when uninjured; 0 while a current injury
   *  still has recovery matchdays remaining. */
  fitness: number;
}

export interface ReadModelRelationships {
  partner: PartnerV3T | null;
  children: ChildV3T[];
  isMarried: boolean;
  hasActiveAffair: boolean;
}

export interface ReadModel {
  stats: ReadModelStats;
  relationships: ReadModelRelationships;
  flags: Record<string, boolean>;
  arcs: Record<string, ArcStateV3T>;
  sponsors: SponsorshipV3T[];
  injury: InjuryStateV3T | null;
}

/**
 * Build the read-model from a life+player+world snapshot. Pure and deterministic
 * (no RNG, no I/O). `world` is accepted for the season-phase gating 03-05 wires;
 * the current flatten does not yet read it (kept in the signature so downstream
 * gating needs no signature change).
 */
export function buildReadModel(
  life: LifeStateV3T,
  player: PlayerV1T,
  _world: WorldStateV2T,
): ReadModel {
  const injury = life.health.injury;
  const fitness = injury && injury.recoveryMatchdaysRemaining > 0 ? 0 : 100;

  return {
    stats: {
      reputation: life.image.reputation,
      mental: life.health.mental,
      netWorth: life.money.netWorth,
      age: player.age,
      form: 50,
      fitness,
    },
    relationships: {
      partner: life.relationships.partner,
      children: life.relationships.children,
      isMarried: life.flags.married === true,
      hasActiveAffair: life.arcs.affair?.active ?? false,
    },
    flags: life.flags,
    arcs: life.arcs,
    sponsors: life.money.sponsors,
    injury,
  };
}
