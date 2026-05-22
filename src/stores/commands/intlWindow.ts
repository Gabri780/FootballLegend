import { useCareerStore, persistCareerNow, type PendingCallup } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { toLiveWorld, toPersistedWorld } from '@/stores/worldSerialization';
import { evaluateCallup, formFromMinutes, runQualifiers, type IntlWindow } from '@/domain/career/callup';
import { resolveTournament, FORMATS, type TournamentTeam } from '@/domain/competitions/tournament';
import { resolveContinental } from '@/domain/competitions/continental';
import { playerLiveTie } from '@/domain/competitions/liveTrigger';
import { watchLive } from '@/stores/commands/watchLive';
import { deriveClubOveralls } from '@/domain/world/clubStrength';
import { leagueOfClub, SIX_LEAGUE_IDS } from '@/domain/world/leagues';
import { loadLeague } from '@/content/leagueProvider';
import { Rng } from '@/domain/rng';
import { navigateTo } from '@/platform/navigationRef';
import type { WorldState } from '@/domain/entities';
import type { TournamentV2T } from '@/persistence/schema';

/**
 * 02-03 (CAR-09 / WORLD-03 / D-20 / D-24 / D-26) — international-window command.
 *
 * ALL randomness is computed HERE in the command layer (rng.callup for the
 * selection, rng.intl for qualifiers + the summer tournament, rng.cont for the
 * continental cup), rebuilt from the persisted snapshot, never in render (the
 * Phase-1 lesson). International matches are batched at this season-boundary
 * milestone (D-26) — they do NOT interleave the ~38-tap league season.
 *
 * Boundary: imports stores/domain/platform/content only — never `src/ui/*`.
 */

/** Build a nation's aggregate overall from the modeled league of its country. */
function nationOverall(countryId: string, world: WorldState, overalls: Record<string, number>): number {
  // Map the country to its modeled league (if any) and take the top clubs' mean.
  for (const lid of SIX_LEAGUE_IDS) {
    const meta = loadLeague(`league.${lid}`);
    if (meta.country !== countryId) continue;
    const league = world.leagues[lid];
    if (!league) continue;
    const sorted = [...league.clubs].sort((a, b) => (overalls[b] ?? 0) - (overalls[a] ?? 0));
    const top = sorted.slice(0, 5);
    if (top.length === 0) break;
    const sum = top.reduce((acc, id) => acc + (overalls[id] ?? 60), 0);
    return Math.round(sum / top.length);
  }
  // Unmodeled origin country: a moderate international side (deterministic by id).
  let h = 0;
  for (let i = 0; i < countryId.length; i++) h = (h * 31 + countryId.charCodeAt(i)) >>> 0;
  return 70 + (h % 12); // 70..81
}

/** The fixed set of national teams contesting the tournament (the player's + rivals). */
function buildNations(world: WorldState, overalls: Record<string, number>): TournamentTeam[] {
  // Use the 6 modeled-league countries as the strong core; pad with synthetic
  // nations so a 32/24/16-team field is full. Deterministic + stable order.
  const nations: TournamentTeam[] = [];
  const seen = new Set<string>();
  for (const lid of SIX_LEAGUE_IDS) {
    const meta = loadLeague(`league.${lid}`);
    if (seen.has(meta.country)) continue;
    seen.add(meta.country);
    nations.push({ id: meta.country, overall: nationOverall(meta.country, world, overalls) });
  }
  // Synthetic rest-of-world nations to fill the field (stable ids + overalls).
  for (let i = 0; nations.length < 40; i++) {
    const id = `country.NAT${String(i).padStart(2, '0')}`;
    if (seen.has(id)) continue;
    seen.add(id);
    nations.push({ id, overall: 60 + ((i * 5) % 28) }); // 60..87 spread
  }
  return nations;
}

const SHUT: IntlWindow = { active: false };

/**
 * Evaluate the international window after the season boundary. Reads the summer
 * tournaments scheduled by the world clock (passed in by the season-boundary
 * flow), rolls the call-up from rng.callup, and — if called — stores a pending
 * call-up decision + navigates to the CallUp interrupt. Returns true when a
 * call-up decision was raised (the caller should NOT route onward yet).
 */
export function evaluateIntlWindow(tournaments: ('worldCup' | 'euros' | 'copa')[]): boolean {
  const career = useCareerStore.getState();
  const { player, rngState } = career;
  if (!player || !rngState) return false;

  const rng = Rng.fromSnapshot(rngState);
  const window: IntlWindow = { active: true, competition: tournaments[0] ?? 'qualifier' };
  const form = formFromMinutes(player.minutesPlayed);
  const result = evaluateCallup(player, form, window, rng.callup);

  // The call-up consumed one rng.callup draw; re-snapshot so resume is exact.
  useCareerStore.getState().setRngState(rng.snapshot());

  if (!result.called) {
    useCareerStore.getState().setPendingCallup(null);
    void persistCareerNow();
    return false;
  }

  const pending: PendingCallup = {
    nationId: result.nationId,
    reasonKey: result.reasonKey,
    form,
    tournaments,
  };
  useCareerStore.getState().setPendingCallup(pending);
  void persistCareerNow();
  navigateTo('CallUp', undefined);
  return true;
}

/**
 * Accept the call-up (D-20): run the qualifiers (group mini-league, rng.intl) +
 * the summer tournament if one fired (rng.intl) + the continental club cup
 * (rng.cont), store all bracket trees on world.competitions, build the
 * tournament-summary view (including the player's-league domestic-cup champion),
 * snapshot the Rng, persist, and navigate to the summary screen.
 */
