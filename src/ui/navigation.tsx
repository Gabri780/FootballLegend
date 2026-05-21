import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { OriginScreen } from './screens/character-creation/origin';
import { PositionScreen } from './screens/character-creation/position';
import { AttributesScreen } from './screens/character-creation/attributes';
import { StartingClubScreen } from './screens/character-creation/starting-club';
import { LeagueClubScreen } from './screens/character-creation/league-club';
import { ConfirmScreen } from './screens/character-creation/confirm';
import { SaveUnreadableScreen } from './screens/system/save-unreadable';
import { SettingsScreen } from './screens/system/settings';
import { HubScreen } from './screens/career/hub';
import { PlayerCardScreen } from './screens/career/player-card';
import { SubStatsScreen } from './screens/career/sub-stats';
import { MatchdayScreen } from './screens/career/matchday';
import { EosSummaryScreen } from './screens/career/eos-summary';
import { ContractRenewalScreen } from './screens/career/contract-renewal';
import { TransferInboxScreen } from './screens/career/transfer-inbox';
import { CallUpScreen } from './screens/career/call-up';
import { TournamentSummaryScreen } from './screens/career/tournament-summary';
import { SeasonGalaScreen } from './screens/career/season-gala';
import { LifeTab } from './screens/life/LifeTab';
import { RelationshipsView } from './screens/life/RelationshipsView';
import { MoneyView } from './screens/life/MoneyView';
import { ImageView } from './screens/life/ImageView';
import { HealthView } from './screens/life/HealthView';
import { LifeEventModal } from './screens/life/LifeEventModal';

const S = createNativeStackNavigator();

/**
 * Phase-1 navigation (PATTERNS.md L979-1014). The character-creation funnel
 * (01-03b) flows Origin → … → Confirm; createCareer resets to `Hub` (the real
 * career hub, replacing the former HubStub — 01-04b). The career loop adds
 * PlayerCard / SubStats / Matchday / EosSummary as stack screens and
 * ContractRenewal in a modal-group (UI-SPEC L239). Default native-stack
 * transitions (no Reanimated — UI-SPEC L237). headerShown:false globally —
 * screens own their back affordance (UI-SPEC L230).
 */
type RootRoute =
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
  | 'Life'
  | 'LifeEvent'
  | 'Relationships'
  | 'MoneyView'
  | 'ImageView'
  | 'HealthView'
  | 'Settings';

export const Stack = ({ initialRouteName = 'Origin' }: { initialRouteName?: RootRoute }) => (
  <S.Navigator initialRouteName={initialRouteName} screenOptions={{ headerShown: false }}>
    <S.Screen name="Origin" component={OriginScreen} />
    <S.Screen name="Position" component={PositionScreen} />
    <S.Screen name="Attributes" component={AttributesScreen} />
    <S.Screen name="StartingClub" component={StartingClubScreen} />
    <S.Screen name="LeagueClub" component={LeagueClubScreen} />
    <S.Screen name="Confirm" component={ConfirmScreen} />
    <S.Screen name="SaveUnreadable" component={SaveUnreadableScreen} />
    <S.Screen name="Hub" component={HubScreen} />
    <S.Screen name="PlayerCard" component={PlayerCardScreen} />
    <S.Screen name="SubStats" component={SubStatsScreen} />
    <S.Screen name="Matchday" component={MatchdayScreen} />
    <S.Screen name="EosSummary" component={EosSummaryScreen} />
    <S.Screen name="TransferInbox" component={TransferInboxScreen} />
    <S.Screen name="CallUp" component={CallUpScreen} />
    <S.Screen name="TournamentSummary" component={TournamentSummaryScreen} />
    <S.Screen name="SeasonGala" component={SeasonGalaScreen} />
    <S.Screen name="Life" component={LifeTab} />
    <S.Screen name="Relationships" component={RelationshipsView} />
    <S.Screen name="MoneyView" component={MoneyView} />
    <S.Screen name="ImageView" component={ImageView} />
    <S.Screen name="HealthView" component={HealthView} />
    <S.Screen name="Settings" component={SettingsScreen} />
    <S.Group screenOptions={{ presentation: 'transparentModal' }}>
      <S.Screen name="ContractRenewal" component={ContractRenewalScreen} />
      <S.Screen name="LifeEvent" component={LifeEventModal} />
    </S.Group>
  </S.Navigator>
);
