import { act, fireEvent, render } from '@testing-library/react-native';
import type { ComponentType, ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { i18n } from '@/i18n';
import { useCareerStore } from '@/stores/careerStore';
import type { LifeStateV3T } from '@/persistence/schema';
import { LifeTab } from '@/ui/screens/life/LifeTab';

// Mock the command layer so the test asserts the UI DISPATCHES into it (the UI
// never owns RNG — threat T-03-18; the command's behaviour is tested in 03-05).
jest.mock('@/stores/commands/lifeBeat', () => ({
  runLifeBeatCommand: jest.fn(),
}));
import { runLifeBeatCommand } from '@/stores/commands/lifeBeat';

const S = createNativeStackNavigator();

function renderScreen(Component: ComponentType): ReturnType<typeof render> {
  const Sink = () => null as unknown as ReactElement;
  return render(
    <I18nextProvider i18n={i18n}>
      <NavigationContainer>
        <S.Navigator screenOptions={{ headerShown: false }}>
          <S.Screen name="Life" component={Component} />
          <S.Screen name="Relationships" component={Sink} />
          <S.Screen name="MoneyView" component={Sink} />
          <S.Screen name="ImageView" component={Sink} />
          <S.Screen name="HealthView" component={Sink} />
        </S.Navigator>
      </NavigationContainer>
    </I18nextProvider>,
  );
}

/** A fully-seeded life state with a partner (visible + hidden attrs) for the test. */
function seededLife(): LifeStateV3T {
  return {
    relationships: {
      partner: {
        nameKey: null,
        rawName: 'Alex Rivera',
        affection: 72,
        fame: 40,
        spend: 55,
        personality: 'ambitious',
        wantsChildren: true,
        // Hidden — these magic numbers must NEVER reach the rendered output.
        jealousy: 88,
        loyalty: 33,
      },
      children: [],
      family: {},
    },
    money: {
      netWorth: 2_500_000,
      weeklyWage: 50_000,
      assets: [],
      investments: [],
      sponsors: [],
    },
    image: { reputation: 64 },
    health: {
      injury: null,
      mental: 77,
      lifestyle: { diet: 'normal', training: 'normal' },
      proneness: 0.42, // Hidden — must NEVER reach the rendered output (D-22).
    },
    arcs: {},
    flags: {},
    beatIndex: 0,
  };
}

beforeEach(() => {
  (runLifeBeatCommand as jest.Mock).mockClear();
  act(() => {
    useCareerStore.getState().clearAll();
    useCareerStore.getState().setLife(seededLife());
  });
});

afterEach(() => {
  act(() => useCareerStore.getState().clearAll());
});

describe('Life tab (UI-SPEC Surface 1, D-26)', () => {
  it('renders the four system summary cards', () => {
    const { getAllByText } = renderScreen(LifeTab);
    // Each system title appears on its summary-card heading (and again on the
    // per-system nav row), so assert at least one of each is present.
    expect(getAllByText('Relationships').length).toBeGreaterThanOrEqual(1);
    expect(getAllByText('Money').length).toBeGreaterThanOrEqual(1);
    expect(getAllByText('Image').length).toBeGreaterThanOrEqual(1);
    expect(getAllByText('Health').length).toBeGreaterThanOrEqual(1);
  });

  it('renders the net-worth display and the reputation + mental meters', () => {
    const { getByText } = renderScreen(LifeTab);
    expect(getByText('€2.5M')).toBeTruthy();
    expect(getByText('Reputation')).toBeTruthy();
    expect(getByText('Mental')).toBeTruthy();
    expect(getByText('64')).toBeTruthy();
    expect(getByText('77')).toBeTruthy();
  });

  it('dispatches runLifeBeatCommand when the Live a month CTA is pressed', () => {
    const { getByText } = renderScreen(LifeTab);
    fireEvent.press(getByText('Live a month'));
    expect(runLifeBeatCommand).toHaveBeenCalledTimes(1);
    // No action argument = the neutral derived "Live a month" beat (D-01).
    expect(runLifeBeatCommand).toHaveBeenCalledWith();
  });

  it('dispatches a proactive action with its action argument', () => {
    const { getByText } = renderScreen(LifeTab);
    fireEvent.press(getByText('Throw a party'));
    expect(runLifeBeatCommand).toHaveBeenCalledWith('party');
  });

  it('NEVER renders the hidden partner/health attributes (D-12 / D-22)', () => {
    const { queryByText } = renderScreen(LifeTab);
    // jealousy 88 / loyalty 33 / proneness 0.42 — none may appear anywhere.
    expect(queryByText('88')).toBeNull();
    expect(queryByText('33')).toBeNull();
    expect(queryByText('0.42')).toBeNull();
    expect(queryByText(/jealous/i)).toBeNull();
    expect(queryByText(/loyal/i)).toBeNull();
    expect(queryByText(/proneness/i)).toBeNull();
  });
});
