import { act, fireEvent, render } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { i18n } from '@/i18n';
import { ThemeProvider } from '@/ui/theme/ThemeContext';
import { useCareerStore } from '@/stores/careerStore';
import type { LifeStateV3T, PlayerV1T } from '@/persistence/schema';
import { PersistentHeader } from '@/ui/shell/PersistentHeader';

const S = createNativeStackNavigator();

function seededPlayer(): PlayerV1T {
  return {
    id: 'p1',
    nameKey: null,
    rawName: 'Sam Carter',
    age: 17,
    countryId: 'eng',
    positionId: 'ST',
    attributes: {
      pace: 70,
      shooting: 72,
      passing: 60,
      dribbling: 68,
      defending: 40,
      physical: 65,
      subStats: {} as PlayerV1T['attributes']['subStats'],
    },
    ovr: 68,
    specialty: 'Finisher',
    contract: {
      clubId: 'club_a',
      yearsRemaining: 3,
      weeklyWage: 10_000,
      signingBonus: 0,
      releaseClause: null,
      performanceClauses: [],
    },
    agentQuality: 0.5,
  } as unknown as PlayerV1T;
}

function seededLife(netWorth: number, reputation: number): LifeStateV3T {
  return {
    relationships: { partner: null, children: [], family: {} },
    money: { netWorth, weeklyWage: 50_000, assets: [], investments: [], sponsors: [] },
    image: { reputation },
    health: {
      injury: null,
      mental: 70,
      lifestyle: { diet: 'normal', training: 'normal' },
      proneness: 0.4,
    },
    arcs: {},
    flags: {},
    beatIndex: 0,
  } as unknown as LifeStateV3T;
}

function renderHeader(): ReturnType<typeof render> {
  const Sink = () => null;
  return render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 360, height: 640 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <NavigationContainer>
            <S.Navigator screenOptions={{ headerShown: false }}>
              <S.Screen name="Home" component={PersistentHeader} />
              <S.Screen name="PlayerCard" component={Sink} />
            </S.Navigator>
          </NavigationContainer>
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>,
  );
}

beforeEach(() => {
  act(() => {
    useCareerStore.getState().clearAll();
    useCareerStore.setState({
      player: seededPlayer(),
      life: seededLife(1_200_000, 78),
      currentDate: { season: 3, week: 5 },
    });
  });
});

afterEach(() => {
  act(() => useCareerStore.getState().clearAll());
});

describe('PersistentHeader (CD-05 / D-07)', () => {
  it('renders the four CD-05 values: club, age·season, net €, reputation', () => {
    const { getByText } = renderHeader();
    expect(getByText('€1.2M')).toBeTruthy(); // net €
    expect(getByText('78')).toBeTruthy(); // reputation
    // age = 17 + (season 3 - 1) = 19; season = 3.
    expect(getByText('19 · 3')).toBeTruthy();
  });

  it('renders a single composite accessibilityLabel summarizing all four values', () => {
    const { getByLabelText } = renderHeader();
    const label = i18n.t('ui:shell.header.a11y', {
      club: 'club_a',
      age: 19,
      season: 3,
      net: '€1.2M',
      rep: 78,
    });
    expect(getByLabelText(label)).toBeTruthy();
  });

  it('renders the net € as a negative figure when net worth is below zero', () => {
    act(() => {
      useCareerStore.setState({ life: seededLife(-500_000, 50) });
    });
    const { getByText } = renderHeader();
    expect(getByText('−€500k')).toBeTruthy();
  });

  it('is suppressed while a blocking interrupt is active (D-08)', () => {
    act(() => {
      useCareerStore.setState({
        pendingCallup: { nationId: 'eng', reasonKey: 'x', tournaments: [] } as never,
      });
    });
    const { queryByText } = renderHeader();
    expect(queryByText('€1.2M')).toBeNull();
  });
});
