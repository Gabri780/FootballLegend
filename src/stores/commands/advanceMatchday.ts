import {
  useCareerStore,
  persistCareerNow,
  flushClosedSeasonToHistory,
} from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { toLiveWorld, toPersistedWorld } from '@/stores/worldSerialization';
import { tickMatchday } from '@/domain/time/tickMatchday';
import { endOfSeasonDelta } from '@/domain/progression/endOfSeasonDelta';
import { insertPlayerIntoSquad } from '@/domain/world/init';
import { leagueOfClub } from '@/domain/world/leagues';
import { Rng } from '@/domain/rng';
import type { Player, WorldState } from '@/domain/entities';
import type { MatchResultV1T, PlayerLineV1T } from '@/persistence/schema';
import { navigateTo, resetTo } from '@/platform/navigationRef';
import { openTransferWindow } from '@/stores/commands/transferWindow';
import { evaluateIntlWindow } from '@/stores/commands/intlWindow';
import { computeSeasonGala } from '@/stores/commands/seasonGala';
import { tournamentForSeason } from '@/domain/competitions/worldClock';

/**
 * The flavor outcome class is derived from the user-player's line for the match.
 * Computed HERE (in the command, from rng.flavor) and written into the result so
 * the UI render path never touches the Rng — keeping flavor variation OUT of the
 * SC5-deterministic match stream (rng.match) AND stable across re-renders.
 */
export type FlavorClass =
  | 'youScored.winner'
  | 'youScored.equalizer'
  | 'youScored.consolation'
  | 'youAssisted'
  | 'youSubbedOff'
  | 'uneventful';

/** Count of lines authored per class in flavor.json (CD-09) — the rng.flavor range. */
const FLAVOR_COUNTS: Record<FlavorClass, number> = {
  'youScored.winner': 12,
  'youScored.equalizer': 6,
  'youScored.consolation': 6,
  youAssisted: 10,
  youSubbedOff: 8,
  uneventful: 12,
};

/** The result a matchday tap returns to the UI (NOT persisted — runtime only). */
export interface AdvanceMatchdayResult {
  /** The user-player's match for this matchday (null when they didn't feature). */
  userMatch: MatchResultV1T | null;
  /** The fully-resolved `flavor:match.<class>.<n>` key (computed from rng.flavor). */
  flavorKey: string;
  /** True when this tap completed matchday 34 (the UI routes to EosSummary). */
  seasonEnded: boolean;
  /** The week (1..34) this tap resolved. */
  week: number;
  season: number;
}

/**
 * Classify the user's match outcome into a flavor class (D-12). Pure — depends
 * only on the line + scoreline, never on RNG. The actual sentence index is then
 * sampled from rng.flavor by the caller.
 */
function classifyOutcome(line: PlayerLineV1T | null, result: MatchResultV1T): FlavorClass {
  if (!line) return 'uneventful';

  const isHome = line.clubId === result.homeId;
  const teamGoals = isHome ? result.homeGoals : result.awayGoals;
  const oppGoals = isHome ? result.awayGoals : result.homeGoals;

  if (line.goals > 0) {
    if (teamGoals > oppGoals) return 'youScored.winner';
    if (teamGoals === oppGoals) return 'youScored.equalizer';
    return 'youScored.consolation';
  }
  if (line.assists > 0) return 'youAssisted';
  // Phase 1: minutes are always 90 (no rotation), so youSubbedOff is reserved
  // for future use; an uneventful 90 is the default no-contribution narration.
  return 'uneventful';
}

/**
 * Reconstruct the live world for the tick. On the first tap of a session the
 * worldStore is empty, so rebuild it from the persisted careerStore.world (the
 * createCareer seed shape OR an already-expanded saved world) via toLiveWorld,
 * then insert the user-player into their club's squad if it isn't there yet.
 */
function ensureLiveWorld(rng: Rng, player: Player): WorldState {
  const cached = useWorldStore.getState().live;
  if (cached) return cached;

  const persisted = useCareerStore.getState().world;
  if (!persisted) {
    throw new Error('advanceMatchday: no persisted world to hydrate');
  }

  let live = toLiveWorld(persisted, rng);
  // Insert the user-player if the rebuilt world doesn't already contain them
  // (the seed-shape expansion produces NPC-only squads; an already-expanded save
  // already has the player inserted). The player's club may live in any league.
  const clubId = player.contract.clubId;
  const playerLeague = leagueOfClub(live, clubId);
  const inSquad = (playerLeague?.squads[clubId] ?? []).some((m) => m.id === player.id);
  if (!inSquad) {
    live = insertPlayerIntoSquad(live, player, clubId);
  }
  useWorldStore.getState().setWorld(live);
  return live;
}

