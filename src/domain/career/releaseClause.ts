import type { Player, TransferOffer } from '../entities';

/**
 * D-08 — release-clause guard. When an AI club's offer fee meets or exceeds the
 * player's release clause, the move is UNBLOCKED: the current club cannot veto.
 * The clause defeats the CLUB, never the player's choice — the player can still
 * reject and stay (that decision lives in the command/negotiation layer).
 *
 * PURE — no RNG, no Date.now. A null clause means there is no clause, so the
 * current club retains its block (unblocked:false).
 */

export interface EvaluateReleaseClauseInput {
  offer: Pick<TransferOffer, 'fee'>;
  contract: Player['contract'];
  /**
   * The triggerable clause amount in raw €, or null when no clause exists. Passed
   * explicitly (rather than read off `contract.releaseClause`) so callers can
   * evaluate hypothetical clauses, but defaults to the contract's own clause.
   */
  releaseClause?: number | null;
}

export interface ReleaseClauseResult {
  /** True when the clause is triggerable by this offer (move unblocked, D-08). */
  unblocked: boolean;
}

export function evaluateReleaseClause({
  offer,
  contract,
  releaseClause,
}: EvaluateReleaseClauseInput): ReleaseClauseResult {
  const clause = releaseClause === undefined ? contract.releaseClause : releaseClause;
  if (clause === null || clause === undefined) {
    return { unblocked: false };
  }
  return { unblocked: offer.fee >= clause };
}
