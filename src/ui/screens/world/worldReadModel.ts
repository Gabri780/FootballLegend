import type { WorldStateV2T, TournamentV2T, AwardV2T } from '@/persistence/schema';

/**
 * 04-07 (D-13 / RESEARCH Open Question 3) — thin READ-MODELS over already-validated
 * world state for the Equipo-Mundo + Palmarés surfaces. NO new game state is created
 * here: every winner/champion is read out of `world.competitions` (the resolved
 * bracket trees keyed `worldCup.s4` / `continental.s2` / `domesticCup.NL1.s3`) and
 * `world.seasonAwards` (the append-only Ballon d'Or / Golden Boot log), then surfaced
 * by season. Forward-fill ONLY (D-13): we list whatever seasons the world holds; no
 * pre-2025-26 backfill. Every entity id stays RAW here — the LEGAL `displayName()`
 * resolution happens at the render site (INFRA-04 / Pitfall 4).
 */

/** A single competition winner for one season (the id stays raw — resolve at render). */
export interface PalmaresWinner {
  /** Stable key for list rendering. */
  key: string;
  /** The competition category i18n key suffix (`league` | `continental` | `worldCup` | `euros` | `ballonDor`). */
  competitionKind: 'league' | 'continental' | 'worldCup' | 'euros' | 'ballonDor';
  /** Optional league id for a domestic-league champion (resolved as `league.<id>`). */
  leagueId?: string;
  /** The RAW winner entity id — routed through displayName() at render (never inline). */
  winnerId: string;
}

/** One season's roll-of-honour block (most-recent-first at the call site). */
export interface PalmaresYear {
  season: number;
  winners: PalmaresWinner[];
}

/** Narrow an unknown competition value to a resolved TournamentV2-shaped record. */
function asTournament(value: unknown): TournamentV2T | null {
  if (value == null || typeof value !== 'object') return null;
  const t = value as Partial<TournamentV2T>;
  if (typeof t.kind !== 'string' || typeof t.season !== 'number' || typeof t.champion !== 'string') {
    return null;
  }
  if (!t.champion) return null;
  return t as TournamentV2T;
}

/**
 * Build the forward-filling palmarés: one block per season that has ANY recorded
 * winner, newest-first. Pulls league champions + continental + Euros + World Cup
 * from `world.competitions`, and the Ballon d'Or from `world.seasonAwards`. Seasons
 * with no recorded winner are omitted (forward-fill, never a fabricated row).
 */
export function buildPalmares(world: WorldStateV2T): PalmaresYear[] {
  const bySeason = new Map<number, PalmaresWinner[]>();
  const push = (season: number, winner: PalmaresWinner): void => {
    const list = bySeason.get(season) ?? [];
    list.push(winner);
    bySeason.set(season, list);
  };

  for (const [id, raw] of Object.entries(world.competitions)) {
    const t = asTournament(raw);
    if (!t) continue;
    switch (t.kind) {
      case 'domesticCup':
        // Domestic-league title line (D-13) — the cup champion stands in as the
        // league's season title where a separate league-champion record is absent.
        push(t.season, {
          key: `league:${id}`,
          competitionKind: 'league',
          leagueId: t.leagueId,
          winnerId: t.champion,
        });
        break;
      case 'continental':
        push(t.season, { key: `continental:${id}`, competitionKind: 'continental', winnerId: t.champion });
        break;
      case 'worldCup':
        push(t.season, { key: `worldCup:${id}`, competitionKind: 'worldCup', winnerId: t.champion });
        break;
      case 'euros':
        push(t.season, { key: `euros:${id}`, competitionKind: 'euros', winnerId: t.champion });
        break;
      default:
        break;
    }
  }

  for (const a of world.seasonAwards as AwardV2T[]) {
    if (a.kind !== 'ballonDor') continue;
    push(a.season, { key: `ballonDor:${a.season}`, competitionKind: 'ballonDor', winnerId: a.winnerId });
  }

  return [...bySeason.entries()]
    .map(([season, winners]) => ({ season, winners }))
    .sort((a, b) => b.season - a.season);
}

/** The player's own league id = the modeled league whose `clubs` contain the club. */
export function playerLeagueId(world: WorldStateV2T, clubId: string): string | null {
  for (const [leagueId, league] of Object.entries(world.leagues)) {
    if (league.clubs.includes(clubId)) return leagueId;
  }
  return null;
}
