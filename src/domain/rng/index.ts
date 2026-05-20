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
function hashSeed(seed: string | number): number {
  if (typeof seed === 'number') return seed >>> 0;
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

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

/** The randomness surface the simulation layer consumes. */
export type RngBundle = Pick<Rng, 'match' | 'world' | 'flavor'>;
