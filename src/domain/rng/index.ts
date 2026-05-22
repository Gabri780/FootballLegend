import Prando from 'prando';

/**
 * RESUME-CONTRACT (INFRA-02 — LOCKED; do NOT re-litigate in 01-04a / 01-05)
 * ---------------------------------------------------------------------------
 * 1. `rng.snapshot(): { seed: number, baseState: number }`
 *    - `seed` is the NUMERIC seed of the base stream (string seeds are hashed
 *      to a stable number at construction so the snapshot is a pure number, as
 *      required by the Zod `RngStateV1` schema in src/persistence/schema.ts).
 *    - `baseState` is the count of values consumed from the BASE stream. The
 *      named sub-streams (match/world/flavor) are deterministically re-derived
 *      from the base stream, so `(seed, baseState)` is the SINGLE source of
 *      resume truth — sub-stream positions are a pure function of it.
 *
 * 2. `Rng.fromSnapshot({ seed, baseState })` reconstructs an Rng whose base
 *    stream is fast-forwarded to exactly `baseState` consumed values; the
 *    next match/world/flavor draws then match a contiguous run.
 *
 * 3. Persistence: careerStore MUST call `setRngState(rng.snapshot())` after
 *    EACH tick (matchday + season boundary) so a mid-season save resumes
 *    deterministically. On hydrate, 01-04a reconstructs the live Rng via
 *    `Rng.fromSnapshot(careerStore.rngState)`. The returned shape EXACTLY
 *    matches the Zod `RngStateV1` schema.
 *
 * Determinism contract (PATTERNS.md L231): `flavor` is split from `match`
 * deliberately so flavor-line variation does NOT affect SC5 byte-identical
 * match outcomes — they consume from independent sub-streams.
 */

