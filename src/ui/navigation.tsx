import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { OriginScreen } from './screens/character-creation/origin';
import { PositionScreen } from './screens/character-creation/position';
import { AttributesScreen } from './screens/character-creation/attributes';
import { StartingClubScreen } from './screens/character-creation/starting-club';
import { LeagueClubScreen } from './screens/character-creation/league-club';
import { ConfirmScreen } from './screens/character-creation/confirm';
import { SaveUnreadableScreen } from './screens/system/save-unreadable';
import { SettingsScreen } from './screens/system/settings';
import { HubScreen } from './screens/career/hub';
import { CarreraFeed } from './screens/carrera/CarreraFeed';
import { PlayerCardScreen } from './screens/career/player-card';
import { SubStatsScreen } from './screens/career/sub-stats';
import { MatchdayScreen } from './screens/career/matchday';
import { EosSummaryScreen } from './screens/career/eos-summary';
import { ContractRenewalScreen } from './screens/career/contract-renewal';
import { TransferInboxScreen } from './screens/career/transfer-inbox';
import { CallUpScreen } from './screens/career/call-up';
import { TournamentSummaryScreen } from './screens/career/tournament-summary';
import { SeasonGalaScreen } from './screens/career/season-gala';
import { LiveMatchScreen } from './screens/live/LiveMatchScreen';
import { ShootoutScreen } from './screens/live/ShootoutScreen';
import { LifeTab } from './screens/life/LifeTab';
import { RelationshipsView } from './screens/life/RelationshipsView';
import { MoneyView } from './screens/life/MoneyView';
import { ImageView } from './screens/life/ImageView';
import { HealthView } from './screens/life/HealthView';
import { LifeEventModal } from './screens/life/LifeEventModal';
import { HistoryTimeline } from './screens/history/HistoryTimeline';
import { SeasonDrillDown } from './screens/history/SeasonDrillDown';
import { EquipoMundo } from './screens/world/EquipoMundo';
import { PalmaresView } from './screens/world/PalmaresView';
import { View, StyleSheet } from 'react-native';
import { AppTabBar } from './shell/AppTabBar';
import { PersistentHeader } from './shell/PersistentHeader';
import { InterruptLayer } from './shell/InterruptLayer';
import { BackHandlerProvider } from './shell/BackHandler';

/**
 * Phase-4 navigation (D-01/D-02). The flat 23-route stack is restructured into the
 * hybrid bottom-tab shell: five per-tab native stacks (Carrera / Vida / Mundo /
 * Historial / Ajustes) wrapped by a `createBottomTabNavigator` with a custom
 * `AppTabBar`. The character-creation funnel stays a SEPARATE pre-shell native
 * stack (`FunnelStack`) — it runs before the tab shell mounts. The `PersistentHeader`
 * (CD-05) and the global blocking `InterruptLayer` (D-08) are SIBLINGS of the tab
 * navigator (not nav headers), with the Android hardware-back rules (CD-01) wired
 * by `BackHandlerProvider`. `headerShown:false` everywhere — screens own their own
 * back affordance / the shell owns the header.
 */

// Per-tab + funnel route names (the imperative `navigateTo` registry in
// navigationRef.ts mirrors these).
export type FunnelRoute =
  | 'Origin'
  | 'Position'
  | 'Attributes'
  | 'StartingClub'
  | 'LeagueClub'
  | 'Confirm'
  | 'SaveUnreadable';

export type RootRoute =
  | FunnelRoute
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
  | 'LiveMatch'
  | 'LiveShootout'
  | 'Life'
  | 'LifeEvent'
  | 'Relationships'
  | 'MoneyView'
  | 'ImageView'
  | 'HealthView'
  | 'World'
  | 'Palmares'
  | 'History'
  | 'SeasonDrillDown'
  | 'Settings';

const Funnel = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const CarreraNav = createNativeStackNavigator();
const VidaNav = createNativeStackNavigator();
const MundoNav = createNativeStackNavigator();
const HistorialNav = createNativeStackNavigator();
const AjustesNav = createNativeStackNavigator();

const stackOptions = { headerShown: false } as const;

/**
 * CarreraStack (D-02) — the career loop: the hub + match/season flow + the
 * interrupt-decision screens (transfer inbox, call-up, contract renewal, life
 * event, tournament/season summaries). The imperative `navigateTo(...)` calls in
 * the command layer push these on the focused (Carrera) stack; the `InterruptLayer`
 * additionally enforces the D-08 blocking contract over the tabs.
 */
function CarreraStack() {
  return (
    <CarreraNav.Navigator screenOptions={stackOptions}>
      {/* 04-05 (D-03/D-04) — the BitLife home feed replaces the old hub-as-home; the
          hub stays registered for the legacy player-card/league-table snippet. */}
      <CarreraNav.Screen name="CarreraFeed" component={CarreraFeed} />
      <CarreraNav.Screen name="Hub" component={HubScreen} />
      <CarreraNav.Screen name="PlayerCard" component={PlayerCardScreen} />
      <CarreraNav.Screen name="SubStats" component={SubStatsScreen} />
      <CarreraNav.Screen name="Matchday" component={MatchdayScreen} />
      <CarreraNav.Screen name="EosSummary" component={EosSummaryScreen} />
      <CarreraNav.Screen name="TransferInbox" component={TransferInboxScreen} />
      <CarreraNav.Screen name="CallUp" component={CallUpScreen} />
      <CarreraNav.Screen name="TournamentSummary" component={TournamentSummaryScreen} />
      <CarreraNav.Screen name="SeasonGala" component={SeasonGalaScreen} />
      <CarreraNav.Group screenOptions={{ presentation: 'transparentModal' }}>
        <CarreraNav.Screen name="ContractRenewal" component={ContractRenewalScreen} />
        <CarreraNav.Screen name="LifeEvent" component={LifeEventModal} />
      </CarreraNav.Group>
      {/* 05-01 (CD-04) — the live match is a dedicated FULL-screen modal route over
          the Carrera stack with gestures disabled (D-08 blocking via navigation):
          the only exits are watch-to-end or Skip, both applying identical
          consequences (D-07). Back is consumed → Skip (handled in-screen). */}
      <CarreraNav.Group screenOptions={{ presentation: 'fullScreenModal', gestureEnabled: false }}>
        <CarreraNav.Screen name="LiveMatch" component={LiveMatchScreen} />
        {/* 05-03 (D-14) — the chained shootout micro-mode, same blocking modal
            semantics (gestures disabled): reached when a KO timeline ends level. */}
        <CarreraNav.Screen name="LiveShootout" component={ShootoutScreen} />
      </CarreraNav.Group>
    </CarreraNav.Navigator>
  );
}

