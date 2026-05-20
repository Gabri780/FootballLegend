import { createCareer, type CreateCareerPayload } from './createCareer';

/**
 * Command registry (PATTERNS.md L1284) — a thin dispatch seam between the UI and
 * the application-layer mutations. UI screens call `dispatch('createCareer', …)`
 * instead of reaching into the store + domain directly, so the funnel screens
 * stay declarative and the side-effecting commit path lives in one place.
 *
 * Commands are application-layer: they may read/write the store and call domain
 * functions, but MUST NOT import `src/ui/*` (boundaries). They navigate via the
 * platform navigationRef.
 */
type CommandPayloadMap = {
  createCareer: CreateCareerPayload;
};

type CommandName = keyof CommandPayloadMap;

const registry: { [K in CommandName]: (payload: CommandPayloadMap[K]) => void } = {
  createCareer,
};

export function dispatch<K extends CommandName>(name: K, payload: CommandPayloadMap[K]): void {
  registry[name](payload);
}
