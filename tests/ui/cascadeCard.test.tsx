import { fireEvent, render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { i18n } from '@/i18n';
import { useCareerStore } from '@/stores/careerStore';
import { CascadeCard, type CascadeStep } from '@/ui/screens/life/CascadeCard';
import { LifeEventModal } from '@/ui/screens/life/LifeEventModal';

// Mock the command layer — the modal must DISPATCH resolveLifeEvent (the command
// owns RNG + effect application; its behaviour is tested in 03-05).
jest.mock('@/stores/commands/lifeBeat', () => ({
  resolveLifeEvent: jest.fn(),
  runLifeBeatCommand: jest.fn(),
}));
import { resolveLifeEvent } from '@/stores/commands/lifeBeat';

const S = createNativeStackNavigator();

function renderWithNav(Component: () => ReactElement | null): ReturnType<typeof render> {
  const Sink = () => null as unknown as ReactElement;
  return render(
    <I18nextProvider i18n={i18n}>
      <NavigationContainer>
        <S.Navigator screenOptions={{ headerShown: false }}>
          <S.Screen name="LifeEvent" component={Component} />
          <S.Screen name="Hub" component={Sink} />
        </S.Navigator>
      </NavigationContainer>
    </I18nextProvider>,
  );
}

function renderPlain(node: ReactElement): ReturnType<typeof render> {
  return render(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);
}

afterEach(() => {
  (resolveLifeEvent as jest.Mock).mockClear();
  useCareerStore.getState().clearAll();
});

describe('CascadeCard (UI-SPEC Surface 4, D-03 — the SC1 centerpiece)', () => {
  const steps: CascadeStep[] = [
    { systemId: 'relationships', delta: -1, narrateKey: 'life.cascade.title' },
    { systemId: 'image', delta: -15 },
    { systemId: 'money', delta: -2_000_000, money: true },
    { systemId: 'health', delta: 8 },
  ];

  it('renders one system Pill per ordered step', () => {
    const { getByText } = renderPlain(<CascadeCard steps={steps} onContinue={() => {}} />);
    // Each step's system tag appears (Relationships / Image / Money / Health).
    expect(getByText('Image')).toBeTruthy();
    expect(getByText('Money')).toBeTruthy();
    expect(getByText('Health')).toBeTruthy();
  });

  it('renders positive deltas in accent and negative deltas in destructive', () => {
    const { getByText } = renderPlain(<CascadeCard steps={steps} onContinue={() => {}} />);
    const negStat = getByText('-15');
    const negMoney = getByText('-€2.0M');
    const posStat = getByText('+8');
    // The colored delta is on the Text style.color — destructive red for losses,
    // accent green for gains (D-03 / UI-SPEC Color list).
    expect(flatColor(negStat)).toBe('#EF4444');
    expect(flatColor(negMoney)).toBe('#EF4444');
    expect(flatColor(posStat)).toBe('#22C55E');
  });

  it('fires onContinue when the single accent Continue is pressed', () => {
    const onContinue = jest.fn();
    const { getByText } = renderPlain(<CascadeCard steps={steps} onContinue={onContinue} />);
    fireEvent.press(getByText('Continue'));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});

describe('LifeEventModal (UI-SPEC Surface 3, D-06 — call-up family)', () => {
  function seedPending(choiceCount: number): void {
    useCareerStore.getState().setLife({
      relationships: { partner: null, children: [], family: {} },
      money: { netWorth: 0, weeklyWage: 0, assets: [], investments: [], sponsors: [] },
      image: { reputation: 30 },
      health: {
        injury: null,
        mental: 70,
        lifestyle: { diet: 'normal', training: 'normal' },
        proneness: 0.1,
      },
      arcs: {},
      flags: {},
      beatIndex: 0,
    });
    useCareerStore.getState().setRngState({ baseState: 3, namedStreams: {} } as never);
    const choices = Array.from({ length: choiceCount }, (_unused, i) => ({
      labelKey: i === choiceCount - 1 ? 'life.event.confirm.divorceEnd' : 'life.event.continue',
      choiceIndex: i,
      effects: [],
    }));
    useCareerStore.getState().setPendingLifeEvent({
      eventId: 'test.event',
      bodyKey: 'life.emptyState.body',
      choices,
    });
  }

  it('renders 2-4 choices', () => {
    seedPending(3);
    const { getAllByRole } = renderWithNav(LifeEventModal);
    // 3 choice buttons (no cascade yet, so no Continue button present).
    expect(getAllByRole('button').length).toBe(3);
  });

  it('dispatches resolveLifeEvent with the chosen index on tap', () => {
    seedPending(2);
    const { getAllByRole } = renderWithNav(LifeEventModal);
    const buttons = getAllByRole('button');
    fireEvent.press(buttons[1]);
    expect(resolveLifeEvent).toHaveBeenCalledWith(1);
  });
});

/** Flatten a rendered Text node's resolved style and return its color. */
function flatColor(node: { props: { style: unknown } }): string | undefined {
  const style = node.props.style;
  const arr = Array.isArray(style) ? style.flat(Infinity) : [style];
  for (let i = arr.length - 1; i >= 0; i -= 1) {
    const s = arr[i] as { color?: string } | null;
    if (s && typeof s.color === 'string') return s.color;
  }
  return undefined;
}