export function acceptCallup(): void {
  const career = useCareerStore.getState();
  const { player, rngState, pendingCallup } = career;
  if (!player || !rngState || !pendingCallup) return;

  const rng = Rng.fromSnapshot(rngState);
  const persisted = useCareerStore.getState().world;
  if (!persisted) return;
  const live = useWorldStore.getState().live ?? toLiveWorld(persisted, rng);
  useWorldStore.getState().setWorld(live);

  const overalls = deriveClubOveralls(live);
  const nations = buildNations(live, overalls);
  const nationId = pendingCallup.nationId;
  const nation = nations.find((n) => n.id === nationId) ?? {
    id: nationId,
    overall: nationOverall(nationId, live, overalls),
  };
  const rivals = nations.filter((n) => n.id !== nationId).slice(0, 3);

  // (1) Qualifiers — a group mini-league (D-24), rng.intl, with the player line.
  const quali = runQualifiers(nation, rivals, player, rng.intl);

  // (2) Summer tournament (group + KO), rng.intl, if the world clock fired one.
  const competitions: Record<string, unknown> = { ...live.competitions };
  let tournamentSummary: { kind: string; champion: string } | null = null;
  const kind = pendingCallup.tournaments[0];
  if (kind) {
    const format = FORMATS[kind];
    const field = nations.slice(0, format.teamCount);
    // Ensure the player's nation is in the field.
    if (!field.some((n) => n.id === nationId)) field[field.length - 1] = nation;
    const season = career.currentDate.season;
    const resolved: TournamentV2T = resolveTournament(field, kind, format, season, rng.intl);
    competitions[`${kind}.s${season}`] = resolved;
    tournamentSummary = { kind: resolved.kind, champion: resolved.champion };
  }

  // (3) Continental club cup (D-15), rng.cont.
  const season = career.currentDate.season;
  const continental = resolveContinental(live, season, rng.cont);
  competitions[`continental.s${season}`] = continental;

  // (4) The player's-league domestic-cup champion (D-13) for the summary line.
  const playerLeague = leagueOfClub(live, player.contract.clubId);
  let domesticCupChampion: string | null = null;
  let domesticCupLeagueId: string | null = null;
  if (playerLeague) {
    const cupKey = Object.keys(competitions).find((k) =>
      k.startsWith(`domesticCup.${playerLeague.leagueId}.`),
    );
    if (cupKey) {
      const cup = competitions[cupKey] as TournamentV2T;
      domesticCupChampion = cup.champion;
      domesticCupLeagueId = playerLeague.leagueId;
    }
  }

  // Persist the brackets on the live + persisted world.
  const updatedLive: WorldState = { ...live, competitions };
  useWorldStore.getState().setWorld(updatedLive);
  useCareerStore.getState().setWorldPersisted(toPersistedWorld(updatedLive));

  useCareerStore.getState().setTournamentSummary({
    nationId,
    qualifier: quali.playerLine,
    tournament: tournamentSummary,
    continentalChampion: continental.champion,
    domesticCupChampion,
    domesticCupLeagueId,
  });
  useCareerStore.getState().setPendingCallup(null);
  useCareerStore.getState().setRngState(rng.snapshot());
  void persistCareerNow();

  // 05-01 (D-01 / D-04 — auto-live late KO). The continental club cup resolved
  // above at the SINGLE canonical site (Open Q2 RESOLVED — NOT in tickSeason). If
  // the player's club reaches a qualifying continental KO (R16 onward, CAR-03) AND
  // the player is fit to play (D-04 player-must-play gate), route the SAME resolved
  // tie through the live presentation instead of the aggregate summary. The bracket
  // stays batched and the aggregate outcome (continental.champion) is UNCHANGED —
  // watchLive only ADDS texture from rng.liveMatch (zero base draws, SC5 holds).
  const liveTie = playerLiveTie(continental, player.contract.clubId, 'continental');
  if (liveTie && isPlayerFit()) {
    watchLive(liveTie.tie, {
      teamId: player.contract.clubId,
      competitionKey: `continental.s${season}`,
      round: liveTie.round,
      kind: 'continental',
      // CR-02: a genuine KO tie (R16+) that finishes level needs a winner → supply
      // the shootout micro-mode.
      needsShootout: true,
    });
    return; // Live route shown — skip the aggregate TournamentSummary.
  }

  navigateTo('TournamentSummary', undefined);
}

/**
 * 05-01 (D-04 player-must-play gate) — the player plays a continental club KO only
 * if fit. Reuse the SAME injury-availability signal the league path uses
 * (life.health.injury.recoveryMatchdaysRemaining): a player mid-recovery is NOT in
 * their squad and would resolve in aggregate, so they get no live presentation
 * (no protagonist → aggregate, the cut "spectator from the bench" idea). A null
 * injury (or zero recovery) means fit.
 */
function isPlayerFit(): boolean {
  const injury = useCareerStore.getState().life?.health.injury ?? null;
  return (injury?.recoveryMatchdaysRemaining ?? 0) === 0;
}

/** Decline the call-up (D-20): clear the pending decision, persist, no run. */
export function declineCallup(): void {
  // Still consult the continental cup + domestic-cup champion for the summary?
  // No — declining means the player skips international duty; the continental
  // cup (a CLUB competition) still resolves in tickSeason, but there is no
  // player international run, so we simply clear the decision and route onward.
  useCareerStore.getState().setPendingCallup(null);
  void persistCareerNow();
}

/** Evaluate the window with no scheduled tournament (qualifiers-only summer). */
export function evaluateQualifiersWindow(): boolean {
  return evaluateIntlWindow([]);
}

/** Test/clear helper — drop any pending call-up + summary. */
export function clearIntl(): void {
  useCareerStore.getState().setPendingCallup(null);
  useCareerStore.getState().setTournamentSummary(null);
}

// re-export for the SHUT guard used by tests that need the inactive window shape.
export { SHUT as INTL_WINDOW_SHUT };
