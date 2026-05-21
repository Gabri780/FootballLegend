import { useCareerStore, persistCareerNow } from '@/stores/careerStore';
import { useWorldStore } from '@/stores/worldStore';
import { toLiveWorld, toPersistedWorld } from '@/stores/worldSerialization';
import { generateOffers } from '@/domain/career/offerGeneration';
import { resolveCounter, type CounterOffer } from '@/domain/career/negotiation';
import { evaluateReleaseClause } from '@/domain/career/releaseClause';
import { deriveClubOveralls } from '@/domain/world/clubStrength';
import { peakAgeForPosition } from '@/domain/career/peakAge';
import { insertPlayerIntoSquad, removePlayerFromSquad } from '@/domain/world/init';
import { leagueOfClub } from '@/domain/world/leagues';
import { Rng } from '@/domain/rng';
import type { Player, TransferOffer, WorldState } from '@/domain/entities';
import type { TransferOfferV2T } from '@/persistence/schema';
import type { Position } from '@/domain/attributes/schema';

/**
 * 02-02 (CAR-06 / D-01) — transfer-window commands. ALL randomness is computed
 * HERE in the command layer (from rng.transfer / rng.negotiate), never in render
 * (the Phase-1 lesson). Offers are command-driven like advanceMatchday — NOT
 * generated inside tickSeason (tickSeason stays pure of the player's inbox).
 *
 * Boundary: imports stores/domain/platform only — never `src/ui/*`.
 */

/**
 * Derive the player's recent form from their season ratings (a small centered
 * signal: avg rating − 6.5, the neutral baseline). Pure — no RNG.
 */
function deriveForm(): number {
  const ratings = useCareerStore.getState().playerSeasonStats.ratings;
  if (ratings.length === 0) return 0;
  const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
  return avg - 6.5;
}

/** Rebuild (or fetch) the live world for a window operation. */
function ensureLiveWorld(rng: Rng, player: Player): WorldState | null {
  const cached = useWorldStore.getState().live;
  if (cached) return cached;
  const persisted = useCareerStore.getState().world;
  if (!persisted) return null;
  const live = toLiveWorld(persisted, rng);
  useWorldStore.getState().setWorld(live);
  return live;
}

/**
 * openTransferWindow — fire at a window milestone (summer/winter, D-01/D-26).
 * Rebuilds the Rng via fromSnapshot, derives club overalls (D-16 fallback) +
 * the player's form/peak-age, generates the offer batch from rng.transfer, marks
 * any release-clause-unblocked offers (D-08), stores the batch on the inbox, then
 * re-snapshots the Rng + persists. Returns the offer count (0 = quiet window).
 */
export function openTransferWindow(window: 'summer' | 'winter' = 'summer'): number {
  const career = useCareerStore.getState();
  const { player, rngState } = career;
  if (!player || !rngState) return 0;

  const rng = Rng.fromSnapshot(rngState);
  const live = ensureLiveWorld(rng, player);
  if (!live) return 0;

  // Club overalls (persisted value wins; squad-mean fills the gaps — D-16).
  const clubOveralls = deriveClubOveralls(live);
  const worldForOffers: WorldState = { ...live, clubOveralls };

  const offers = generateOffers({
    player,
    world: worldForOffers,
    window,
    form: deriveForm(),
    peakAge: peakAgeForPosition(player.positionId as Position),
    requestedTransfer: career.requestedTransfer,
    rng: rng.transfer,
  });

  // D-08 — flag offers whose fee triggers the player's release clause (the move
  // is unblocked; the player can still reject and stay).
  const flagged: TransferOfferV2T[] = offers.map((o) => ({
    ...o,
    clauseTriggered: evaluateReleaseClause({
      offer: o,
      contract: player.contract,
    }).unblocked,
  }));

  useCareerStore.getState().setTransferInbox(flagged);
  // Persist the inbox + re-snapshot the Rng so a mid-window force-quit resumes
  // with the same batch (RESEARCH Open Q1 — name-derived rng.transfer is stable).
  useCareerStore.getState().setRngState(rng.snapshot());
  void persistCareerNow();

  return flagged.length;
}

/**
 * acceptOffer — move the player to the destination club. Updates the contract
 * (all CAR-07 slots) via the store, then re-seats the player in the live world:
 * remove from the old squad, insert into the destination league's squad. Mirrors
 * the flattened world back + persists. Returns the destination league id.
 */
export function acceptOffer(offer: TransferOffer): string | null {
  const career = useCareerStore.getState();
  const { player, rngState } = career;
  if (!player || !rngState) return null;

  const rng = Rng.fromSnapshot(rngState);
  let live = ensureLiveWorld(rng, player);
  if (!live) return null;

  // Write the accepted offer into the contract + move the player's club.
  useCareerStore.getState().acceptTransferOffer(offer);
  const movedPlayer = useCareerStore.getState().player;
  if (!movedPlayer) return null;

  // Re-seat the player: out of the old squad, into the destination club's squad.
  live = removePlayerFromSquad(live, movedPlayer.id);
  live = insertPlayerIntoSquad(live, movedPlayer, offer.clubId);
  useWorldStore.getState().setWorld(live);

  const destLeague = leagueOfClub(live, offer.clubId);

  // Mirror the flattened world back into the persisted slice + write the save.
  useCareerStore.getState().setWorldPersisted(toPersistedWorld(live));
  void persistCareerNow();

  return destLeague?.leagueId ?? null;
}

/**
 * counterOffer — the player's single counter (D-05). Resolve via rng.negotiate;
 * if accepted, accept the COUNTERED terms; otherwise leave the offer in the inbox
 * for an accept/reject. Returns whether the counter was accepted.
 */
export function counterOffer(offer: TransferOffer, counter: CounterOffer): boolean {
  const career = useCareerStore.getState();
  const { rngState } = career;
  if (!rngState) return false;

  const rng = Rng.fromSnapshot(rngState);
  const result = resolveCounter(offer, counter, rng.negotiate);
  // The counter consumed one rng.negotiate draw — re-snapshot so the next
  // window/negotiation resumes deterministically.
  useCareerStore.getState().setRngState(rng.snapshot());

  if (result.accepted) {
    acceptOffer(result.finalOffer);
  } else {
    void persistCareerNow();
  }
  return result.accepted;
}

/** rejectOffer — drop a single offer from the inbox (the club moves on). */
export function rejectOffer(offerId: string): void {
  const inbox = useCareerStore.getState().transferInbox;
  useCareerStore.getState().setTransferInbox(inbox.filter((o) => o.id !== offerId));
  void persistCareerNow();
}

/**
 * requestTransfer — the player's only proactive lever (D-03). Sets the flag the
 * next openTransferWindow consumes to boost offer odds/volume. The image-cost
 * hook is Phase 3 (we store the flag only, no image system here).
 */
export function requestTransfer(): void {
  useCareerStore.getState().setRequestedTransfer(true);
  void persistCareerNow();
}

/** closeTransferWindow — clear the inbox + the request flag (window closed). */
export function closeTransferWindow(): void {
  useCareerStore.getState().clearTransferInbox();
  useCareerStore.getState().setRequestedTransfer(false);
  void persistCareerNow();
}
