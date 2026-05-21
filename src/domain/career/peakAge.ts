import type { Position } from '../entities';

/**
 * CD-06 / D-33 — per-position peak-age bands. The FULL model (mean + seeded
 * jitter, persisted per player/NPC, decline-rate plugged into endOfSeasonDelta)
 * lands in 02-04 (WORLD-05 aging). 02-02 needs ONLY a deterministic peak-age
 * BAND so market value (CD-04) can shape the age curve correctly here. This is
 * the mean band per position group — no RNG, no jitter (that is 02-04's job).
 *
 * Keepers peak late + decline slow; CBs/midfielders ~28-29; pace-reliant
 * wingers/forwards peak earlier (~27).
 */
const PEAK_AGE_BY_POSITION: Record<Position, number> = {
  GK: 32,
  CB: 29,
  CDM: 29,
  CM: 29,
  LB: 28,
  RB: 28,
  CAM: 28,
  LW: 27,
  RW: 27,
  ST: 27,
};

/** The deterministic peak-age band mean for a position (CD-06 / D-33). */
export function peakAgeForPosition(position: Position): number {
  return PEAK_AGE_BY_POSITION[position];
}
