import {
  useCareerStore,
  persistCareerNow,
  flushClosedSeasonToHistory,
} from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { toLiveWorld, toPersistedWorld } from '@/stores/worldSerialization';
import { tickMatchday } from '@/domain/time/tickMatchday';
import { endOfSeasonDelta } from '@/domain/progression/endOfSeasonDelta';
import { insertPlayerIntoSquad, removePlayerFromSquad } from '@/domain/world/init';
import { leagueOfClub } from '@/domain/world/leagues';
import { decrementRecovery } from '@/domain/life/health/injury';
import { Rng } from '@/domain/rng';
import type { Player, WorldState } from '@/domain/entities';
import type { BracketTieV2T, MatchResultV1T, PlayerLineV1T } from '@/persistence/schema';
import { navigateTo, resetTo } from '@/platform/navigationRef';
import { openTransferWindow } from '@/stores/commands/transferWindow';
import { evaluateIntlWindow } from '@/stores/commands/intlWindow';
import { computeSeasonGala } from '@/stores/commands/seasonGala';
import { runLifeBeatCommand } from '@/stores/commands/lifeBeat';
import { watchLive } from '@/stores/commands/watchLive';
import { tournamentForSeason } from '@/domain/competitions/worldClock';

/**
 * 03-05 (D-01 / CD-05 / Pattern 4) — the MONTHLY life clock derived from the
 * football week. Life runs ~LIFE_BEATS_PER_SEASON beats per season; the cadence is
 * `floor(matchdaysPerSeason / LIFE_BEATS_PER_SEASON)` matchdays per beat. For an
 * 18-club league (34 matchdays) at 9 beats → a beat every 3 matchdays, plus one at
 * season close. Football resolves FIRST, THEN the life beat fires (CD-05 priority).
 */
export const LIFE_BEATS_PER_SEASON = 9;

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
 * 03-05 (Pitfall 2 / T-03-13 / LIFE-HEALTH-01) — reconcile the player's squad
 * membership against their injury state BEFORE the tick (the tightest seam in the
 * phase). An injured player (recoveryMatchdaysRemaining > 0) is REMOVED from their
 * squad so `tickMatchday` produces NO player line (a real absence — minutes/form/
 * call-ups all respond). A fit player is (re-)inserted. Returns the reconciled
 * world; the caller sets it on the worldStore. Pure on the world input.
 */
