import type { ComponentType, ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { render } from '@testing-library/react-native';
import { i18n } from '@/i18n';

const S = createNativeStackNavigator();

/**
 * Render a single funnel screen inside a real navigator so `useNavigation`
 * resolves, wrapped in the app I18nextProvider. A second sink screen is
 * registered so `nav.navigate(target)` does not throw.
 */
export function renderScreen(
  Component: ComponentType,
  { name = 'Origin' }: { name?: string } = {},
): ReturnType<typeof render> {
  const Sink = () => null as unknown as ReactElement;
  return render(
    <I18nextProvider i18n={i18n}>
      <NavigationContainer>
        <S.Navigator screenOptions={{ headerShown: false }}>
          <S.Screen name={name} component={Component} />
          <S.Screen name="Position" component={Sink} />
          <S.Screen name="Attributes" component={Sink} />
          <S.Screen name="StartingClub" component={Sink} />
          <S.Screen name="Confirm" component={Sink} />
          <S.Screen name="HubStub" component={Sink} />
        </S.Navigator>
      </NavigationContainer>
    </I18nextProvider>,
  );
}
