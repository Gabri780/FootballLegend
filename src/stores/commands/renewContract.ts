import { useCareerStore, persistCareerNow } from '@/stores/careerStore';
import { resetTo } from '@/platform/navigationRef';

export interface RenewContractPayload {
  /** True = Renew (accept new terms); false = Wait (stay, yearsRemaining stays 0). */
  accept: boolean;
}

/**
 * renewContract (CAR-02 fork — the single Phase-1 hinge, D-09). Fires after the
 * EOS summary when `player.contract.yearsRemaining === 0`.
 *
 * - accept → new 2-year deal at 1.5x the current weekly wage (Phase-1 stub;
 *   Phase 2 CAR-07 implements real negotiation). Durable write through the
 *   validated SaveEnvelope with backup rotation (D-14 natural breakpoint).
 * - reject (Wait) → the player stays at the club with yearsRemaining = 0
 *   (Phase-1 placeholder — Phase 2 adds the leave/free-agent path).
 *
 * Either way the choice persists and the stack resets to the Hub.
 *
 * Boundary: imports stores/platform only — never `src/ui/*`.
 */
export function renewContract({ accept }: RenewContractPayload): void {
  const store = useCareerStore.getState();
  const player = store.player;
  if (!player) {
    resetTo('Hub');
    return;
  }

  if (accept) {
    const nextWage = Math.round(player.contract.weeklyWage * 1.5);
    store.renewContract({ length: 2, weeklyWage: nextWage });
  }
  // reject: leave yearsRemaining at 0 (Phase-1 placeholder).

  // Durable write through the validated SaveEnvelope at the natural breakpoint
  // (D-14 backup rotation) so the choice survives a force-quit immediately after
  // the modal closes (INFRA-01).
  void persistCareerNow();
  resetTo('Hub');
}
