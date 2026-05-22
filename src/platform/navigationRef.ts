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
  | 'CarreraFeed'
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
  // 05-01 (CD-04) — the dedicated full-screen live-match route (modal over the
  // Carrera stack, gestures disabled). watchLive navigates here with the timeline.
  | 'LiveMatch'
  // 05-03 (D-14) — the chained penalty-shootout micro-mode route (slower pacing,
  // the player's penalty input). LiveMatchScreen navigates here on a drawn KO.
  | 'LiveShootout'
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

/**
 * Reset to a single route (clears the back stack). In the Phase-4 tab shell the
 * Carrera home is the BitLife FEED (`Carrera` → `CarreraFeed`, 04-05), so the
 * load-bearing `resetTo('Hub')` calls in the command/match flow (createCareer,
 * matchday/eos "Next", renewContract) re-root the Carrera tab onto the FEED rather
 * than the legacy hub screen — that is the new home. Every other name resets at the
 * container root as before (the funnel flow). The App-level shell/funnel/picker
 * split (driven by `player != null`) flips the root tree on commit; this reset
 * re-roots the focused tab so the back stack is clean.
 */
export function resetTo(name: RootRouteName): void {
  if (!navigationRef.isReady()) return;
  if (name === 'Hub') {
    navigationRef.reset({
      index: 0,
      routes: [{ name: 'Carrera', state: { index: 0, routes: [{ name: 'CarreraFeed' }] } }],
    });
    return;
  }
  navigationRef.reset({ index: 0, routes: [{ name }] });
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
