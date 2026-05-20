import { SUB_STATS_BY_FACE, type Face, type Position } from './schema';

/**
 * CD-02 face formula — each face is the rounded mean of its sub-stats.
 */
export function computeFaceFromSubStats(face: Face, subStats: Record<string, number>): number {
  const stats = SUB_STATS_BY_FACE[face];
  const sum = stats.reduce((acc, key) => acc + (subStats[key] ?? 0), 0);
  return Math.round(sum / stats.length);
}

/**
 * CD-03 position face-weight table. Each row is [pace, shooting, passing,
 * dribbling, defending, physical] and MUST sum to exactly 100 (invariant tested
 * in tests/domain/attributes.test.ts). Treat as tunable starting values
 * (RESEARCH L888-895) — tune via the headless harness, not in code review.
 */
export const POSITION_FACE_WEIGHTS: Record<Position, [number, number, number, number, number, number]> = {
  // [pace, shooting, passing, dribbling, defending, physical]
  GK: [0, 0, 15, 10, 50, 25],
  CB: [5, 0, 15, 10, 55, 15],
  LB: [25, 5, 15, 15, 30, 10],
  RB: [25, 5, 15, 15, 30, 10],
  CDM: [10, 10, 25, 15, 30, 10],
  CM: [15, 15, 30, 20, 10, 10],
  CAM: [15, 25, 30, 25, 0, 5],
  LW: [25, 25, 15, 30, 0, 5],
  RW: [25, 25, 15, 30, 0, 5],
  ST: [20, 40, 5, 20, 0, 15],
};

export interface Faces {
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
}

/**
 * CD-03 OVR formula — position-weighted face average, clamped to [1,99].
 */
export function computeOvr(position: Position, faces: Faces): number {
  const w = POSITION_FACE_WEIGHTS[position];
  const weighted =
    faces.pace * w[0] +
    faces.shooting * w[1] +
    faces.passing * w[2] +
    faces.dribbling * w[3] +
    faces.defending * w[4] +
    faces.physical * w[5];
  return Math.max(1, Math.min(99, Math.round(weighted / 100)));
}