/** VidaStack (D-02) — the Phase-3 Life tab + the four per-system views. */
function VidaStack() {
  return (
    <VidaNav.Navigator screenOptions={stackOptions}>
      <VidaNav.Screen name="Life" component={LifeTab} />
      <VidaNav.Screen name="Relationships" component={RelationshipsView} />
      <VidaNav.Screen name="MoneyView" component={MoneyView} />
      <VidaNav.Screen name="ImageView" component={ImageView} />
      <VidaNav.Screen name="HealthView" component={HealthView} />
    </VidaNav.Navigator>
  );
}

/**
 * MundoStack (D-05) — Equipo/Mundo (04-07). The tab roots on `EquipoMundo` (the
 * 3-segment Liga/Copas/Selección selector + the Roll-of-honour entry); the
 * forward-filling Palmarés view (D-13) hangs off the same stack.
 */
function MundoStack() {
  return (
    <MundoNav.Navigator screenOptions={stackOptions}>
      <MundoNav.Screen name="World" component={EquipoMundo} />
      <MundoNav.Screen name="Palmares" component={PalmaresView} />
    </MundoNav.Navigator>
  );
}

/**
 * HistorialStack (D-14/D-15/D-16) — the unified career-history timeline (04-06):
 * the reverse-chronological season-grouped `HistoryTimeline` is the tab home; a
 * season tap opens the per-season match-by-match `SeasonDrillDown`.
 */
function HistorialStack() {
  return (
    <HistorialNav.Navigator screenOptions={stackOptions}>
      <HistorialNav.Screen name="History" component={HistoryTimeline} />
      <HistorialNav.Screen name="SeasonDrillDown" component={SeasonDrillDown} />
    </HistorialNav.Navigator>
  );
}

/** AjustesStack (D-02) — Settings + the save-unreadable recovery surface. */
function AjustesStack() {
  return (
    <AjustesNav.Navigator screenOptions={stackOptions}>
      <AjustesNav.Screen name="Settings" component={SettingsScreen} />
      <AjustesNav.Screen name="SaveUnreadable" component={SaveUnreadableScreen} />
    </AjustesNav.Navigator>
  );
}

/** The five-tab bottom navigator with the custom `AppTabBar` (D-01/D-02). */
export function TabShell() {
  return (
    <Tab.Navigator
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Carrera" component={CarreraStack} />
      <Tab.Screen name="Vida" component={VidaStack} />
      <Tab.Screen name="Mundo" component={MundoStack} />
      <Tab.Screen name="Historial" component={HistorialStack} />
      <Tab.Screen name="Ajustes" component={AjustesStack} />
    </Tab.Navigator>
  );
}

/**
 * The shell root mounted once a committed player exists. Layering (CD-01/D-08):
 *   - `BackHandlerProvider` wires the Android hardware-back rules + hosts the
 *     confirm-exit modal for its whole subtree.
 *   - `PersistentHeader` (CD-05) sits above the tab navigator as a SIBLING (not a
 *     nav header) so it persists across tab switches; it suppresses itself during
 *     an interrupt.
 *   - `TabShell` is the 5-tab body.
 *   - `InterruptLayer` (D-08) is the LAST sibling so it paints over any tab; while
 *     mounted the BackHandler consumes hardware back (non-dismissable).
 */
export function Shell() {
  return (
    <BackHandlerProvider>
      <View style={styles.shellRoot}>
        <PersistentHeader />
        <View style={styles.shellBody}>
          <TabShell />
        </View>
        <InterruptLayer />
      </View>
    </BackHandlerProvider>
  );
}

/**
 * The pre-shell character-creation funnel (Origin → … → Confirm). Runs before the
 * tab shell mounts; `createCareer` resets navigation into the shell on commit.
 */
export const FunnelStack = ({ initialRouteName = 'Origin' }: { initialRouteName?: FunnelRoute }) => (
  <Funnel.Navigator initialRouteName={initialRouteName} screenOptions={stackOptions}>
    <Funnel.Screen name="Origin" component={OriginScreen} />
    <Funnel.Screen name="Position" component={PositionScreen} />
    <Funnel.Screen name="Attributes" component={AttributesScreen} />
    <Funnel.Screen name="StartingClub" component={StartingClubScreen} />
    <Funnel.Screen name="LeagueClub" component={LeagueClubScreen} />
    <Funnel.Screen name="Confirm" component={ConfirmScreen} />
    <Funnel.Screen name="SaveUnreadable" component={SaveUnreadableScreen} />
  </Funnel.Navigator>
);

const styles = StyleSheet.create({
  shellRoot: { flex: 1 },
  shellBody: { flex: 1 },
});