function reconcileInjuryAvailability(live: WorldState, player: Player): WorldState {
  const injury = useCareerStore.getState().life?.health.injury ?? null;
  const injured = (injury?.recoveryMatchdaysRemaining ?? 0) > 0;
  const clubId = player.contract.clubId;
  const playerLeague = leagueOfClub(live, clubId);
  const inSquad = (playerLeague?.squads[clubId] ?? []).some((m) => m.id === player.id);

  if (injured && inSquad) {
    return removePlayerFromSquad(live, player.id);
  }
  if (!injured && !inSquad) {
    return insertPlayerIntoSquad(live, player, clubId);
  }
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

  // (2) Rebuild / fetch the live world, then reconcile the player's squad
  // membership against their injury state (Pitfall 2): an injured player is
  // removed so the tick produces no line; a fit one is (re-)inserted. Locate the
  // player's league + tick its current matchday (02-01 — the player's own league).
  let live = ensureLiveWorld(rng, player);
  live = reconcileInjuryAvailability(live, player);
  useWorldStore.getState().setWorld(live);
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

  // (5b) INJURY RECOVERY (Pitfall 2) — decrement the recovery countdown one
  // matchday; clears the injury (null) when it reaches 0, so the next tick's
  // reconcileInjuryAvailability re-inserts the player and they feature again.
  const curLife = useCareerStore.getState().life;
  if (curLife?.health.injury) {
    const nextInjury = decrementRecovery(curLife.health.injury);
    useCareerStore.getState().setLife({
      ...curLife,
      health: { ...curLife.health, injury: nextInjury },
    });
  }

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

  // (6c) LIFE-CLOCK INTERLEAVE (D-01 / CD-05 / Pattern 4) — AFTER football resolves
  // (CD-05 priority: football first, THEN life). Fire ONE neutral derived beat when
  // this tap crossed a cadence boundary (every `cadence` matchdays) OR at season
  // close. runLifeBeatCommand() resumes the same Rng snapshot, runs the beat, and
  // raises any pendingLifeEvent / badge; it consumes only name-derived life streams
  // (baseState stays 3 — the resume cursor + golden are unperturbed).
  const cadence = Math.max(1, Math.floor(matchdaysThisSeason / LIFE_BEATS_PER_SEASON));
  const crossedBoundary = weekResolved % cadence === 0;
  if (isSeasonEnd || crossedBoundary) {
    runLifeBeatCommand();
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

/**
 * 05-02 (D-02 / CD-05 — the opt-in "Watch live" half). Given the player's ALREADY-
 * RESOLVED league match for the week (the `userMatch` advanceMatchday produced),
 * play it out LIVE without altering the outcome. Builds a `BracketTieV2T`-shaped
 * input from the SAME resolved scoreline (homeGoals/awayGoals — NEVER a second
 * resolveMatch call, T-05-05) and routes through `watchLive`, REUSING the resolved
 * result. The default advance path (goToMatchday → aggregate summary) is unchanged
 * (D-02 pacing intact); this is the secondary, opt-in path off the matchday surface.
 *
 * Determinism (CD-05 / SC5): the scoreline is read from `userMatch`, never recomputed
 * — the aggregate golden stays byte-identical. `watchLive` consumes only the
 * name-derived `rng.liveMatch` stream (zero base draws) for the texture + synthesized
 * line, so the persisted aggregate outcome is unperturbed.
 */
export function watchLiveLeagueMatch(userMatch: MatchResultV1T): void {
  const player = useCareerStore.getState().player;
  if (!player) return;

  const teamId = player.contract.clubId;
  // Build the synthetic tie from the RESOLVED scoreline (no re-roll). The advancer
  // is the higher-scoring side (home on a level scoreline) — irrelevant to a league
  // fixture, but the BracketTieV2 shape requires it; the live layer never reads it
  // for a league match (a league match is NOT a knockout tie and never has a
  // shootout — CR-02: `needsShootout: false` enforces this structurally).
  const advancerId =
    userMatch.homeGoals >= userMatch.awayGoals ? userMatch.homeId : userMatch.awayId;
  const tie: BracketTieV2T = {
    homeId: userMatch.homeId,
    awayId: userMatch.awayId,
    homeGoals: userMatch.homeGoals,
    awayGoals: userMatch.awayGoals,
    advancerId,
  };

  // The league fixture's competition key + round (a stable, displayName-resolvable
  // id — INFRA-04: 'League' is a t()/displayName label, never a raw club name).
  // CR-02: typed `kind: 'league'` (not mislabelled 'continental') and
  // `needsShootout: false` — a drawn league match must NOT spawn a penalty shootout.
  watchLive(tie, {
    teamId,
    competitionKey: `league.s${userMatch.season}.w${userMatch.week}`,
    round: 'League',
    kind: 'league',
    needsShootout: false,
  });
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
    routeToHubOrLifeEvent();
  }
}

/**
 * 03-05 (D-06 / CD-05) — the final hop before the Hub: if the life clock raised a
 * MAJOR event this beat, surface its modal AFTER the matchday/season result but
 * BEFORE the Hub (CD-05 priority: football first, then life). Otherwise land on the
 * Hub. The UI's life-event modal (03-06) resolves the choice via resolveLifeEvent,
 * which clears the pending event and routes back through here to the Hub.
 *
 * Exported so the matchday screen's "Next" handler (a normal, non-EOS tap) can call
 * it directly: a beat fired mid-season raises a pendingLifeEvent, and this surfaces
 * the modal before returning the player to the Hub.
 */
export function routeToHubOrLifeEvent(): void {
  if (useCareerStore.getState().pendingLifeEvent) {
    navigateTo('LifeEvent', undefined);
    return;
  }
  resetTo('Hub');
}
