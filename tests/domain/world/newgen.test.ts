import { Rng } from '@/domain/rng';
import { createWorld } from '@/domain/world/init';
import { backfillNewgens, WONDERKID_RATE } from '@/domain/world/newgen';
import type { NpcPlayer, WorldState } from '@/domain/entities';

/**
 * 02-04 (WORLD-05 / CD-02) — per-club newgen backfill tests.
 * backfillNewgens consumes ONLY rng.regen; deterministic per seed.
 */
function world(seed = 'newgen'): WorldState {
  return createWorld({ rng: new Rng(seed) });
}

/** Count active players per position across all league squads. */
function positionCounts(w: WorldState): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const league of Object.values(w.leagues)) {
    for (const squad of Object.values(league.squads)) {
      for (const m of squad) counts[m.positionId] = (counts[m.positionId] ?? 0) + 1;
    }
  }
  return counts;
}

/** Force every NPC + star at/over a cutoff to be retirement-eligible. */
function ageEveryoneTo(w: WorldState, age: number): WorldState {
  const leagues = Object.fromEntries(
    Object.entries(w.leagues).map(([lid, league]) => [
      lid,
      {
        ...league,
        squads: Object.fromEntries(
          Object.entries(league.squads).map(([cid, squad]) => [
            cid,
            squad.map((m) => ({ ...m, age })),
          ]),
        ),
      },
    ]),
  );
  return { ...w, leagues };
}

describe('backfillNewgens (CD-02)', () => {
  it('retires NPCs at/over retiresAtAge and replaces them at the SAME club', () => {
    const w = world();
    const lid = Object.keys(w.leagues)[0];
    const clubId = w.leagues[lid].clubs[0];
    const squad = w.leagues[lid].squads[clubId];
    const target = squad[0];
    // Age this one NPC to its retirement age.
    const aged: WorldState = {
      ...w,
      leagues: {
        ...w.leagues,
        [lid]: {
          ...w.leagues[lid],
          squads: {
            ...w.leagues[lid].squads,
            [clubId]: squad.map((m) =>
              m.id === target.id ? { ...m, age: m.retiresAtAge } : m,
            ),
          },
        },
      },
    };
    const { world: next, retired, newgens } = backfillNewgens(aged, new Rng('a').regen);
    expect(retired).toContain(target.id);
    expect(newgens.length).toBeGreaterThanOrEqual(1);
    const nextSquad = next.leagues[lid].squads[clubId];
    // Squad count preserved (one out, one in).
    expect(nextSquad.length).toBe(squad.length);
    // The replacement is a teenager (16-19) at the SAME club + SAME position.
    const replacement = nextSquad.find((m) => m.id.startsWith('newgen.'));
    expect(replacement).toBeDefined();
    expect((replacement as NpcPlayer).clubId).toBe(clubId);
    expect((replacement as NpcPlayer).positionId).toBe(target.positionId);
    expect((replacement as NpcPlayer).age).toBeGreaterThanOrEqual(16);
    expect((replacement as NpcPlayer).age).toBeLessThanOrEqual(19);
  });

  it('per-position counts stay stable when a whole squad retires', () => {
    const w = world();
    const before = positionCounts(w);
    const aged = ageEveryoneTo(w, 45); // everyone over retiresAtAge
    const { world: next } = backfillNewgens(aged, new Rng('b').regen);
    const after = positionCounts(next);
    for (const pos of Object.keys(before)) {
      expect(after[pos]).toBe(before[pos]);
    }
  });

  it('skips the user player (never retires them, D-34)', () => {
    const w = world();
    const lid = Object.keys(w.leagues)[0];
    const clubId = w.leagues[lid].clubs[0];
    const userId = w.leagues[lid].squads[clubId][0].id;
    const aged = ageEveryoneTo(w, 45);
    const { retired } = backfillNewgens(aged, new Rng('c').regen, userId);
    expect(retired).not.toContain(userId);
  });

  it('is deterministic from rng.regen', () => {
    const aged = ageEveryoneTo(world('det'), 45);
    const a = backfillNewgens(aged, new Rng('det').regen);
    const b = backfillNewgens(aged, new Rng('det').regen);
    expect(a.world.namedStars).toEqual(b.world.namedStars);
    expect(a.newgens).toEqual(b.newgens);
  });

  it('over a 20-season retire/regen loop no position depopulates', () => {
    let w = world('loop');
    const before = positionCounts(w);
    let rngRegen = new Rng('loop').regen;
    for (let season = 0; season < 20; season++) {
      // Age everyone by one year; retire + backfill.
      w = ageEveryoneTo(w, 0); // placeholder reset below
      // Re-age incrementally: bump each NPC by +1 each season.
      const leagues = Object.fromEntries(
        Object.entries(w.leagues).map(([lid, league]) => [
          lid,
          {
            ...league,
            squads: Object.fromEntries(
              Object.entries(league.squads).map(([cid, squad]) => [
                cid,
                squad.map((m) => ({ ...m, age: Math.min(45, m.age + season + 1) })),
              ]),
            ),
          },
        ]),
      );
      w = { ...w, leagues };
      const res = backfillNewgens(w, rngRegen);
      w = res.world;
      rngRegen = new Rng(`loop-${season}`).regen;
    }
    const after = positionCounts(w);
    // Every position that existed still has a healthy (non-zero, comparable) count.
    for (const pos of Object.keys(before)) {
      expect(after[pos]).toBe(before[pos]); // one-in-one-out keeps counts identical
    }
  });

  it('exposes a wonderkid rate in the documented 10-15% band', () => {
    expect(WONDERKID_RATE).toBeGreaterThanOrEqual(0.1);
    expect(WONDERKID_RATE).toBeLessThanOrEqual(0.15);
  });
});
