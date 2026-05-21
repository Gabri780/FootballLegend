import { createNavigationContainerRef } from '@react-navigation/native';

/**
 * Platform-level navigation ref so the application layer (stores/commands) can
 * imperatively navigate WITHOUT importing `src/ui/*` (boundaries: stores must
 * not depend on ui). The NavigationContainer in App.tsx attaches this ref; the
 * createCareer command calls `resetTo('HubStub')` after committing the Player.
 *
 * Route names are kept as a loose string union here to avoid a stores→ui type
 * import; navigation.tsx owns the authoritative screen registry.
 */
export type RootRouteName =
  | 'Origin'
  | 'Position'
  | 'Attributes'
  | 'StartingClub'
  | 'LeagueClub'
  | 'Confirm'
  | 'SaveUnreadable'
  | 'Hub'
  | 'PlayerCard'
  | 'SubStats'
  | 'Matchday'
  | 'EosSummary'
  | 'ContractRenewal'
  | 'TransferInbox'
  | 'CallUp'
  | 'TournamentSummary'
  | 'SeasonGala'
  // 03-05 (D-06) — the life-event interrupt modal (03-06 builds the screen; this
  // route name is the seam advanceMatchday's routeToHubOrLifeEvent navigates to).
  | 'LifeEvent'
  // 03-06 (D-26) — the Life tab + per-system state views (REL/MONEY/IMG/HEALTH).
  | 'Life'
  | 'Relationships'
  | 'MoneyView'
  | 'ImageView'
  | 'HealthView'
  | 'Settings';

export const navigationRef = createNavigationContainerRef();

/** Reset the stack to a single route (clears the back stack — used post-commit). */
export function resetTo(name: RootRouteName): void {
  if (navigationRef.isReady()) {
    navigationRef.reset({ index: 0, routes: [{ name }] });
  }
}

/** Push a route with optional params (commands navigate without importing src/ui). */
export function navigateTo(name: RootRouteName, params?: object): void {
  if (navigationRef.isReady()) {
    // navigate is typed against the inferred param list; the route registry lives
    // in navigation.tsx, so we cast through a loose signature here (the route-name
    // union is the authoritative guard).
    (navigationRef.navigate as (n: string, p?: object) => void)(name, params);
  }
}
