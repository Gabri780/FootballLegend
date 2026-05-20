import { createCareer, type CreateCareerPayload } from './createCareer';
import { renewContract, type RenewContractPayload } from './renewContract';

/**
 * Command registry (PATTERNS.md L1284) — a thin dispatch seam between the UI and
 * the application-layer mutations. UI screens call `dispatch('createCareer', …)`
 * instead of reaching into the store + domain directly, so the funnel screens
 * stay declarative and the side-effecting commit path lives in one place.
 *
 * Commands are application-layer: they may read/write the store and call domain
 * functions, but MUST NOT import `src/ui/*` (boundaries). They navigate via the
 * platform navigationRef.
 *
 * NOTE: `advanceMatchday` is NOT registered here — it returns a value (the
 * AdvanceMatchdayResult the Hub needs for navigation), which the void-returning
 * dispatch signature can't carry. The Hub imports it directly from
 * `@/stores/commands/advanceMatchday`.
 */
type CommandPayloadMap = {
  createCareer: CreateCareerPayload;
  renewContract: RenewContractPayload;
};

type CommandName = keyof CommandPayloadMap;

const registry: { [K in CommandName]: (payload: CommandPayloadMap[K]) => void } = {
  createCareer,
  renewContract,
};

export function dispatch<K extends CommandName>(name: K, payload: CommandPayloadMap[K]): void {
  registry[name](payload);
}
