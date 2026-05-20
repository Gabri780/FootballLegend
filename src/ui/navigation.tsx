import { useTranslation } from 'react-i18next';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { OriginScreen } from './screens/character-creation/origin';
import { PositionScreen } from './screens/character-creation/position';
import { AttributesScreen } from './screens/character-creation/attributes';
import { StartingClubScreen } from './screens/character-creation/starting-club';
import { ConfirmScreen } from './screens/character-creation/confirm';
import { SaveUnreadableScreen } from './screens/system/save-unreadable';
import { Screen } from './primitives/Screen';
import { Text } from './primitives/Text';

const S = createNativeStackNavigator();

/**
 * Placeholder hub for the Walking Skeleton — 01-04b replaces with the real
 * career hub (FIFA card + league snippet + Advance matchday CTA).
 */
function HubStub() {
  const { t } = useTranslation(['common', 'ui']);
  return (
    <Screen>
      <Text variant="display">{t('common:app.title')}</Text>
      <Text variant="body" color="textMuted">
        {t('ui:hub.stubBody')}
      </Text>
    </Screen>
  );
}

/**
 * Phase-1 navigation skeleton, trimmed to the runnable slice (PATTERNS.md
 * L979-1014, deviated: only Origin + SaveUnreadable + HubStub exist yet —
 * 01-03b adds the rest of the funnel, 01-04b adds the career loop).
 * headerShown:false globally — screens own their back affordance (UI-SPEC L230).
 * Routing decisions (Origin vs Hub vs SaveUnreadable) live in App.tsx.
 */
type RootRoute =
  | 'Origin'
  | 'Position'
  | 'Attributes'
  | 'StartingClub'
  | 'Confirm'
  | 'SaveUnreadable'
  | 'HubStub';

export const Stack = ({ initialRouteName = 'Origin' }: { initialRouteName?: RootRoute }) => (
  <S.Navigator initialRouteName={initialRouteName} screenOptions={{ headerShown: false }}>
    <S.Screen name="Origin" component={OriginScreen} />
    <S.Screen name="Position" component={PositionScreen} />
    <S.Screen name="Attributes" component={AttributesScreen} />
    <S.Screen name="StartingClub" component={StartingClubScreen} />
    <S.Screen name="Confirm" component={ConfirmScreen} />
    <S.Screen name="SaveUnreadable" component={SaveUnreadableScreen} />
    <S.Screen name="HubStub" component={HubStub} />
  </S.Navigator>
);