/**
 * advanceMatchday (CAR-02 / D-11) — one Hub tap resolves one matchday.
 *
 * Resume contract (INFRA-02, the load-bearing SC3 capability): reconstruct the
 * live Rng via `Rng.fromSnapshot(careerStore.rngState)`, tick, then write
 * `setRngState(rng.snapshot())` so a kill/relaunch resumes the exact stream. The
 * flattened world is mirrored into careerStore.world and the MMKV writes are
 * flushed after EACH tick (D-14 natural breakpoint) so a force-quit mid-season
 * resumes at the exact week.
 *
 * At matchday 34 the season rolls over: apply the EOS aging delta to the Player,
 * decrement the contract, reset the season stats, and navigate to EosSummary.
 *
 * Boundary: imports stores/domain/platform only — never `src/ui/*`.
 */
export function advanceMatchday(): AdvanceMatchdayResult | null {
  const career = useCareerStore.getState();
  const { player, rngState } = career;
  if (!player || !rngState) return null;

  // (1) Resume the deterministic stream from the persisted snapshot.
  const rng = Rng.fromSnapshot(rngState);

  // (2) Rebuild / fetch the live world, locate the player's league, tick its
  // current matchday (02-01 — the live tick operates on the player's own league).
  const live = ensureLiveWorld(rng, player);
  const playerLeague = leagueOfClub(live, player.contract.clubId);
  if (!playerLeague) return null;
  const weekResolved = playerLeague.calendar.week;
  const seasonResolved = playerLeague.calendar.season;
  const matchdaysThisSeason = playerLeague.calendar.matchdaysPerSeason;
  const tick = tickMatchday(playerLeague, rng, player.id);

  // (3) Extract the user-player's match + line for this matchday.
  const userMatch =
    tick.results.find((r) => r.playerLine && r.playerLine.playerId === player.id) ?? null;
  const userLine = userMatch?.playerLine ?? null;

  // (4) Compute the flavor key from rng.flavor (OUT of the render path, SC5-safe).
  const klass = classifyOutcome(userLine, userMatch ?? tick.results[0]);
  const n = rng.flavor.nextInt(1, FLAVOR_COUNTS[klass]);
  const flavorKey = `flavor:match.${klass}.${n}`;

  // (5) Commit the tick to the live world store + fold the line into season stats.
  useWorldStore.getState().applyTickResult(tick, player.id);
  useCareerStore.getState().applyMatchResult(userLine);

  const isSeasonEnd = weekResolved >= matchdaysThisSeason;

  if (isSeasonEnd) {
    // (6a) End-of-season: aging delta on the user-player (D-08), decrement the
    // contract, reset season stats, roll currentDate to {season+1, week:1}.
    const seasonMinutes = useCareerStore.getState().playerSeasonStats.minutes;
    const eos = endOfSeasonDelta({ player, seasonMinutes, rng: rng.world });
    // 02-04 (WORLD-04 / D-27) — compute the season gala BEFORE applying the EOS
    // delta (the awards reflect the just-finished season's player + the live star
    // roster). rng.award/rng.cont are name-derived (zero base draws) so this does
    // NOT advance the persisted resume cursor. Store it for the gala screen.
    const gala = computeSeasonGala(player, seasonResolved);
    useCareerStore.getState().setGala(gala);
    // 02-GAP (SC3 / CR-02) — if the player won THIS season's Ballon d'Or, record it
    // in their recency ledger so next season's gala candidate carries the
    // >3-consecutive penalty (mirrors tickSeason's named-star ledger update).
    if (gala?.awards.some((a) => a.kind === 'ballonDor' && a.winnerId === player.id)) {
      useCareerStore.getState().applyBallonDorWin(seasonResolved);
    }
    useCareerStore.getState().applyEosDelta(eos);
    useCareerStore.getState().decrementContract();
    useCareerStore.getState().setCurrentDate({ season: seasonResolved + 1, week: 1 });
    // 02-05 (D-35/D-36) — flush the just-closed season's player matches + summary
    // to SQLite (append-only) and drop them from the live MMKV world so the
    // durable blob stays well under ~500 KB across decades. The gala (just
    // computed) supplies the season's champions + awards. Fire-and-forget: the
    // SQLite write is off the matchday-tap hot path; a failed flush leaves the
    // matches in MMKV (safe — they re-flush next close).
    void flushClosedSeasonToHistory(seasonResolved);
    // Keep the just-finished season's stats available for the EOS card render;
    // the EosSummary screen reads playerSeasonStats then dismisses to the Hub,
    // which is when the next tick's applyMatchResult starts a fresh tally. We
    // reset here so the Hub shows a clean slate immediately after EOS.
  } else {
    useCareerStore.getState().setCurrentDate({ season: seasonResolved, week: weekResolved + 1 });
  }

  // (7) Persist: mirror the flattened world, re-snapshot the Rng, then write the
  // validated SaveEnvelope (INFRA-01). persistCareerNow rotates the backup (D-14)
  // and flushes the debounced write so a force-quit mid-season resumes at the exact
  // week. Fire-and-forget keeps the matchday tap responsive (no UI hitch, D-13);
  // the underlying flush is synchronous up to the awaited durable write.
  const updatedLive = useWorldStore.getState().live;
  if (updatedLive) {
    useCareerStore.getState().setWorldPersisted(toPersistedWorld(updatedLive));
  }
  useCareerStore.getState().setRngState(rng.snapshot());
  void persistCareerNow();

  return {
    userMatch,
    flavorKey,
    seasonEnded: isSeasonEnd,
    week: weekResolved,
    season: seasonResolved,
  };
}

