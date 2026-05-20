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
  | 'Confirm'
  | 'SaveUnreadable'
  | 'HubStub';

export const navigationRef = createNavigationContainerRef();

/** Reset the stack to a single route (clears the back stack — used post-commit). */
export function resetTo(name: RootRouteName): void {
  if (navigationRef.isReady()) {
    navigationRef.reset({ index: 0, routes: [{ name }] });
  }
}