/** Stable string -> 32-bit number hash so a string seed yields a numeric seed. */
export function hashSeed(seed: string | number): number {
  if (typeof seed === 'number') return seed >>> 0;
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * The 8 Phase-2 named sub-streams. Declared as a fixed-order constant so the
 * derivation is auditable and stable. Each is seeded by NAME from the numeric
 * seed (`hashSeed(`${numericSeed}:${name}`)`) — consuming ZERO base-stream draws
 * so `baseState` semantics and every committed golden fixture stay valid
 * (RESEARCH Pitfall 1 — the #1 determinism trap).
 */
export const PHASE2_SUBSTREAMS = [
  'transfer',
  'negotiate',
  'award',
  'intl',
  'callup',
  'cont',
  'clubeval',
  'regen',
] as const;
export type Phase2SubStream = (typeof PHASE2_SUBSTREAMS)[number];

/**
 * The 6 Phase-3 named sub-streams — one randomness surface per life-system roll
 * the four-systems slice needs (03-01). Seeded BY NAME exactly like the Phase-2
 * streams (`hashSeed(`${numericSeed}:${name}`)`) so each consumes ZERO base-stream
 * draws — `baseState` stays at 3 and every committed golden fixture remains
 * byte-identical (RESEARCH Pitfall 1, the #1 determinism trap). A life roll can
 * never perturb the SC5-pinned match outcomes.
 */
export const PHASE3_SUBSTREAMS = [
  'lifeRoll',
  'affairRisk',
  'injuryRoll',
  'investment',
  'sponsor',
  'mental',
] as const;
export type Phase3SubStream = (typeof PHASE3_SUBSTREAMS)[number];

/**
 * The Phase-5 named sub-stream — the live-match texture surface (05-01). The live
 * presentation layer (goal-minute distribution, non-goal beat synthesis, the
 * synthesized continental/national player line, the penalty shootout) draws ONLY
 * from this stream. Seeded BY NAME exactly like the Phase-2/Phase-3 streams
 * (`hashSeed(`${numericSeed}:liveMatch`)`) so it consumes ZERO base-stream draws —
 * `baseState` stays at 3 and every committed golden fixture remains byte-identical
 * (RESEARCH Pitfall 1, the #1 determinism trap). The aggregate scoreline is
 * computed FIRST from rng.cont/rng.intl; the live layer only adds texture, so it
 * can never perturb the SC5-pinned match outcomes.
 */
export const PHASE5_SUBSTREAMS = ['liveMatch'] as const;
export type Phase5SubStream = (typeof PHASE5_SUBSTREAMS)[number];

export interface RngSnapshot {
  seed: number;
  baseState: number;
}

export class Rng {
  /** Numeric seed of the base stream — the persisted resume seed. */
  readonly numericSeed: number;
  private base: Prando;
  /** Count of values drawn from the base stream (the resume cursor). */
  private baseCount = 0;

  match: Prando;
  world: Prando;
  flavor: Prando;

  // Phase-2 named sub-streams — derived BY NAME from the numeric seed (NOT from
  // base draws), so they consume zero base draws and leave baseState semantics +
  // the locked resume contract untouched. See PHASE2_SUBSTREAMS above + Pitfall 1.
  transfer: Prando;
  negotiate: Prando;
  award: Prando;
  intl: Prando;
  callup: Prando;
  cont: Prando;
  clubeval: Prando;
  regen: Prando;

  // Phase-3 named sub-streams — derived BY NAME from the numeric seed (NOT from
  // base draws), one per life-system roll. Same name-derived seeding as Phase-2
  // so they consume zero base draws and leave baseState at 3. See
  // PHASE3_SUBSTREAMS above + Pitfall 1.
  lifeRoll: Prando;
  affairRisk: Prando;
  injuryRoll: Prando;
  investment: Prando;
  sponsor: Prando;
  mental: Prando;

  // Phase-5 named sub-stream — the live-match texture surface (05-01). Derived BY
  // NAME from the numeric seed (NOT from base draws), so it consumes zero base
  // draws and leaves baseState at 3. See PHASE5_SUBSTREAMS above + Pitfall 1.
  liveMatch: Prando;

  constructor(seed: string | number) {
    this.numericSeed = hashSeed(seed);
    this.base = new Prando(this.numericSeed);
    // Derive the three sub-streams deterministically from the base stream.
    // These 3 draws are counted so fromSnapshot can reproduce them exactly.
    // Sub-streams are seeded from the STRING form of each base draw: prando
    // seeded with a raw float in [0,1) collapses to a degenerate ~0.5 stream,
    // whereas the string form hashes to independent integer seeds.
    this.match = new Prando(this.drawBase());
    this.world = new Prando(this.drawBase());
    this.flavor = new Prando(this.drawBase());

    // Phase-2 sub-streams: name-derived, consuming NO base draws. Each gets a
    // distinct integer seed from hashSeed(`${numericSeed}:${name}`), so they are
    // mutually independent AND independent of match/world/flavor, while the base
    // resume cursor (baseState) stays at exactly 3.
    this.transfer = new Prando(hashSeed(`${this.numericSeed}:transfer`));
    this.negotiate = new Prando(hashSeed(`${this.numericSeed}:negotiate`));
    this.award = new Prando(hashSeed(`${this.numericSeed}:award`));
    this.intl = new Prando(hashSeed(`${this.numericSeed}:intl`));
    this.callup = new Prando(hashSeed(`${this.numericSeed}:callup`));
    this.cont = new Prando(hashSeed(`${this.numericSeed}:cont`));
    this.clubeval = new Prando(hashSeed(`${this.numericSeed}:clubeval`));
    this.regen = new Prando(hashSeed(`${this.numericSeed}:regen`));

    // Phase-3 sub-streams: name-derived, consuming NO base draws. Mutually
    // independent AND independent of every Phase-1/Phase-2 stream; baseState
    // stays at exactly 3 (Pitfall 1 — match determinism unperturbed).
    this.lifeRoll = new Prando(hashSeed(`${this.numericSeed}:lifeRoll`));
    this.affairRisk = new Prando(hashSeed(`${this.numericSeed}:affairRisk`));
    this.injuryRoll = new Prando(hashSeed(`${this.numericSeed}:injuryRoll`));
    this.investment = new Prando(hashSeed(`${this.numericSeed}:investment`));
    this.sponsor = new Prando(hashSeed(`${this.numericSeed}:sponsor`));
    this.mental = new Prando(hashSeed(`${this.numericSeed}:mental`));

    // Phase-5 sub-stream: name-derived, consuming NO base draws. Independent of
    // every Phase-1/Phase-2/Phase-3 stream; baseState stays at exactly 3 (Pitfall
    // 1 — the live texture layer can never perturb the SC5-pinned match outcomes).
    this.liveMatch = new Prando(hashSeed(`${this.numericSeed}:liveMatch`));
  }

  /** Draw one value from the base stream and advance the resume cursor. */
  private drawBase(): string {
    this.baseCount++;
    return this.base.next().toString();
  }

  /** Public base draw (callers that need top-level randomness). */
  next(min?: number, max?: number): number {
    this.baseCount++;
    return min === undefined ? this.base.next() : this.base.next(min, max);
  }

  /** Serializable resume state — see RESUME-CONTRACT above. */
  snapshot(): RngSnapshot {
    return { seed: this.numericSeed, baseState: this.baseCount };
  }

  /**
   * Reconstruct an Rng fast-forwarded to exactly `baseState` base-stream draws.
   * The first 3 draws re-derive match/world/flavor (matching the constructor);
   * any remaining draws are skipped to restore the cursor position.
   */
  static fromSnapshot({ seed, baseState }: RngSnapshot): Rng {
    const rng = new Rng(seed);
    // Constructor already consumed 3 base draws (sub-stream derivation).
    const remaining = baseState - rng.baseCount;
    if (remaining > 0) {
      rng.base.skip(remaining);
      rng.baseCount += remaining;
    }
    return rng;
  }
}

/**
 * The randomness surface the simulation layer consumes. Includes the original
 * three streams plus the 8 Phase-2 season-boundary sub-streams (transfers,
 * negotiation, awards, internationals, call-ups, continental, club-eval, regen).
 * Each new subsystem reads from its own named stream so it never perturbs the
 * match outcomes the SC5 golden test pins.
 */
export type RngBundle = Pick<
  Rng,
  | 'match'
  | 'world'
  | 'flavor'
  | 'transfer'
  | 'negotiate'
  | 'award'
  | 'intl'
  | 'callup'
  | 'cont'
  | 'clubeval'
  | 'regen'
  // Phase-3 life-system sub-streams (03-01).
  | 'lifeRoll'
  | 'affairRisk'
  | 'injuryRoll'
  | 'investment'
  | 'sponsor'
  | 'mental'
  // Phase-5 live-match texture sub-stream (05-01).
  | 'liveMatch'
>;