/** Navigate to the matchday week-summary screen with the tick result. */
export function goToMatchday(result: AdvanceMatchdayResult): void {
  if (result.seasonEnded) {
    navigateTo('EosSummary', { result });
  } else {
    navigateTo('Matchday', { result });
  }
}

/**
 * 02-04 (D-27) — from the EOS card, route to the season GALA (awards) when one was
 * computed this season close, otherwise fall straight through to the post-EOS flow
 * (transfer window / contract). The gala screen then calls dismissEos to continue.
 */
export function dismissEosToGala(): void {
  if (useCareerStore.getState().lastGala) {
    navigateTo('SeasonGala', undefined);
    return;
  }
  dismissEos();
}

/**
 * Dismiss the EOS card. 02-02 (D-01/D-26): the SUMMER transfer window opens
 * between seasons — open it (offers are command-driven, computed from
 * rng.transfer) and, if a batch landed, route to the TransferInbox so the player
 * reviews offers BEFORE the contract-renewal flow. With no offers, fall through
 * to ContractRenewal (if the contract expired) or the Hub.
 */
export function dismissEos(): void {
  // Clear the gala now that the player has passed through the EOS → gala flow.
  useCareerStore.getState().setGala(null);
  // Reset the just-shown season's stats now that the card is dismissed.
  useCareerStore.getState().resetSeasonStats();

  const offerCount = openTransferWindow('summer');
  if (offerCount > 0) {
    navigateTo('TransferInbox', undefined);
    return;
  }

  routeAfterWindow();
}

/**
 * After the transfer window resolves (inbox dismissed or no offers), evaluate the
 * international window (D-24/D-26 — batched at the season boundary). The summer
 * after the just-finished season may host a tournament (worldClock). If the
 * player is called up, evaluateIntlWindow raises a CallUp decision interrupt and
 * returns true — we STOP routing (the call-up flow routes onward via
 * routeAfterIntl). Otherwise fall through to ContractRenewal / Hub.
 */
export function routeAfterWindow(): void {
  useCareerStore.getState().clearTransferInbox();

  // The summer after the just-finished season: currentDate already rolled to the
  // NEW season at EOS, so the finished season is currentDate.season - 1.
  const season = Math.max(1, useCareerStore.getState().currentDate.season - 1);
  const tournaments = tournamentForSeason(season);
  const raised = evaluateIntlWindow(tournaments);
  if (raised) return; // CallUp interrupt shown — the call-up flow routes onward.

  routeAfterIntl();
}

/**
 * Route after the international window resolves (call-up declined, run finished,
 * or no call-up): ContractRenewal when the contract expired, else the Hub.
 */
export function routeAfterIntl(): void {
  const player = useCareerStore.getState().player;
  if (player && player.contract.yearsRemaining === 0) {
    navigateTo('ContractRenewal', undefined);
  } else {
    resetTo('Hub');
  }
}
